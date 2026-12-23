import { describe, expect, it } from 'vitest';
import { buildOfferDeck, createEngine, isOffer } from '../../src/engine';
import { PHRASES, STATIONS } from '../../src/content';
import { TARGETS, type Action, type Context, type Match, type Station, type Step, type Target, type Tool } from '../../src/types';

const one = <T>(v: T | T[] | undefined): T | undefined => (Array.isArray(v) ? v[0] : v);

/** Steps in sheet order, pushed back until their prerequisites are done. Throws on a cycle. */
function order(station: Station): Step[] {
  const out: Step[] = [];
  const left = [...station.steps].sort((a, b) => a.section - b.section);
  while (left.length) {
    const i = left.findIndex((s) => (s.after ?? []).every((id) => out.some((o) => o.id === id)));
    if (i < 0) throw new Error(`after cycle or unknown id in ${station.id}: ${left.map((s) => s.id)}`);
    out.push(...left.splice(i, 1));
  }
  return out;
}

const STANDBY = ['romberg', 'walk', 'tandem'];
const t_ = (a: Action) => (a.kind === 'body' ? `${a.tool} ${a.target}` : a.kind === 'speech' ? a.phrase : a.kind);
const bodyOf = (m: Match, ctx: Context, target?: Target): Action => {
  const t = target ?? one(m.target) ?? m.through![0];
  const to = one(m.to);
  const gesture = m.through ? 'drag' : (one(m.gesture) ?? (to ? 'link' : t === 'gown' ? 'drag' : 'tap'));
  const tool = (one(m.tool) ?? 'hand') as Exclude<Tool, 'move'>;
  return { kind: 'body', tool, target: t, gesture, ms: m.minMs ?? 100, to, dir: m.dir, path: m.through && [t, ...m.through], ctx };
};
const targets = (m: Match): Target[] => (m.phrase || m.becomes ? [] : [m.target ?? [], m.to ?? []].flat());

/** Does every step the `way`-th way it can be done (or the first way if it has fewer). */
function perform(station: Station, caseIndex: number, reverseNeeds: boolean, way: number) {
  const patient = station.cases[caseIndex];
  const e = createEngine({ station, patient, mode: 'ward', now: () => 0 });
  let pose = station.startPose;
  const send = (m: Match, target?: Target) => {
    const ctx: Context = {
      view: one(m.view) ?? 'side', pose: one(m.pose) ?? pose, breath: one(m.breath) ?? 'normal',
      exposed: true, armsOut: m.armsOut ?? false, act: one(m.act),
    };
    pose = ctx.pose;
    let a: Action;
    if (m.phrase) a = { kind: 'speech', phrase: m.phrase, ctx };
    else if (m.becomes) { pose = m.becomes; a = { kind: 'pose', pose, ctx: { ...ctx, pose } }; }
    else a = bodyOf(m, ctx, target);
    if (a.kind === 'body' && a.tool === 'pin') e.act({ kind: 'speech', phrase: 'explainPin', ctx });
    expect(e.act(a).unsafe, `${station.id}/${patient.id} ${t_(a)}`).toBeUndefined();
  };
  for (const step of order(station)) {
    if (e.state.done.includes(step.id)) continue;
    const needs = [...([step.need, ...(step.alt ?? [])][way] ?? step.need)];
    if (reverseNeeds) needs.reverse();
    const used = new Set<Match>();
    for (const [l, r] of step.pairs ?? []) {
      const left = needs.filter((m) => targets(m).includes(l));
      const right = needs.filter((m) => targets(m).includes(r));
      for (let i = 0; i < Math.max(left.length, right.length); i++) {
        if (left[i]) { used.add(left[i]); send(left[i], l); }
        if (right[i]) { used.add(right[i]); send(right[i], r); }
      }
    }
    needs.filter((m) => !used.has(m)).forEach((m) => send(m));
    expect(e.state.done, `${station.id}/${patient.id}`).toContain(step.id);
  }
  return e.finish([...patient.findings], patient.diagnosis);
}

describe.each(STATIONS)('golden path: $id', (station) => {
  it('has unique step ids and no after cycle', () => {
    expect(new Set(station.steps.map((s) => s.id)).size).toBe(station.steps.length);
    expect(() => order(station)).not.toThrow();
  });
  it.each(station.cases.map((c, i) => [c.id, i] as const))('%s completes with 3 hearts', (_, i) => {
    const ways = Math.max(...station.steps.map((s) => 1 + (s.alt?.length ?? 0)));
    for (let way = 0; way < ways; way++) {
      for (const reverse of [false, true]) {
        const r = perform(station, i, reverse, way);
        expect(r).toMatchObject({ completion: 1, hearts: 3, missed: [], unsafe: [], grade: 'S' });
        expect(r.findings?.missed).toEqual([]);
      }
    }
  });
});

