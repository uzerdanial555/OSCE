import { beforeEach, describe, expect, it } from 'vitest';
import { buildOfferDeck, createEngine, isOffer, lookup, EXAM_MS, type EngineOptions } from '../../src/engine';
import * as store from '../../src/engine/storage';
import type { BodyAction, Context, PatientCase, Station, Step, Target } from '../../src/types';

const ctx = (c: Partial<Context> = {}): Context => ({ view: 'side', pose: 'semi', breath: 'normal', exposed: false, armsOut: false, ...c });
const body = (target: Target, a: Partial<BodyAction> = {}): BodyAction => ({ kind: 'body', tool: 'hand', target, gesture: 'tap', ms: 100, ctx: ctx(), ...a });
const say = (phrase: string) => ({ kind: 'speech' as const, phrase, ctx: ctx() });
const perc = (t: Target) => body(t, { tool: 'percuss' });
const step = (id: string, section: number, need: Step['need'], extra: Partial<Step> = {}): Step =>
  ({ id, no: id, label: id, section, need, tip: `tip ${id}`, nudge: `nudge ${id}`, ...extra });

const sides: Target[] = ['antUpperR', 'antUpperL', 'antLowerR', 'antLowerL'];
const station: Station = {
  id: 'resp', group: 'medical', short: 't', kit: [], startPose: 'supine', exposure: 'gown', title: 't', tagline: 't', sections: [], cases: [], findingPool: [], diagnosisPool: [], parMs: 1,
  steps: [
    step('wash', 0, [{ target: 'handrub' }]),
    step('intro', 0, [{ phrase: 'introduce' }], { critical: true }),
    step('expose', 1, [{ target: 'gown', gesture: 'drag' }]),
    step('pulse', 2, [{ tool: 'hand', target: 'wristR', gesture: 'hold', minMs: 2000 }]),
    step('percuss', 3, [{ tool: 'percuss', target: sides }], { pairs: [['antUpperR', 'antUpperL'], ['antLowerR', 'antLowerL']] }),
    step('ar', 3, [{ tool: 'diaphragm', target: 'tricuspid', pose: 'sitForward', breath: 'out' }]),
    step('collapse', 3, [{ tool: 'hand', target: 'wristL', gesture: 'drag', dir: 'up' }, { phrase: 'askShoulder' }]),
    step('washEnd', 4, [{ target: 'handrub' }], { after: ['wash', 'intro'] }),
  ],
};
const patient: PatientCase = {
  id: 'p', name: 'n', age: 50, stem: '', heartRate: 70, respRate: 14, diagnosis: 'dx', tender: 'rif',
  signs: { 'hand:wristR': 'a', 'hand:wristR@semi': 'b', 'hand:wristR#out': 'c', 'hand:wristR@semi#out': 'd' },
  sounds: {}, notes: {}, findings: ['f1', 'f2'],
};

let t = 0;
const make = (o: Partial<EngineOptions> = {}) => createEngine({ station, patient, mode: 'ward', now: () => t, ...o });
const ready = (o: Partial<EngineOptions> = {}) => {
  const e = make(o);
  e.act(body('handrub'));
  e.act(say('introduce'));
  return e;
};
const pulse = body('wristR', { gesture: 'hold', ms: 3000 });
const all = (e: ReturnType<typeof make>) => {
  e.act(body('gown', { gesture: 'drag' }));
  e.act(pulse);
  sides.forEach((s) => e.act(perc(s)));
  e.act(body('tricuspid', { tool: 'diaphragm', gesture: 'hold', ctx: ctx({ pose: 'sitForward', breath: 'out' }) }));
  e.act(body('wristL', { gesture: 'drag', dir: 'up' }));
  e.act(say('askShoulder'));
  e.act(body('handrub'));
};
beforeEach(() => { t = 0; });

