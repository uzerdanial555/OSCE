/** Rules engine for Three Hearts. Pure: no DOM, no timers; time comes from `now`. */
import type {
  Action, ActResult, BodyAction, Context, Guide, Match, Mode, PatientCase, Report,
  Station, Step, Target, UnsafeCode,
} from '../types';
import { isOffer } from './offers';
import { resolveSign } from './resolve';

export { isOffer, buildOfferDeck } from './offers';
export { lookup, resolveSign, resolveSound, resolveNote, type Where, type At } from './resolve';

export const MAX_HEARTS = 3;
export const EXAM_MS = 8 * 60 * 1000;
export const TENDER_MS = 1600;
export const SKIP_POINTS = 25;

export interface EngineOptions {
  station: Station; patient: PatientCase; mode: Mode;
  now: () => number;
  /** step ids already done (drills). They score nothing and are not graded. */
  startAt?: string[];
  hearts?: number;
}
export interface Hint { stepId: string; level: 1 | 2; text: string; score: number }
export interface EngineState {
  score: number; combo: number; hearts: number;
  done: string[]; seeded: string[];
  ms: number; msLeft: number | null;
  dead: boolean; timeUp: boolean; over: boolean;
  washed: boolean; introduced: boolean;
  /** examination steps still to do, offers and optional steps not counted */
  stepsLeft: number;
  /** true once the swipe round has begun: the clock is stopped and only offers count */
  offering: boolean;
  /** offer phrase ids: made so far, and all this run can be credited for */
  offersMade: string[]; offersWanted: string[];
}
export interface Engine {
  act(action: Action): ActResult;
  hint(): Hint | null;
  /** Where the student should be. What to show of it depends on the mode. */
  guide(): Guide | null;
  finish(findings?: string[], diagnosis?: string): Report;
  resuscitate(): boolean;
  /** Ends the examination and starts the swipe round. Safe to call twice. */
  startOffers(): void;
  /** A card swiped away. +25 if it was a decoy; a real one costs the combo. */
  skipOffer(phrase: string): ActResult;
  readonly state: EngineState;
}

const UNSAFE_MESSAGE: Record<UnsafeCode, string> = {
  touchBeforeWash: 'You touched the patient before cleaning your hands.',
  touchBeforeIntro: 'You touched the patient before introducing yourself.',
  exposeBeforeIntro: 'You pulled the gown before introducing yourself.',
  bothCarotids: 'Never press both carotids at once.',
  noStandby: 'You asked him to stand and balance from across the room. Be beside him first.',
  sharpBeforeAsk: 'You produced a pin without explaining it first.',
  pressedTender: 'You pressed hard on a tender spot.',
  palpateNoPainAsk: 'You pressed on the abdomen without asking about pain.',
};

const ABDO_REGIONS: Target[] = ['rhc', 'epigastric', 'lhc', 'lumbarR', 'umbilical', 'lumbarL', 'rif', 'suprapubic', 'lif'];

/** Phrases that put him on his feet with his balance at stake. */
const STANDBY_PHRASES = ['romberg', 'walkForMe', 'tandemWalk'];
const STANDBY_VIEWS = ['front', 'side', 'behind'];
const TOUCHLESS: string[] = ['handrub', 'clock', 'pillowHands', 'fieldUR', 'fieldUL', 'fieldLR', 'fieldLL'];
/** Saying these (or cleaning your hands) never means you have moved on from the examination so far. */
const ASIDES = ['comfortable', 'askPain', 'thank'];

const list = <T>(v: T | T[] | undefined): T[] | undefined => (v === undefined ? undefined : Array.isArray(v) ? v : [v]);
const fits = <T>(want: T | T[] | undefined, got: T | undefined): boolean => {
  const w = list(want);
  return !w || (got !== undefined && w.includes(got));
};

type Fit = 'no' | 'full' | 'short' | 'ctx';

/** How well one action satisfies one Match. 'short' = right thing, not finished (too brief, not wiggled,
 *  not taken through every point); 'ctx' = right thing, wrong position or instruction. */