/** Knows nothing but guide(): does the first remaining part, moving him first if it needs a position. */
function follow(station: Station, caseIndex: number) {
  const patient = station.cases[caseIndex];
  const e = createEngine({ station, patient, mode: 'practice', now: () => 0 });
  const ctx: Context = { view: 'side', pose: station.startPose, breath: 'normal', exposed: false, armsOut: false };
  const act = (a: Action) => {
    expect(e.act(a).unsafe, `${station.id}/${patient.id} ${t_(a)}`).toBeUndefined();
  };
  const move = (pose: Context['pose']) => {
    ctx.pose = pose;
    act({ kind: 'pose', pose, ctx: { ...ctx } });
  };
  // checking on him early must not make anything later count as late
  if (station.steps.some((s) => s.need.some((m) => m.phrase === 'comfortable'))) {
    act({ kind: 'speech', phrase: 'comfortable', ctx: { ...ctx } });
  }
  let turns = 0;
  for (let g = e.guide(); g; g = e.guide()) {
    expect(++turns, `stuck on ${station.id}/${patient.id} ${g.step.id}`).toBeLessThan(200);
    const m = g.remaining[0];
    expect(m, `nothing to do for ${g.step.id}`).toBeDefined();
    ctx.view = one(m.view) ?? 'side';
    ctx.breath = one(m.breath) ?? 'normal';
    ctx.armsOut = m.armsOut ?? false;
    if (m.becomes) { move(m.becomes); continue; }
    if (m.pose && ![m.pose].flat().includes(ctx.pose)) move(one(m.pose)!);
    if (m.act && ![m.act].flat().includes(ctx.act!)) {
      const wanted = one(m.act)!;
      const phrase = PHRASES.find((p) => p.act === wanted && (!p.stations || p.stations.includes(station.group)));
      expect(phrase, `${station.id}: no phrase for act ${wanted}`).toBeDefined();
      const view = ctx.view;
      if (STANDBY.includes(wanted)) ctx.view = 'front';
      act({ kind: 'speech', phrase: phrase!.id, ctx: { ...ctx } });
      ctx.view = view;
      ctx.act = wanted;
    }
    if (m.phrase) {
      act({ kind: 'speech', phrase: m.phrase, ctx: { ...ctx } });
      ctx.act = PHRASES.find((p) => p.id === m.phrase)?.act ?? ctx.act;
      continue;
    }
    const a = bodyOf(m, { ...ctx });
    act(a);
    if (a.kind === 'body' && a.target === 'gown') ctx.exposed = true;
  }
  expect(e.state.stepsLeft).toBe(0);
  e.startOffers();
  const deck = buildOfferDeck(station, PHRASES);
  const wanted = station.steps.filter(isOffer).map((s) => s.need[0].phrase);
  if (wanted.length) {
    expect(deck.length).toBeGreaterThanOrEqual(10);
    expect(deck.length).toBeLessThanOrEqual(12);
    expect(station.swipe, `${station.id} has offers but no swipe prompt`).toBeDefined();
  }
  expect(deck.map((p) => p.id)).toEqual(expect.arrayContaining(wanted));
  expect(new Set(deck.map((p) => p.id)).size).toBe(deck.length);
  for (const card of deck) {
    if (wanted.includes(card.id)) expect(e.act({ kind: 'speech', phrase: card.id, ctx: { ...ctx } }).kind).toBe('step');
    else expect(e.skipOffer(card.id).points).toBe(25);
  }
  expect([...e.state.offersMade].sort()).toEqual([...wanted].sort());
  return e.finish();
}

const TOOL_ORDER: Tool[] = ['look', 'hand', 'percuss', 'diaphragm', 'bell', 'move', 'hammer', 'torch', 'cotton', 'pin', 'fork', 'tape', 'cuff', 'tourniquet'];

describe.each(STATIONS)('content: $id', (station) => {
  const ways = (s: Step) => [s.need, ...(s.alt ?? [])];
  const parts = station.steps.flatMap((s) => ways(s).flat().map((m) => ({ s, m })));

  it('has a kit in Tool order that covers every tool it needs', () => {
    expect(station.kit.length).toBeLessThanOrEqual(8);
    expect(station.kit).toEqual(TOOL_ORDER.filter((t) => station.kit.includes(t)));
    const lacking = parts.filter(({ m }) => m.tool && !targets(m).includes('handrub') && ![m.tool].flat().some((t) => station.kit.includes(t)));
    expect(lacking.map(({ s, m }) => `${s.id}: ${m.tool}`)).toEqual([]);
  });
  it('only asks for phrases its drawer has, and real targets', () => {
    const bad = parts.flatMap(({ s, m }) => {
      const out: string[] = [];
      const p = PHRASES.find((x) => x.id === m.phrase);
      if (m.phrase && !p) out.push(`${s.id}: unknown phrase ${m.phrase}`);
      if (p && p.category !== 'Offer' && p.stations && !p.stations.includes(station.group)) out.push(`${s.id}: ${m.phrase} not shown to ${station.group}`);
      for (const t of [...targets(m), ...(m.through ?? [])]) if (!(TARGETS as readonly string[]).includes(t)) out.push(`${s.id}: ${t}`);
      return out;
    });
    expect(bad).toEqual([]);
  });
  it('covers every pair in some way of its step', () => {
    const loose = station.steps.flatMap((s) => (s.pairs ?? [])
      .filter(([l, r]) => !ways(s).some((w) => w.some((m) => targets(m).includes(l)) && w.some((m) => targets(m).includes(r))))
      .map(([l, r]) => `${s.id}: ${l}/${r}`));
    expect(loose).toEqual([]);
  });
  it('presents findings and diagnoses from its own pools', () => {
    for (const c of station.cases) {
      expect(station.findingPool).toEqual(expect.arrayContaining(c.findings));
      expect(station.diagnosisPool).toContain(c.diagnosis);
    }
  });
});

describe.each(STATIONS)('following the guide: $id', (station) => {
  it.each(station.cases.map((c, i) => [c.id, i] as const))('%s is never stuck', (_, i) => {
    expect(follow(station, i)).toMatchObject({ completion: 1, hearts: 3, missed: [], outOfFlow: [], unsafe: [], grade: 'B' });
  });
});