describe('results', () => {
  it('scores steps with a capped combo', () => {
    const e = make();
    expect(e.act(body('handrub'))).toMatchObject({ kind: 'step', stepId: 'wash', points: 100, combo: 2 });
    expect(e.act(say('introduce'))).toMatchObject({ points: 200 });
    all(e);
    const r = e.finish();
    expect(r).toMatchObject({ grade: 'S', stars: 3, completion: 1, bestCombo: 5, missed: [] });
    expect(r.score).toBe(100 + 200 + 300 + 400 + 500 * 4);
  });
  it('covers neutral, stray, repeat and no farming', () => {
    const e = ready();
    expect(e.act({ kind: 'pose', pose: 'supine', ctx: ctx() }).kind).toBe('neutral');
    expect(e.act(say('breatheIn')).kind).toBe('neutral');
    e.act(body('handrub')); // the second tap is washEnd
    for (let i = 0; i < 5; i++) expect(e.act(body('handrub'))).toMatchObject({ kind: 'repeat', points: 0 });
    const before = e.state.score;
    expect(e.act(say('introduce'))).toMatchObject({ kind: 'repeat', points: 0 });
    expect(e.act(body('face'))).toMatchObject({ kind: 'stray', points: 0, combo: 1 });
    expect(e.state.score).toBe(before);
  });
  it('the end handrub is a separate later tap', () => {
    const e = make();
    e.act(say('introduce'));
    expect(e.act(body('handrub')).stepId).toBe('wash');
    expect(e.state.done).not.toContain('washEnd');
    expect(e.act(body('handrub')).stepId).toBe('washEnd');
    expect(e.act(body('handrub')).kind).toBe('repeat');
  });
  it('short holds never complete a step', () => {
    const e = ready();
    expect(e.act(body('wristR', { gesture: 'hold', ms: 1999 })).kind).toBe('notYet');
    expect(e.act(body('wristR', { gesture: 'tap', ms: 100 })).kind).toBe('notYet');
    expect(e.state.done).not.toContain('pulse');
    expect(e.act(pulse).kind).toBe('step');
  });
  it('notYet for position and missing prerequisite', () => {
    const e = ready();
    expect(e.act(body('tricuspid', { tool: 'diaphragm', gesture: 'hold' }))).toMatchObject({ kind: 'notYet', stepId: 'ar' });
    expect(make().act(body('handrub', { ctx: ctx() })).stepId).toBe('wash');
    const locked = createEngine({ station: { ...station, steps: [step('b', 0, [{ target: 'face', tool: 'look' }], { after: ['a'] })] }, patient, mode: 'ward', now: () => t });
    expect(locked.act(body('face', { tool: 'look' })).kind).toBe('notYet');
  });
  it('half points out of flow', () => {
    const e = ready();
    e.act(pulse);
    expect(e.act(body('gown', { gesture: 'drag' }))).toMatchObject({ kind: 'outOfFlow', points: 50, combo: 1 });
    expect(e.finish().outOfFlow).toEqual(['expose']);
  });
  it('progress and multi-need steps', () => {
    const e = ready();
    expect(e.act(body('wristL', { gesture: 'drag', dir: 'down' })).kind).toBe('stray');
    expect(e.act(body('wristL', { gesture: 'drag', dir: 'up' })).kind).toBe('progress');
    expect(e.act(body('wristL', { gesture: 'drag', dir: 'up' })).kind).toBe('repeat');
    expect(e.act(say('askShoulder'))).toMatchObject({ kind: 'step', stepId: 'collapse' });
  });
  it('one action can advance several steps', () => {
    const s = { ...station, steps: [step('a', 0, [{ phrase: 'x' }]), step('b', 0, [{ phrase: 'x' }])] };
    const e = createEngine({ station: s, patient, mode: 'ward', now: () => t });
    expect(e.act(say('x'))).toMatchObject({ kind: 'step', points: 300 });
    expect(e.state.done).toEqual(['a', 'b']);
  });
  it('matches links either way', () => {
    const s = { ...station, steps: [step('rr', 0, [{ tool: 'hand', gesture: 'link', target: 'wristR', to: 'wristL' }])] };
    const e = createEngine({ station: s, patient, mode: 'practice', now: () => t });
    e.act(body('handrub')); e.act(say('introduce'));
    expect(e.act(body('wristL', { gesture: 'link', to: 'wristR' })).kind).toBe('step');
  });
});