function fit(m: Match, a: Action): Fit {
  let short = false;
  if (a.kind === 'speech') {
    if (m.phrase !== a.phrase) return 'no';
  } else if (a.kind === 'pose') {
    if (m.becomes !== a.pose) return 'no';
  } else {
    if (m.phrase !== undefined || m.becomes !== undefined) return 'no';
    if (!fits(m.tool, a.tool)) return 'no';
    if (m.through) {
      // a sweep: where it starts and ends matters less than what it passes over
      const path = a.path ?? [a.target, ...(a.to ? [a.to] : [])];
      if (!['drag', 'link', 'wiggle'].includes(a.gesture) || !path.some((t) => m.through!.includes(t))) return 'no';
      if (!m.through.every((t) => path.includes(t))) short = true;
    } else {
      if (a.gesture === 'link' && (m.to !== undefined || list(m.gesture)?.includes('link'))) {
        const forward = fits(m.target, a.target) && fits(m.to, a.to);
        const back = fits(m.target, a.to) && fits(m.to, a.target);
        if (!forward && !back) return 'no';
      } else if (!fits(m.target, a.target) || m.to !== undefined) return 'no';
      if (!fits(m.gesture, a.gesture)) {
        // a released-too-early hold arrives as a tap; a half-hearted wiggle as something simpler
        if (a.gesture === 'tap' && list(m.gesture)?.includes('hold')) short = true;
        else if (a.gesture !== 'link' && list(m.gesture)?.includes('wiggle')) short = true;
        else return 'no';
      }
    }
    if (m.dir !== undefined && m.dir !== a.dir) return 'no';
    if (m.minMs !== undefined && a.ms < m.minMs) short = true;
  }
  const c = a.ctx;
  if (!fits(m.view, c.view) || !fits(m.pose, c.pose) || !fits(m.breath, c.breath) || !fits(m.act, c.act)) return 'ctx';
  if (m.armsOut !== undefined && m.armsOut !== c.armsOut) return 'ctx';
  return short ? 'short' : 'full';
}

/** Every complete way of earning a step. */
const waysOf = (s: Step): Match[][] => [s.need, ...(s.alt ?? [])];
const targetsOf = (m: Match): Target[] =>
  m.phrase !== undefined || m.becomes !== undefined ? [] : [...(list(m.target) ?? []), ...(list(m.to) ?? [])];
/** The side-to-side pairs that apply to one way: those whose two sides it examines. Indices into step.pairs. */
const pairsOf = (s: Step, way: Match[]): number[] => {
  const named = new Set(way.flatMap(targetsOf));
  return (s.pairs ?? []).flatMap(([l, r], i) => (named.has(l) && named.has(r) ? [i] : []));
};

interface Progress { needs: Set<number>; sides: Set<Target>; pairs: Set<number>; prev: Target | null }

