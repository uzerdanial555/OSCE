/** Rules for the talking stations. Pure: no DOM, no timers; time comes from `now`. Points, hearts and grade caps follow ./index. */
import type { ActResult, AskCard, Mode, PatientCase, Report, Station, TalkStation, UnsafeCode } from '../types';
import { EXAM_MS, MAX_HEARTS } from './index';

export const HAND = 6;
export const SUMMARY_POINTS = 150;

/** Writes one card with its answers in the same order as the station's cases. */
export const cardMaker = (caseIds: string[]) => (
  id: string, no: string, section: number, topic: string, ask: string, answers: string[], tip: string,
  extra: { critical?: boolean; options?: string[]; right?: string[]; why?: string } = {},
): AskCard => {
  const byCase = (xs: string[]) => Object.fromEntries(caseIds.map((c, i) => [c, xs[i]]));
  return {
    id, no, section, topic, ask, answer: byCase(answers), tip,
    ...(extra.critical ? { critical: true } : {}),
    ...(extra.options ? { judge: { options: extra.options, right: byCase(extra.right!), why: extra.why! } } : {}),
  };
};

/** Answers may hold {his version|her version}. */
export const speak = (text: string, she = false): string => text.replace(/\{([^|{}]*)\|([^{}]*)\}/g, (_, m: string, f: string) => (she ? f : m));

/** Views of a talking station that the scene, the mark sheet and storage already understand. */
export const asStation = (t: TalkStation): Station => ({
  id: t.id, group: 'talk', short: t.short, title: t.title, tagline: t.tagline, sections: t.sections, parMs: t.parMs,
  kit: [], startPose: 'semi', exposure: 'none', cases: t.cases.map((c) => asPatient(t, c.id)), findingPool: [], diagnosisPool: [],
  steps: t.cards.map((c) => ({ id: c.id, no: c.no, label: c.topic, section: c.section, need: [], tip: c.tip, nudge: '', ...(c.critical ? { critical: true } : {}) })),
});
export function asPatient(t: TalkStation, caseId: string): PatientCase {
  const c = t.cases.find((x) => x.id === caseId) ?? t.cases[0];
  return { id: c.id, name: c.name, age: c.age, stem: c.stem, heartRate: 74, respRate: 15, diagnosis: c.summary.right, signs: {}, sounds: {}, notes: {}, findings: [c.summary.right] };
}

/** A card that must wait: `first` has to be asked, then `others` more questions, so there is something to forget. */
export interface Wait { card: string; first: string; others: number }
export interface TalkOptions {
  station: TalkStation; caseId: string; mode: Mode; now: () => number; rng?: () => number;
  /** card ids that do not apply to this patient: free to ask, never missed */
  notNeeded?: string[];
  wait?: Wait;
}
export interface TalkCard { id: string; topic: string; ask: string }
export interface TalkResult {
  kind: ActResult['kind']; id: string; points: number; combo: number; hearts: number; score: number;
  reply?: string; message?: string;
  /** his answer still has to be filed in a tray */
  file?: boolean;
  /** the tray it belonged in, once filed */
  right?: string;
}
export interface TalkState {
  score: number; combo: number; hearts: number; ms: number; msLeft: number | null;
  dead: boolean; timeUp: boolean; over: boolean; ended: boolean;
  hand: TalkCard[]; pending: AskCard | null; done: string[]; left: number;
}
export type TalkEngine = ReturnType<typeof createTalk>;