describe('pairs', () => {
  it('needs both sides back to back', () => {
    const e = ready();
    expect(e.act(perc('antUpperR')).kind).toBe('progress');
    expect(e.act(perc('antLowerR')).kind).toBe('progress');
    expect(e.act(perc('antUpperL')).kind).toBe('progress');
    expect(e.act(perc('antLowerL')).kind).toBe('progress');
    expect(e.state.done).not.toContain('percuss');
    expect(e.act(perc('antUpperL')).kind).toBe('repeat');
    expect(e.act(perc('antUpperR')).kind).toBe('progress');
    e.act(perc('antLowerR'));
    expect(e.act(say('breatheIn')).kind).toBe('neutral'); // talking does not break a pair
    expect(e.act(perc('antLowerL')).stepId).toBe('percuss');
  });
  it('another body action breaks the pair', () => {
    const e = ready();
    e.act(perc('antUpperR')); e.act(body('face', { tool: 'look' })); e.act(perc('antUpperL'));
    e.act(perc('antLowerR')); e.act(perc('antLowerL'));
    expect(e.state.done).not.toContain('percuss');
  });
});

describe('unsafe', () => {
  it('wash and intro fire once each, and earn nothing', () => {
    const e = make();
    expect(e.act(pulse)).toMatchObject({ kind: 'unsafe', unsafe: 'touchBeforeWash', hearts: 2, points: 0 });
    expect(e.act(pulse)).toMatchObject({ unsafe: 'touchBeforeIntro', hearts: 1 });
    expect(e.act(pulse)).toMatchObject({ kind: 'step', hearts: 1 });
  });
  it('gown, carotids, tender', () => {
    expect(make().act(body('gown', { gesture: 'drag' })).unsafe).toBe('exposeBeforeIntro');
    const e = ready();
    expect(e.act(body('carotidR', { gesture: 'link', to: 'carotidL' })).unsafe).toBe('bothCarotids');
    expect(e.act(body('rif', { gesture: 'hold', ms: 1599 })).kind).toBe('stray');
    expect(e.act(body('rif', { gesture: 'hold', ms: 1600 })).unsafe).toBe('pressedTender');
  });
  it('abdomen needs the pain question, once, abdo only', () => {
    const e = ready({ station: { ...station, id: 'abdo' } });
    expect(e.act(perc('lif')).unsafe).toBe('palpateNoPainAsk');
    expect(e.act(perc('lif')).kind).toBe('neutral');
    const ok = ready({ station: { ...station, id: 'abdo' } });
    ok.act(say('askPain'));
    expect(ok.act(body('lif')).kind).toBe('stray');
    expect(ready().act(body('lif')).kind).toBe('stray');
  });
  it('practice reports but keeps hearts', () => {
    const e = make({ mode: 'practice' });
    expect(e.act(pulse)).toMatchObject({ kind: 'unsafe', hearts: 3 });
  });
});

describe('guide', () => {
  it('names the partner side next and counts the section', () => {
    const e = ready();
    e.act(body('gown', { gesture: 'drag' })); e.act(pulse);
    expect(e.guide()).toMatchObject({ step: { id: 'percuss' }, section: 3, sectionDone: 0, sectionTotal: 3 });
    e.act(perc('antLowerL'));
    expect(e.guide()!.remaining.map((m) => m.target)).toEqual(['antLowerR', 'antUpperR', 'antUpperL']);
  });
  it('puts parts that need no change first', () => {
    const s = { ...station, steps: [step('two', 0, [{ tool: 'look', target: 'face', pose: 'leftLateral' }, { tool: 'look', target: 'eyes', pose: 'supine' }])] };
    const e = createEngine({ station: s, patient, mode: 'practice', now: () => t });
    expect(e.guide()!.remaining[0].target).toBe('eyes');
    e.act({ kind: 'pose', pose: 'leftLateral', ctx: ctx({ pose: 'leftLateral' }) });
    expect(e.guide()!.remaining[0].target).toBe('face');
  });
  it('is null when everything is done', () => {
    const e = ready();
    all(e);
    expect(e.guide()).toBeNull();
  });
});

