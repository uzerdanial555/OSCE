import { beforeEach, describe, expect, it } from 'vitest';
import { buildOfferDeck, createEngine, resolveSign } from '../../src/engine';
import * as store from '../../src/engine/storage';
import { deflationPlan } from '../../src/audio';
import type { Act, BodyAction, Context, PatientCase, Station, Step, Target } from '../../src/types';

const ctx = (c: Partial<Context> = {}): Context => ({ view: 'side', pose: 'supine', breath: 'normal', exposed: true, armsOut: false, ...c });
const body = (target: Target, a: Partial<BodyAction> = {}): BodyAction => ({ kind: 'body', tool: 'hand', target, gesture: 'tap', ms: 100, ctx: ctx(), ...a });
const say = (phrase: string, c: Partial<Context> = {}) => ({ kind: 'speech' as const, phrase, ctx: ctx(c) });
const step = (id: string, section: number, need: Step['need'], extra: Partial<Step> = {}): Step =>
  ({ id, no: id, label: id, section, need, tip: id, nudge: id, ...extra });
const patient: PatientCase = { id: 'p', name: 'n', age: 40, stem: '', heartRate: 70, respRate: 14, diagnosis: 'd', signs: {}, sounds: {}, notes: {}, findings: [] };
const station = (steps: Step[]): Station => ({
  id: 'llneuro', group: 'neuro', short: 's', kit: [], startPose: 'supine', exposure: 'legs', title: 't', tagline: 't',
  sections: [], cases: [patient], findingPool: [], diagnosisPool: [], parMs: 1, steps,
});
const make = (steps: Step[], mode: 'ward' | 'practice' = 'ward', p = patient) => {
  const e = createEngine({ station: station([step('wash', 0, [{ target: 'handrub' }]), step('intro', 0, [{ phrase: 'introduce' }]), ...steps]), patient: p, mode, now: () => 0 });
  e.act(body('handrub'));
  e.act(say('introduce'));
  return e;
};
const wiggle = (t: Target, act: Act = 'relax') => body(t, { gesture: 'wiggle', ctx: ctx({ act }) });

describe('match extensions', () => {
  it('act gates a part, and wiggle must go back and forth', () => {
    const e = make([step('tone', 1, [{ tool: 'hand', target: 'elbowR', gesture: 'wiggle', act: 'relax' }])]);
    expect(e.act(body('elbowR', { gesture: 'wiggle' })).kind).toBe('notYet');
    expect(e.act(body('elbowR', { gesture: 'drag', ctx: ctx({ act: 'relax' }) }))).toMatchObject({ kind: 'notYet', message: 'Move it back and forth.' });
    expect(e.act(wiggle('elbowR')).kind).toBe('step');
  });
  it('through needs every point', () => {
    const all: Target[] = ['fieldUR', 'fieldUL', 'fieldLR', 'fieldLL'];
    const e = make([step('eyes', 1, [{ tool: 'hand', target: all, gesture: 'drag', through: all }])]);
    expect(e.act(body('fieldUR', { gesture: 'link', to: 'fieldLL', path: ['fieldUR', 'fieldLL'] })))
      .toMatchObject({ kind: 'notYet', message: 'Take it through every point.' });
    expect(e.act(body('fieldUR', { gesture: 'drag', path: all })).kind).toBe('step');
  });
  it('either way earns the step, and parts of different ways do not mix', () => {
    const steps = [step('sense', 1, [{ tool: 'fork', target: 'bigToeR' }, { tool: 'fork', target: 'bigToeL' }],
      { alt: [[{ tool: 'hand', target: 'bigToeR', gesture: 'wiggle' }, { tool: 'hand', target: 'bigToeL', gesture: 'wiggle' }]], pairs: [['bigToeR', 'bigToeL']] })];
    const fork = (t: Target) => body(t, { tool: 'fork' });
    const e = make(steps);
    expect(e.act(fork('bigToeR')).kind).toBe('progress');
    expect(e.act(body('bigToeL', { gesture: 'wiggle' })).kind).toBe('progress');
    expect(e.state.done).not.toContain('sense');
    expect(e.act(body('bigToeR', { gesture: 'wiggle' })).kind).toBe('step');
    const f = make(steps);
    f.act(fork('bigToeL'));
    expect(f.guide()!.remaining[0]).toMatchObject({ tool: 'fork', target: 'bigToeR' });
    expect(f.act(fork('bigToeR')).kind).toBe('step');
  });
  it('the guide picks the way needing least change', () => {
    const e = make([step('x', 1, [{ tool: 'look', target: 'face', pose: 'standing' }], { alt: [[{ tool: 'look', target: 'eyes' }]] })]);
    expect(e.guide()!.remaining[0].target).toBe('eyes');
  });
  it('a pair list shorter than the targets still needs only those pairs', () => {
    const e = make([step('p', 1, [{ tool: 'cotton', target: ['l2R', 'l2L', 'sacrum'] }], { pairs: [['l2R', 'l2L']] })]);
    e.act(body('l2R', { tool: 'cotton' }));
    expect(e.act(body('l2L', { tool: 'cotton' })).kind).toBe('step');
  });
});