export function createTalk(o: TalkOptions) {
  const { station, caseId, mode, now, rng = Math.random, wait } = o;
  const patient = station.cases.find((c) => c.id === caseId);
  if (!patient) throw new Error(`No case ${caseId} in ${station.id}`);
  const start = now();
  const free = new Set(o.notNeeded ?? []);
  const opening = station.cards[0];
  const closing = station.cards.reduce((a, c) => Math.max(a, c.section), 0);
  const graded = station.cards.filter((c) => !free.has(c.id));

  const asked: string[] = [], done: string[] = [], late: string[] = [], wrong: string[] = [], played = new Set<string>();
  const unsafe: Report['unsafe'] = [];
  const hinted = new Map<string, number>();
  let hand: string[] = [];
  let score = 0, combo = 1, bestCombo = 1, hearts = MAX_HEARTS, maxSection = 0, fumbles = 0, strays = 0;
  let pending: { card: AskCard; late: boolean; helped?: boolean } | null = null;
  let rushed = false, tipUsed = false, resuscitated = false;
  let endedAt: number | null = null;

  const ms = () => (endedAt ?? now()) - start;
  const timeUp = () => mode === 'exam' && ms() >= EXAM_MS;
  const dead = () => mode !== 'practice' && hearts <= 0;
  const over = () => mode === 'exam' && (dead() || timeUp());
  const stuck = () => endedAt !== null || dead() || over();
  const find = (id: string): TalkCard | undefined => station.cards.find((c) => c.id === id) ?? station.decoys.find((c) => c.id === id);
  const open = () => graded.filter((c) => !played.has(c.id));
  const result = (kind: ActResult['kind'], id: string, extra: Partial<TalkResult> = {}): TalkResult => ({ kind, id, points: 0, combo, hearts, score, ...extra });

  // ---------- the hand: always something useful, never only useful things ----------
  const pick = <T>(xs: T[]): T => xs[Math.min(xs.length - 1, Math.floor(rng() * xs.length))];
  function draw(avoid: string[] = []): string | undefined {
    const pool = [...station.cards, ...station.decoys].map((c) => c.id).filter((id) => !played.has(id) && !hand.includes(id));
    const fresh = pool.filter((id) => !avoid.includes(id));
    const from = fresh.length ? fresh : pool;
    if (!from.length) return undefined;
    const section = open()[0]?.section;
    const current = (id: string) => station.cards.some((c) => c.id === id && c.section === section && !free.has(id));
    const decoy = (id: string) => station.decoys.some((d) => d.id === id);
    const useful = pool.filter(current);
    if (useful.length && hand.filter(current).length < 3) return pick(useful.filter((id) => from.includes(id)).length ? useful.filter((id) => from.includes(id)) : useful);
    const others = from.filter((id) => !current(id));
    const kind = others.filter((id) => decoy(id) === hand.filter(decoy).length < 2);
    return pick(kind.length ? kind : others.length ? others : from);
  }
  function refill(avoid?: string[]) {
    while (hand.length < HAND) {
      const id = draw(avoid);
      if (!id) return;
      hand.splice(Math.floor(rng() * (hand.length + 1)), 0, id);
    }
  }
  /** Puts a new card where the old one was, so the others do not jump about. */
  function replace(id: string, avoid?: string[]) {
    const at = hand.indexOf(id);
    if (at < 0) return;
    const next = draw(avoid);
    hand.splice(at, 1, ...(next ? [next] : []));
    refill();
  }
  function ensure(id: string) {
    if (hand.includes(id) || played.has(id)) return;
    if (hand.length < HAND) hand.push(id);
    else hand[Math.floor(rng() * hand.length)] = id;
  }
  /** Back to the pile: one card, or the whole hand. Free. */
  function swap(id?: string) {
    if (pending || stuck()) return;
    if (id) { replace(id, [id]); return; }
    const old = hand;
    hand = [];
    refill(old);
  }

  // ---------- asking and filing ----------
  function next(): AskCard | null {
    const cards = open();
    const low = cards.reduce((a, c) => Math.min(a, c.section), Infinity);
    return cards.find((c) => c.section === low) ?? null;
  }
  function hurt(code: string, message: string) {
    combo = 1;
    if (mode !== 'practice') hearts = Math.max(0, hearts - 1);
    unsafe.push({ code: code as UnsafeCode, message });
  }
  function complete(card: AskCard, isLate: boolean, reply?: string): TalkResult {
    done.push(card.id);
    let points = 50;
    if (isLate) { late.push(card.id); combo = 1; } else {
      points = 100 * combo;
      bestCombo = Math.max(bestCombo, combo);
      combo = Math.min(5, combo + 1);
    }
    score += points;
    return result(isLate ? 'outOfFlow' : 'step', card.id, { points, reply });
  }

  function ask(id: string): TalkResult {
    if (stuck() || pending || played.has(id)) return result(played.has(id) ? 'repeat' : 'neutral', id);
    if (id !== opening.id && !asked.includes(opening.id) && !rushed) {
      rushed = true;
      hurt('touchBeforeIntro', 'You started asking questions before the introduction.');
      return result('unsafe', id, { message: 'You started asking questions before the introduction.', reply: 'Sorry, and you are?' });
    }
    const decoy = station.decoys.find((d) => d.id === id);
    const card = station.cards.find((c) => c.id === id);
    if (decoy) {
      played.add(id);
      replace(id);
      combo = 1;
      strays++;
      return result('stray', id, { reply: decoy.reply, message: id.startsWith('rude') ? 'Unkind. He will remember that.' : 'Not on this sheet.' });
    }
    if (!card) return result('neutral', id);

    let hasty = false;
    if (wait && id === wait.card) {
      const from = asked.indexOf(wait.first);
      if (from < 0) {
        combo = 1; fumbles++;
        return result('notYet', id, { reply: 'Remember what, doctor?', message: 'You have not given him anything to remember yet.' });
      }
      if (asked.length - 1 - from < wait.others) {
        if (open().some((c) => c.id !== id && c.section < closing)) {
          combo = 1; fumbles++;
          return result('notYet', id, { reply: 'You only just told me!', message: 'Too soon. Ask other questions in between.' });
        }
        hasty = true; // nothing left to put in between: allowed, for half points
      }
    }

    played.add(id);
    replace(id);
    const reply = card.answer[caseId];
    if (free.has(id)) return result('neutral', id, { reply, message: 'Does not apply to him.' });
    asked.push(id);
    const isLate = hasty || card.section < maxSection;
    maxSection = Math.max(maxSection, card.section);
    if (card.judge) {
      pending = { card, late: isLate };
      return result('progress', id, { reply, file: true });
    }
    return complete(card, isLate, reply);
  }

  function file(option: string): TalkResult {
    if (!pending || stuck()) return result('neutral', '');
    const { card, late: isLate } = pending;
    const right = card.judge!.right[caseId];
    pending = null;
    if (option === right) return { ...complete(card, isLate), right };
    wrong.push(card.id);
    combo = 1;
    if (!card.critical) {
      fumbles++;
      return result('notYet', card.id, { right, message: `It was “${right}”.` });
    }
    const message = `${card.topic}: you wrote “${option}”. It was “${right}”, and his safety hangs on it.`;
    hurt('misjudged', message);
    return result('unsafe', card.id, { right, message });
  }

  // ---------- help ----------
  function hint(): { id: string; level: 1 | 2; text: string } | null {
    if (mode === 'exam' || stuck()) return null;
    if (pending) {
      if (!pending.helped) score = Math.max(0, score - 25);
      pending.helped = true;
      return { id: pending.card.id, level: 1, text: pending.card.judge!.why };
    }
    const card = next();
    if (!card) return null;
    const used = hinted.get(card.id) ?? 0;
    if (used < 2) {
      hinted.set(card.id, used + 1);
      score = Math.max(0, score - (used ? 50 : 25));
    }
    if (!used) return { id: card.id, level: 1, text: `${station.sections[card.section]}: something starting with “${card.topic.charAt(0)}”.` };
    tipUsed = true;
    ensure(card.id);
    return { id: card.id, level: 2, text: `${card.topic}. ${card.tip}` };
  }
  function guide(): { card: AskCard; section: number; left: number } | null {
    if (endedAt !== null) return null;
    const card = pending?.card ?? next();
    if (!card) return null;
    if (mode === 'practice' && !pending) ensure(card.id);
    return { card, section: card.section, left: open().filter((c) => c.section === card.section).length + Number(!!pending) };
  }

  // ---------- the end ----------
  function end() { endedAt ??= now(); }
  function finish(summary?: string): Report {
    end();
    pending = null;
    const missed = graded.filter((c) => !done.includes(c.id));
    const n = done.length;
    const ratio = (x: number, y: number) => (y === 0 ? 0 : x / y);
    const completion = ratio(n, graded.length);
    const technique = ratio(n, n + fumbles + unsafe.length);
    const flow = ratio(n - late.length, n);
    const comfort = Math.max(0, 1 - 0.2 * unsafe.length - 0.02 * strays);
    const q = completion * (0.7 + 0.1 * technique + 0.1 * flow + 0.1 * comfort);
    const grades = ['F', 'C', 'B', 'A', 'S'] as const;
    let g = q >= 0.95 ? 4 : q >= 0.85 ? 3 : q >= 0.7 ? 2 : q >= 0.5 ? 1 : 0;
    if (tipUsed) g = Math.min(g, 3);
    if (mode === 'practice') g = Math.min(g, 2);
    if (missed.some((c) => c.critical)) g = Math.min(g, 2);
    if (resuscitated) g = Math.min(g, 1);
    if (dead()) g = 0;
    const grade = grades[g];
    const best = patient!.summary.right;
    const good = summary === best;
    return {
      stationId: station.id, caseId, mode, score: score + (good ? SUMMARY_POINTS : 0), bestCombo, hearts, ms: ms(),
      completion, technique, flow, comfort, grade, stars: grade === 'S' ? 3 : grade === 'A' ? 2 : grade === 'F' ? 0 : 1,
      done: [...done], missed: missed.map((c) => c.id), outOfFlow: [...late], order: [...done], unsafe: unsafe.map((u) => ({ ...u })),
      ...(summary === undefined ? {} : { findings: { right: good ? [best] : [], wrong: good ? [] : [summary], missed: good ? [] : [best], diagnosisRight: good } }),
    };
  }
  function resuscitate(): boolean {
    if (!dead() || mode === 'exam' || endedAt !== null) return false;
    hearts = 1; combo = 1; resuscitated = true;
    return true;
  }

  refill();
  return {
    ask, file, swap, hint, guide, end, finish, resuscitate,
    /** cards filed in the wrong tray */
    wrong: () => [...wrong],
    lost: () => unsafe.map((u) => u.message),
    get state(): TalkState {
      return {
        score, combo, hearts, ms: ms(), msLeft: mode === 'exam' ? Math.max(0, EXAM_MS - ms()) : null,
        dead: dead(), timeUp: timeUp(), over: over(), ended: endedAt !== null,
        hand: hand.map((id) => find(id)!), pending: pending?.card ?? null, done: [...done], left: open().length,
      };
    },
  };
}