describe('swipe round', () => {
  const s: Station = { ...station, steps: [
    step('intro', 0, [{ phrase: 'introduce' }]),
    step('o1', 0, [{ phrase: 'offerA' }]),
    step('o2', 0, [{ phrase: 'offerB' }]),
    step('last', 2, [{ tool: 'look', target: 'face' }]),
  ] };
  const make2 = (mode: 'ward' | 'exam' = 'ward') => createEngine({ station: s, patient, mode, now: () => t });

  it('keeps offers out of the guide, hints and section counts', () => {
    const e = make2();
    e.act(say('introduce'));
    expect(e.guide()).toMatchObject({ step: { id: 'last' }, sectionTotal: 1 });
    expect(e.hint()!.stepId).toBe('last');
    expect(e.state.stepsLeft).toBe(1);
    e.act(body('face', { tool: 'look' }));
    expect(e.guide()).toBeNull();
  });
  it('scores offers, decoys and skips without farming', () => {
    const e = make2();
    e.act(say('introduce'));
    e.act(body('face', { tool: 'look' }));
    e.startOffers();
    expect(e.act(say('offerA'))).toMatchObject({ kind: 'step', points: 300 }); // earlier section, still in flow
    expect(e.skipOffer('offerZ')).toMatchObject({ kind: 'neutral', points: 25, combo: 4 });
    expect(e.skipOffer('offerZ')).toMatchObject({ kind: 'repeat', points: 0 });
    expect(e.skipOffer('offerA').points).toBe(0);
    expect(e.act(say('offerY'))).toMatchObject({ kind: 'stray', combo: 1, points: 0 });
    e.act(say('offerB'));
    expect(e.finish()).toMatchObject({ outOfFlow: [], missed: [], score: 100 + 200 + 300 + 25 + 100 });
  });
  it('a skipped real offer is missed', () => {
    const e = make2();
    e.act(say('introduce'));
    expect(e.skipOffer('offerB')).toMatchObject({ kind: 'notYet', stepId: 'o2', points: 0, combo: 1 });
    expect(e.finish().missed).toContain('o2');
  });
  it('stops the exam clock and ignores everything but offers', () => {
    const e = make2('exam');
    t = 1000;
    e.startOffers();
    t = EXAM_MS * 2;
    expect(e.state).toMatchObject({ offering: true, over: false, ms: 1000 });
    expect(e.act(say('introduce')).kind).toBe('neutral');
    expect(e.act(say('offerA')).kind).toBe('step');
  });
  it('deals every real offer and only foreign decoys', () => {
    const phrases = ['offerA', 'offerB', ...Array.from({ length: 15 }, (_, i) => `offerD${i}`), 'introduce']
      .map((id) => ({ id, category: 'Offer' as const, text: id, reply: '' }));
    for (const r of [0, 0.5, 0.999]) {
      const ids = buildOfferDeck(s, phrases, () => r).map((p) => p.id);
      expect(ids.length).toBe(10 + Math.floor(r * 3));
      expect(ids).toEqual(expect.arrayContaining(['offerA', 'offerB']));
      expect(ids).not.toContain('introduce');
    }
    expect(s.steps.filter(isOffer).map((x) => x.id)).toEqual(['o1', 'o2']);
  });
});

