import { describe, expect, it } from 'vitest';
import { buildOfferDeck, createEngine, isOffer, START_POSE } from '../../src/engine';
import { PHRASES, STATIONS } from '../../src/content';
import type { Action, Context, Match, Station, Step, Target } from '../../src/types';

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

function perform(station: Station, caseIndex: number, reverseNeeds: boolean) {
  const patient = station.cases[caseIndex];
  const e = createEngine({ station, patient, mode: 'ward', now: () => 0 });
  let pose = START_POSE[station.id];
  const send = (m: Match, target?: Target) => {
    const ctx: Context = {
      view: one(m.view) ?? 'side', pose: one(m.pose) ?? pose, breath: one(m.breath) ?? 'normal',
      exposed: true, armsOut: m.armsOut ?? false,
    };
    pose = ctx.pose;
    let a: Action;
    if (m.phrase) a = { kind: 'speech', phrase: m.phrase, ctx };
    else if (m.becomes) { pose = m.becomes; a = { kind: 'pose', pose, ctx: { ...ctx, pose } }; }
    else {
      const t = target ?? one(m.target)!;
      const gesture = one(m.gesture) ?? (t === 'gown' ? 'drag' : 'tap');
      a = { kind: 'body', tool: one(m.tool) === 'move' ? 'hand' : ((one(m.tool) ?? 'hand') as 'hand'), target: t, gesture, ms: m.minMs ?? 100, to: one(m.to), dir: m.dir, ctx };
    }
    const r = e.act(a);
    expect(r.unsafe, `${station.id}/${patient.id} ${t_(a)}`).toBeUndefined();
  };
  for (const step of order(station)) {
    if (e.state.done.includes(step.id)) continue;
    const needs = reverseNeeds ? [...step.need].reverse() : step.need;
    for (const m of needs) {
      const targets = [m.target ?? []].flat();
      const pairs = (step.pairs ?? []).filter(([l, r]) => targets.includes(l) && targets.includes(r));
      if (pairs.length) pairs.forEach(([l, r]) => { send(m, l); send(m, r); });
      else send(m);
    }
    expect(e.state.done, `${station.id}/${patient.id}`).toContain(step.id);
  }
  return e.finish([...patient.findings], patient.diagnosis);
}
const t_ = (a: Action) => (a.kind === 'body' ? `${a.tool} ${a.target}` : a.kind);

describe.each(STATIONS)('golden path: $id', (station) => {
  it('has unique step ids and no after cycle', () => {
    expect(new Set(station.steps.map((s) => s.id)).size).toBe(station.steps.length);
    expect(() => order(station)).not.toThrow();
  });
  it.each(station.cases.map((c, i) => [c.id, i] as const))('%s completes with 3 hearts', (_, i) => {
    for (const reverse of [false, true]) {
      const r = perform(station, i, reverse);
      expect(r).toMatchObject({ completion: 1, hearts: 3, missed: [], unsafe: [], grade: 'S' });
      expect(r.findings?.missed).toEqual([]);
    }
  });
});

/** Knows nothing but guide(): does the first remaining part, moving him first if it needs a position. */
function follow(station: Station, caseIndex: number) {
  const patient = station.cases[caseIndex];
  const e = createEngine({ station, patient, mode: 'practice', now: () => 0 });
  const ctx: Context = { view: 'side', pose: START_POSE[station.id], breath: 'normal', exposed: false, armsOut: false };
  const act = (a: Action) => {
    expect(e.act(a).unsafe, `${station.id}/${patient.id} ${t_(a)}`).toBeUndefined();
  };
  const move = (pose: Context['pose']) => {
    ctx.pose = pose;
    act({ kind: 'pose', pose, ctx: { ...ctx } });
  };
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
    if (m.phrase) { act({ kind: 'speech', phrase: m.phrase, ctx: { ...ctx } }); continue; }
    const target = one(m.target)!;
    act({ kind: 'body', tool: (one(m.tool) ?? 'hand') as 'hand', target, gesture: one(m.gesture) ?? 'tap', ms: m.minMs ?? 100, to: one(m.to), dir: m.dir, ctx: { ...ctx } });
    if (target === 'gown') ctx.exposed = true;
  }
  expect(e.state.stepsLeft).toBe(0);
  e.startOffers();
  const deck = buildOfferDeck(station, PHRASES);
  expect(deck.length).toBeGreaterThanOrEqual(10);
  expect(deck.length).toBeLessThanOrEqual(12);
  const wanted = station.steps.filter(isOffer).map((s) => s.need[0].phrase);
  expect(deck.map((p) => p.id)).toEqual(expect.arrayContaining(wanted));
  expect(new Set(deck.map((p) => p.id)).size).toBe(deck.length);
  for (const card of deck) {
    if (wanted.includes(card.id)) expect(e.act({ kind: 'speech', phrase: card.id, ctx: { ...ctx } }).kind).toBe('step');
    else expect(e.skipOffer(card.id).points).toBe(25);
  }
  expect([...e.state.offersMade].sort()).toEqual([...wanted].sort());
  return e.finish();
}

describe.each(STATIONS)('following the guide: $id', (station) => {
  it.each(station.cases.map((c, i) => [c.id, i] as const))('%s is never stuck', (_, i) => {
    expect(follow(station, i)).toMatchObject({ completion: 1, hearts: 3, missed: [], outOfFlow: [], unsafe: [], grade: 'B' });
  });
});