describe('optional steps', () => {
  const steps = [step('bonus', 1, [{ tool: 'look', target: 'face' }], { optional: true }), step('must', 0, [{ tool: 'look', target: 'eyes' }])];
  const face = body('face', { tool: 'look' }), eyes = body('eyes', { tool: 'look' });
  it('never counts as missed, and never makes others late', () => {
    const e = make(steps);
    expect(e.guide()!.step.id).toBe('must');
    e.act(face);
    expect(e.act(eyes).kind).toBe('step');
    expect(e.finish()).toMatchObject({ completion: 1, missed: [], outOfFlow: [], grade: 'S' });
    const f = make(steps);
    f.act(eyes);
    expect(f.state.stepsLeft).toBe(0);
    expect(f.guide()!.step.id).toBe('bonus');
    expect(f.finish()).toMatchObject({ completion: 1, missed: [] });
  });
});

describe('new unsafe codes', () => {
  it('standing tests need you beside him', () => {
    const e = make([]);
    expect(e.act(say('romberg', { view: 'foot' }))).toMatchObject({ kind: 'unsafe', unsafe: 'noStandby', hearts: 2 });
    expect(e.act(say('walkForMe', { view: 'front' })).kind).toBe('neutral');
  });
  it('explain the pin first, once', () => {
    const e = make([]);
    expect(e.act(body('l2R', { tool: 'pin' })).unsafe).toBe('sharpBeforeAsk');
    expect(e.act(body('l2R', { tool: 'pin' })).kind).toBe('stray');
    const f = make([]);
    f.act(say('explainPin'));
    expect(f.act(body('l2R', { tool: 'pin' })).kind).toBe('stray');
  });
  it('the guide explains the pin before using it', () => {
    const e = make([step('s', 1, [{ tool: 'pin', target: 'l2R' }])]);
    expect(e.guide()!.remaining[0]).toEqual({ phrase: 'explainPin' });
    e.act(say('explainPin'));
    expect(e.guide()!.remaining[0].tool).toBe('pin');
  });
  it('the clock, air points and torch touch nothing', () => {
    const e = createEngine({ station: station([step('intro', 0, [{ phrase: 'introduce' }])]), patient, mode: 'ward', now: () => 0 });
    for (const a of [body('clock', { gesture: 'hold' }), body('fieldUR', { gesture: 'drag' }), body('eyeR', { tool: 'torch' })]) {
      expect(e.act(a).unsafe).toBeUndefined();
    }
  });
});

describe('signs', () => {
  const p: PatientCase = { ...patient, signs: { 'look:hands': 'Pink.' }, moves: { armsForward: 'The right arm drifts down.' }, reflexes: { patellaR: 'brisk', achillesL: 'absent', soleR: 'brisk' }, weak: { kneeR: 3 } };
  const sign = (tool: BodyAction['tool'], target: Target, c: Partial<Context> = {}, gesture: BodyAction['gesture'] = 'hold') => resolveSign(p, { tool, target, ctx: ctx(c), gesture });
  it('covers moves, reflexes and power', () => {
    expect(sign('look', 'hands', { act: 'armsForward' })).toBe('The right arm drifts down.');
    expect(sign('look', 'face', { act: 'ah' })).toMatch(/palate/);
    expect(sign('look', 'hands')).toBe('Pink.');
    expect(sign('hammer', 'patellaR')).toBe('A brisk jerk.');
    expect(sign('hammer', 'patellaL')).toBe('A normal jerk.');
    expect(sign('hammer', 'achillesL', { act: 'clench' })).toMatch(/Still no jerk/);
    expect(sign('hand', 'soleR', {}, 'drag')).toBe('The big toe goes up.');
    expect(sign('hand', 'kneeR', { act: 'resist' }, 'wiggle')).toMatch(/3 out of 5/);
    expect(sign('hand', 'kneeL', { act: 'resist' }, 'wiggle')).toMatch(/5 out of 5/);
    expect(sign('hand', 'kneeL', { act: 'relax' }, 'wiggle')).toBe('Tone is normal.');
  });
});

describe('offers and saved progress', () => {
  const phrases = ['offerA', ...Array.from({ length: 14 }, (_, i) => `offerD${i}`)].map((id) => ({ id, category: 'Offer' as const, text: id, reply: '' }));
  it('deals nothing without offers, and honours fairOffers', () => {
    expect(buildOfferDeck(station([]), phrases)).toEqual([]);
    const s = { ...station([step('o', 0, [{ phrase: 'offerA' }])]), fairOffers: phrases.slice(1, 5).map((p) => p.id) };
    for (let i = 0; i < 30; i++) expect(buildOfferDeck(s, phrases).map((p) => p.id)).not.toContain('offerD0');
  });
  const mem = new Map<string, string>();
  beforeEach(() => {
    (globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) };
  });
  it('still reads what version 1 saved', () => {
    mem.set('three-hearts-v1', JSON.stringify({ best: { 'cvs:ward': { score: 900, grade: 'A', stars: 2, ms: 5 } }, boxes: { cvs: { pulse: 1 } }, streak: { day: 20000, count: 4 } }));
    expect(store.getBest('cvs', 'ward')?.score).toBe(900);
    expect(store.getBoxes('cvs')).toEqual({ pulse: 1 });
  });
  it('plans a deflation that brackets the pressures', () => {
    expect(deflationPlan(120, 80)).toMatchObject({ from: 140, to: 65, durationMs: 12500 });
  });
});