describe('death, caps, hints', () => {
  const kill = (e: ReturnType<typeof make>) => { e.act(pulse); e.act(pulse); return e.act(body('carotidR', { gesture: 'link', to: 'carotidL' })); };
  it('ward death and resuscitate caps at C', () => {
    const e = make();
    expect(e.resuscitate()).toBe(false);
    expect(kill(e)).toMatchObject({ dead: true, hearts: 0 });
    expect(e.act(body('handrub')).kind).toBe('neutral');
    expect(e.resuscitate()).toBe(true);
    expect(e.state.hearts).toBe(1);
    e.act(body('handrub')); e.act(say('introduce')); all(e);
    expect(e.finish().grade).toBe('C');
  });
  it('exam stops at 0 hearts or 8 minutes', () => {
    const e = make({ mode: 'exam' });
    kill(e);
    expect(e.state.over).toBe(true);
    expect(e.resuscitate()).toBe(false);
    expect(e.finish().grade).toBe('F');
    t = 0;
    const slow = make({ mode: 'exam' });
    t = EXAM_MS;
    expect(slow.state).toMatchObject({ over: true, timeUp: true, msLeft: 0 });
    expect(slow.act(body('handrub')).kind).toBe('neutral');
  });
  it('missing critical caps at B', () => {
    const e = make({ mode: 'practice', startAt: [] });
    const many = Array.from({ length: 30 }, (_, i) => step(`s${i}`, 0, [{ phrase: `p${i}` }]));
    const big = createEngine({ station: { ...station, steps: [...many, step('c', 0, [{ phrase: 'c' }], { critical: true })] }, patient, mode: 'ward', now: () => t });
    many.forEach((_, i) => big.act(say(`p${i}`)));
    expect(big.finish().grade).toBe('B');
    expect(e.finish()).toMatchObject({ grade: 'F', score: 0 });
  });
  it('hints cost points, never below zero, and a tip caps at A', () => {
    const e = make();
    expect(e.hint()).toMatchObject({ level: 1, text: 'nudge wash', score: 0 });
    expect(e.hint()).toMatchObject({ level: 2, text: 'tip wash', score: 0 });
    e.act(body('handrub')); e.act(say('introduce')); all(e);
    expect(e.finish().grade).toBe('A');
    expect(make({ mode: 'exam' }).hint()).toBeNull();
    expect(make({ mode: 'practice' }).hint()).not.toBeNull();
    const easy = ready({ mode: 'practice' });
    all(easy);
    expect(easy.finish().grade).toBe('B');
  });
  it('findings bonus does not stack', () => {
    const e = ready();
    const base = e.finish().score;
    const a = e.finish(['f1', 'f1', 'zz'], 'dx');
    expect(a.score).toBe(base + 25 + 150);
    expect(a.findings).toEqual({ right: ['f1'], wrong: ['zz'], missed: ['f2'], diagnosisRight: true });
    expect(e.finish(['f1', 'zz'], 'dx').score).toBe(a.score);
    expect(e.act(pulse).kind).toBe('neutral');
  });
  it('picks the most specific sign', () => {
    expect(ready().act(body('wristR', { ctx: ctx({ breath: 'out' }) })).kind).toBe('notYet');
    expect(ready().act({ ...pulse, ctx: ctx({ breath: 'out' }) }).sign).toBe('d');
    expect(ready().act(pulse).sign).toBe('b');
    expect(lookup(patient.signs, 'hand:wristR', { pose: 'supine', breath: 'out' })).toBe('c');
    const k = { 'look:hands': 'plain', 'look:hands!hold': 'held', 'look:hands^armsOut': 'flap', 'look:hands^armsOut!hold': 'both', 'x@semi#out!tap': 'three' };
    const at = { pose: 'semi', breath: 'out' } as const;
    expect(lookup(k, 'look:hands', { ...at, armsOut: true }, 'hold')).toBe('both');
    expect(lookup(k, 'look:hands', { ...at, armsOut: true })).toBe('flap');
    expect(lookup(k, 'look:hands', at, 'hold')).toBe('held');
    expect(lookup(k, 'look:hands', at)).toBe('plain');
    expect(lookup(k, 'x', at, 'tap')).toBe('three');
  });
});

describe('storage', () => {
  const mem = new Map<string, string>();
  beforeEach(() => {
    mem.clear();
    (globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) };
  });
  const day = (d: number) => new Date(2026, 0, d, 12).getTime();
  it('keeps best, streak, boxes and builds a drill', () => {
    const e = ready();
    e.act(body('gown', { gesture: 'drag' }));
    const r = e.finish();
    expect(store.pickDrill(station)).toBeNull();
    store.saveReport(r, day(1));
    store.saveReport({ ...r, score: 1 }, day(2));
    expect(store.getBest('resp')?.score).toBe(r.score);
    expect(store.getBest('resp', 'ward')?.score).toBe(r.score);
    expect(store.getBest('resp', 'exam')).toBeNull();
    store.saveReport({ ...r, mode: 'exam', score: 7 }, day(2));
    expect(store.getBest('resp', 'exam')?.score).toBe(7);
    expect(store.getBest('resp')?.score).toBe(r.score);
    expect(store.getStreak(day(3))).toBe(2);
    expect(store.getStreak(day(5))).toBe(0);
    expect(store.getBoxes('resp')).toMatchObject({ wash: 4, pulse: 1 });
    const d = store.pickDrill(station)!;
    expect(d.weak).toEqual(['pulse', 'percuss', 'ar']);
    expect(d.exposed).toBe(true);
    const drill = make({ mode: 'drill', startAt: d.startAt });
    expect(drill.state).toMatchObject({ washed: true, introduced: true });
    expect(drill.act(pulse)).toMatchObject({ kind: 'step', points: 100 });
  });
  it('survives broken storage', () => {
    (globalThis as any).localStorage = { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); } };
    expect(() => store.saveReport(ready().finish())).not.toThrow();
    expect(store.getBest('resp')).toBeNull();
  });
});