export function createEngine(o: EngineOptions): Engine {
  const { station, patient, mode, now } = o;
  const start = now();
  const seeded = new Set(o.startAt ?? []);
  const done = new Set<string>(seeded);
  const order: string[] = [];
  const late: string[] = [];
  const unsafe: Report['unsafe'] = [];
  const onceFired = new Set<UnsafeCode>();
  const progress = new Map<string, Progress[]>(); // per step, one per way
  const hinted = new Map<string, number>();

  let score = 0, combo = 1, bestCombo = 1, maxSection = 0, fumbles = 0, strays = 0;
  let hearts = o.hearts ?? MAX_HEARTS;
  let resuscitated = false, tipUsed = false;
  let endedAt: number | null = null;
  let offeringAt: number | null = null;
  const skipped = new Set<string>();
  const offerSteps = station.steps.filter(isOffer);
  const offerId = (s: Step) => s.need[0].phrase!;
  const examSteps = station.steps.filter((s) => !isOffer(s));
  /** what completion is measured on */
  const required = examSteps.filter((s) => !s.optional);
  // last known state of the patient, so guide() can put the easiest part first
  let here: Pick<Context, 'pose' | 'breath' | 'armsOut' | 'act'> = { pose: station.startPose, breath: 'normal', armsOut: false };

  // flags already earned by seeded steps (only the first step of each kind counts)
  const seededBy = (pred: (m: Match) => boolean) => {
    const first = station.steps.find((s) => waysOf(s).some((w) => w.some(pred)));
    return !!first && seeded.has(first.id);
  };
  let washed = seededBy((m) => !!list(m.target)?.includes('handrub'));
  let introduced = seededBy((m) => m.phrase === 'introduce');
  let askedPain = seededBy((m) => m.phrase === 'askPain');
  let explainedPin = seededBy((m) => m.phrase === 'explainPin');

  const ms = () => (offeringAt ?? endedAt ?? now()) - start;
  const timeUp = () => mode === 'exam' && ms() >= EXAM_MS;
  const dead = () => mode !== 'practice' && hearts <= 0;
  const over = () => mode === 'exam' && (dead() || timeUp());
  const blocked = (s: Step) => !!s.after?.some((id) => !done.has(id));

  const result = (kind: ActResult['kind'], extra: Partial<ActResult> = {}): ActResult => ({
    kind, points: 0, combo, hearts, score, ...(dead() ? { dead: true } : {}), ...extra,
  });

  function checkUnsafe(a: Action): UnsafeCode | null {
    if (a.kind === 'speech') {
      return STANDBY_PHRASES.includes(a.phrase) && !STANDBY_VIEWS.includes(a.ctx.view) ? 'noStandby' : null;
    }
    if (a.kind !== 'body') return null;
    const { tool, target, to, gesture } = a;
    const once = (code: UnsafeCode) => (onceFired.has(code) ? null : (onceFired.add(code), code));
    if (target === 'gown') return gesture === 'drag' && !introduced ? 'exposeBeforeIntro' : null;
    if (TOUCHLESS.includes(target) || tool === 'look' || tool === 'torch') return null;
    const carotids = [target, to];
    if (tool === 'hand' && gesture === 'link' && carotids.includes('carotidR') && carotids.includes('carotidL')) return 'bothCarotids';
    let code: UnsafeCode | null = null;
    if (!washed) code = once('touchBeforeWash');
    if (!code && !introduced) code = once('touchBeforeIntro');
    if (!code && tool === 'pin' && !explainedPin) code = once('sharpBeforeAsk');
    if (code) return code;
    if (tool === 'hand' && gesture === 'hold' && target === patient.tender && a.ms >= TENDER_MS) return 'pressedTender';
    if (station.id === 'abdo' && !askedPain && (tool === 'hand' || tool === 'percuss') && ABDO_REGIONS.includes(target)) {
      return once('palpateNoPainAsk');
    }
    return null;
  }

  function sign(a: Action): { sign?: string } {
    if (a.kind !== 'body') return {};
    const text = resolveSign(patient, a);
    return text === undefined ? {} : { sign: text };
  }

  const progressOf = (s: Step): Progress[] => {
    let p = progress.get(s.id);
    if (!p) progress.set(s.id, (p = waysOf(s).map(() => ({ needs: new Set(), sides: new Set(), pairs: new Set(), prev: null }))));
    return p;
  };

  /** Records this action against one unfinished, unblocked step. */
  function advance(s: Step, a: Action): { matched: boolean; fresh: boolean; complete: boolean } {
    let matched = false, fresh = false, complete = false;
    waysOf(s).forEach((way, w) => {
      const p = progressOf(s)[w];
      const hits = way.flatMap((m, i) => (fit(m, a) === 'full' ? [i] : []));
      const hit = hits.length > 0;
      const active = pairsOf(s, way);
      // a bed position already reached counts, so parts can be done in any order
      if (hit) way.forEach((m, i) => { if (m.becomes === a.ctx.pose && !hits.includes(i)) hits.push(i); });
      for (const i of hits) if (!p.needs.has(i)) { p.needs.add(i); fresh = true; }
      // any other body action breaks a side-to-side comparison; talking does not
      if (active.length && a.kind === 'body') {
        if (hit) {
          const side = a.target;
          for (const i of active) {
            const [l, r] = s.pairs![i];
            if (side !== l && side !== r) continue;
            if (!p.sides.has(side)) { p.sides.add(side); fresh = true; }
            if (p.prev === (side === l ? r : l) && !p.pairs.has(i)) { p.pairs.add(i); fresh = true; }
          }
          p.prev = side;
        } else p.prev = null;
      }
      if (hit) {
        matched = true;
        if (p.needs.size === way.length && active.every((i) => p.pairs.has(i))) complete = true;
      }
    });
    return { matched, fresh, complete };
  }

  function act(a: Action): ActResult {
    const offer = a.kind === 'speech' && a.phrase.startsWith('offer');
    // in the swipe round only offers count, and neither hearts nor the clock matter
    if (endedAt !== null || (offeringAt !== null ? !offer : dead() || over())) return result('neutral');
    here = { pose: a.kind === 'pose' ? a.pose : a.ctx.pose, breath: a.ctx.breath, armsOut: a.ctx.armsOut, act: a.ctx.act };
    // the gown only moves when dragged
    if (a.kind === 'body' && a.target === 'gown' && a.gesture !== 'drag') return result('neutral');

    const code = checkUnsafe(a);
    // flags: set after the check, so the action that sets them is judged on what came before
    if (a.kind === 'body' && a.target === 'handrub') washed = true;
    if (a.kind === 'speech' && a.phrase === 'introduce') introduced = true;
    if (a.kind === 'speech' && a.phrase === 'askPain') askedPain = true;
    if (a.kind === 'speech' && a.phrase === 'explainPin') explainedPin = true;

    if (code) {
      // an unsafe act earns no credit and breaks any comparison in progress
      for (const ways of progress.values()) for (const p of ways) p.prev = null;
      combo = 1;
      if (mode !== 'practice') hearts = Math.max(0, hearts - 1);
      unsafe.push({ code, message: UNSAFE_MESSAGE[code] });
      return result('unsafe', { unsafe: code, message: UNSAFE_MESSAGE[code], ...sign(a) });
    }

    const completed: Step[] = [];
    let fresh = false, repeat = false, wrongCtx: Step | undefined, short: Step | undefined, locked: Step | undefined;
    // `done` is only updated after the loop, so one action cannot unlock and finish a later step
    for (const s of station.steps) {
      const fits_ = waysOf(s).flat().map((m) => fit(m, a));
      if (done.has(s.id)) {
        if (fits_.includes('full')) repeat = true;
        continue;
      }
      if (blocked(s)) {
        if (fits_.includes('full')) locked = s;
        continue;
      }
      const r = advance(s, a);
      if (r.complete) completed.push(s);
      else if (r.matched) { if (r.fresh) fresh = true; else repeat = true; }
      else if (fits_.includes('short')) short = s;
      else if (fits_.includes('ctx')) wrongCtx = s;
    }

    if (completed.length) {
      let points = 0;
      let inFlow = false;
      const reached = maxSection;
      for (const s of completed) {
        done.add(s.id);
        order.push(s.id);
        const outside = isOffer(s) || s.optional;
        if (s.section < reached && !outside) {
          late.push(s.id);
          points += 50;
          combo = 1;
        } else {
          inFlow = true;
          points += 100 * combo;
          bestCombo = Math.max(bestCombo, combo);
          combo = Math.min(5, combo + 1);
        }
        const aside = s.need.every((m) => ASIDES.includes(m.phrase ?? '') || !!list(m.target)?.includes('handrub'));
        if (!outside && !aside) maxSection = Math.max(maxSection, s.section);
      }
      score += points;
      return result(inFlow ? 'step' : 'outOfFlow', { stepId: completed[0].id, points, ...sign(a) });
    }
    if (fresh) return result('progress', sign(a));

    const notYet = (s: Step, message: string) => {
      combo = 1;
      fumbles++;
      return result('notYet', { stepId: s.id, message });
    };
    if (repeat) return result('repeat', sign(a));
    if (short) {
      const parts = waysOf(short).flat();
      const unfinished = parts.some((m) => m.through) ? 'Take it through every point.'
        : parts.some((m) => list(m.gesture)?.includes('wiggle')) ? 'Move it back and forth.' : 'Hold it for longer.';
      return notYet(short, unfinished);
    }
    if (locked && a.kind !== 'pose') return notYet(locked, 'Something else comes first.');
    if (wrongCtx) return notYet(wrongCtx, 'Right idea. Check the position and instructions.');

    // moving, talking and fiddling with the gown are free
    if (!offer && (a.kind !== 'body' || a.target === 'gown' || a.target === 'handrub')) return result('neutral', sign(a));
    // percussing on the way to a border is good technique, not a mistake
    if (station.id === 'abdo' && a.kind === 'body' && a.tool === 'percuss') return result('neutral', sign(a));
    combo = 1;
    strays++;
    return result('stray', sign(a));
  }

  function hint(): Hint | null {
    if (mode === 'exam' || endedAt !== null || offeringAt !== null || dead()) return null;
    const open = openSteps().sort((x, y) => x.section - y.section);
    const s = open.find((x) => x.section >= maxSection) ?? open[0];
    if (!s) return null;
    const used = hinted.get(s.id) ?? 0;
    const level = used === 0 ? 1 : 2;
    if (used < 2) {
      hinted.set(s.id, used + 1);
      score = Math.max(0, score - (level === 1 ? 25 : 50));
    }
    if (level === 2) tipUsed = true;
    return { stepId: s.id, level, text: level === 1 ? s.nudge : s.tip, score };
  }

  /** Unfinished steps that can be done now: required ones, or the optional ones once those run out. */
  function openSteps(): Step[] {
    const open = examSteps.filter((s) => !done.has(s.id) && !blocked(s));
    const must = open.filter((s) => !s.optional);
    return must.length ? must : open;
  }

  /** How many things have to change before this part can be done. */
  const changes = (m: Match) =>
    Number(!fits(m.pose, here.pose)) + Number(!fits(m.breath, here.breath)) + Number(!fits(m.act, here.act)) +
    Number(m.armsOut !== undefined && m.armsOut !== here.armsOut) + Number(m.becomes !== undefined && m.becomes !== here.pose);

  function remainingParts(s: Step, w: number): Match[] {
    const way = waysOf(s)[w];
    const p = progressOf(s)[w];
    const active = pairsOf(s, way);
    const paired = new Set(active.flatMap((i) => s.pairs![i]));
    const sidesOf = (m: Match) => targetsOf(m).filter((t) => paired.has(t));
    const unmet = way.filter((_, i) => !p.needs.has(i));
    let parts = unmet.filter((m) => !sidesOf(m).length);
    // a need may name both sides of a pair, or there may be one need per side
    const sideMatch = (t: Target): Match | undefined => {
      const m = way.find((n) => sidesOf(n).includes(t));
      return m && { ...m, target: t };
    };
    let partner: Match | undefined;
    for (const i of active) {
      if (p.pairs.has(i)) continue;
      const [l, r] = s.pairs![i];
      const next = p.prev === l ? r : p.prev === r ? l : undefined;
      if (next) partner = sideMatch(next);
      else parts.push(...[sideMatch(l), sideMatch(r)].filter((m): m is Match => !!m));
    }
    if (!parts.length && !partner) parts = unmet;
    // a bed position already reached is credited with the next part, so do not ask for it
    if (parts.length > 1 || partner) parts = parts.filter((m) => m.becomes !== here.pose);
    parts = parts.map((m) => (list(m.target)?.includes('gown') ? { ...m, gesture: 'drag' as const } : m));
    parts.sort((x, y) => changes(x) - changes(y));
    return partner ? [partner, ...parts] : parts;
  }

  /** The way already under way, otherwise the one needing the least change. */
  function bestWay(s: Step): Match[] {
    const p = progressOf(s);
    const started = p.flatMap((x, w) => (x.needs.size || x.sides.size ? [w] : []));
    const ways = (started.length ? started : p.map((_, w) => w)).map((w) => remainingParts(s, w));
    const cost = (parts: Match[]) => parts.reduce((n, m) => n + changes(m), 0) * 100 + parts.length;
    return ways.reduce((best, x) => (cost(x) < cost(best) ? x : best));
  }

  /** A pin is only safe once explained, so say that first. */
  const withExplanation = (parts: Match[]): Match[] =>
    !explainedPin && parts[0] && list(parts[0].tool)?.includes('pin') ? [{ phrase: 'explainPin' }, ...parts] : parts;

  function guide(): Guide | null {
    if (endedAt !== null) return null;
    const step = openSteps()[0];
    if (!step) return null;
    const inSection = examSteps.filter((s) => s.section === step.section && (step.optional || !s.optional));
    return {
      step, remaining: withExplanation(bestWay(step)), section: step.section,
      sectionDone: inSection.filter((s) => done.has(s.id)).length, sectionTotal: inSection.length,
    };
  }

  function finish(findings?: string[], diagnosis?: string): Report {
    endedAt ??= now();
    const graded = station.steps.filter((s) => !seeded.has(s.id) && !s.optional);
    const missed = graded.filter((s) => !done.has(s.id));
    const n = order.length;
    const ratio = (x: number, y: number) => (y === 0 ? 0 : x / y);
    const completion = ratio(graded.length - missed.length, graded.length);
    const technique = ratio(n, n + fumbles + unsafe.length);
    const flow = ratio(n - late.length, n);
    const comfort = Math.max(0, 1 - 0.2 * unsafe.length - 0.02 * strays);
    const q = completion * (0.7 + 0.1 * technique + 0.1 * flow + 0.1 * comfort);

    const grades = ['F', 'C', 'B', 'A', 'S'] as const;
    let g = q >= 0.95 ? 4 : q >= 0.85 ? 3 : q >= 0.7 ? 2 : q >= 0.5 ? 1 : 0;
    if (tipUsed) g = Math.min(g, 3);
    if (mode === 'practice') g = Math.min(g, 2); // guided runs top out at B
    if (missed.some((s) => s.critical)) g = Math.min(g, 2);
    if (resuscitated) g = Math.min(g, 1);
    if (dead()) g = 0;
    const grade = grades[g];

    let bonus = 0;
    let presented: Report['findings'];
    if (findings !== undefined || diagnosis !== undefined) {
      const said = [...new Set(findings ?? [])];
      const right = said.filter((f) => patient.findings.includes(f));
      const wrong = said.filter((f) => !patient.findings.includes(f));
      const diagnosisRight = diagnosis === patient.diagnosis;
      presented = { right, wrong, missed: patient.findings.filter((f) => !said.includes(f)), diagnosisRight };
      bonus = Math.max(0, 50 * right.length - 25 * wrong.length) + (diagnosisRight ? 150 : 0);
    }

    return {
      stationId: station.id, caseId: patient.id, mode,
      score: score + bonus, bestCombo, hearts, ms: ms(),
      completion, technique, flow, comfort,
      grade, stars: grade === 'S' ? 3 : grade === 'A' ? 2 : grade === 'F' ? 0 : 1,
      done: [...order], missed: missed.map((s) => s.id), outOfFlow: [...late], order: [...order],
      unsafe: unsafe.map((u) => ({ ...u })),
      ...(presented ? { findings: presented } : {}),
    };
  }

  function startOffers(): void {
    if (endedAt === null) offeringAt ??= now();
  }

  function skipOffer(phrase: string): ActResult {
    if (endedAt !== null) return result('neutral');
    const step = offerSteps.find((s) => offerId(s) === phrase);
    // each card is judged once, so swiping it again earns nothing
    if (skipped.has(phrase) || (step && done.has(step.id))) return result('repeat');
    skipped.add(phrase);
    if (!step) {
      score += SKIP_POINTS;
      return result('neutral', { points: SKIP_POINTS });
    }
    combo = 1;
    return result('notYet', { stepId: step.id, message: 'That one was worth offering.' });
  }

  function resuscitate(): boolean {
    if (!dead() || mode === 'exam' || endedAt !== null) return false;
    hearts = 1;
    combo = 1;
    resuscitated = true;
    return true;
  }

  return {
    act, hint, guide, finish, resuscitate, startOffers, skipOffer,
    get state(): EngineState {
      return {
        score, combo, hearts, done: [...order], seeded: [...seeded],
        ms: ms(), msLeft: mode === 'exam' ? Math.max(0, EXAM_MS - ms()) : null,
        dead: dead(), timeUp: timeUp(), over: over(), washed, introduced,
        stepsLeft: required.filter((s) => !done.has(s.id)).length,
        offering: offeringAt !== null,
        offersMade: offerSteps.filter((s) => done.has(s.id) && !seeded.has(s.id)).map(offerId),
        offersWanted: offerSteps.filter((s) => !seeded.has(s.id)).map(offerId),
      };
    },
  };
}
