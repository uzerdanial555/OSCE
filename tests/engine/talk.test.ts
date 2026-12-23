import { describe, expect, it } from 'vitest';
import { AMT_WAIT, FEMALE_ONLY, TALKS } from '../../src/content/talk';
import { EXAM_MS } from '../../src/engine';
import { asPatient, asStation, createTalk, HAND, speak } from '../../src/engine/talk';
import type { Mode, TalkStation } from '../../src/types';

const by = (id: string) => TALKS.find((t) => t.id === id)!;
const open = (s: TalkStation, mode: Mode = 'ward', caseId = s.cases[0].id, now = () => 0) =>
  createTalk({ station: s, caseId, mode, now, notNeeded: FEMALE_ONLY, wait: s.id === 'amt' ? AMT_WAIT : undefined });
const answer = (s: TalkStation, id: string, caseId: string) => s.cards.find((c) => c.id === id)?.judge?.right[caseId];
function play(s: TalkStation, e: ReturnType<typeof open>, caseId = s.cases[0].id, skip: string[] = []) {
  for (const c of s.cards) {
    if (skip.includes(c.id) || FEMALE_ONLY.includes(c.id)) continue;
    e.ask(c.id);
    const right = answer(s, c.id, caseId);
    if (right) e.file(right);
  }
}
const cases = TALKS.flatMap((s) => s.cases.map((c) => [s.id, c.id] as const));

describe('content', () => {
  it.each(cases)('%s %s is complete and consistent', (sid, cid) => {
    const s = by(sid);
    const ids = [...s.cards, ...s.decoys].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(s.cases).toHaveLength(3);
    expect(s.decoys.length).toBeGreaterThanOrEqual(5);
    for (const c of s.cards) {
      expect(c.answer[cid], c.id).toBeTruthy();
      expect(speak(c.answer[cid]) + speak(c.answer[cid], true), c.id).not.toMatch(/[{}|]/);
      expect(c.section).toBeLessThan(s.sections.length);
      if (c.judge) expect(c.judge.options, c.id).toContain(c.judge.right[cid]);
    }
    const { options, right } = s.cases.find((c) => c.id === cid)!.summary;
    expect(options).toHaveLength(4);
    expect(options).toContain(right);
  });
  it('has every row of the sheet', () => {
    const rows = (id: string) => [...new Set(by(id).cards.map((c) => c.no))];
    const upTo = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));
    expect(rows('badl')).toEqual(upTo(9));
    expect(rows('iadl')).toEqual(upTo(9));
    expect(rows('amt')).toEqual(upTo(13));
    expect(rows('history')).toEqual(['1', '2', '3.1', '3.2', '3.3', '3.4', '3.5', '4.1', '4.2', '4.3', '4.4', '4.5', '5.1', '5.2', '5.3', '5.4', '6.1', '6.2', '6.3', '6.4', '6.5', '7.1', '7.2', '8', '9', '10']);
  });
  it('AMT is out of 10, and each summary matches the marks and the cut-off', () => {
    const s = by('amt');
    const scored = s.cards.filter((c) => c.judge);
    expect(scored).toHaveLength(10);
    for (const [id, cutoff] of [['amt-wee', 7], ['amt-fernandez', 9], ['amt-osman', 7]] as const) {
      const got = scored.filter((c) => c.judge!.right[id] === 'Correct').length;
      const { right } = s.cases.find((c) => c.id === id)!.summary;
      expect(right).toMatch(new RegExp(`^${got} out of 10\\..*below ${cutoff}, so this ${got < cutoff ? 'suggests' : 'does not suggest'}`));
    }
  });
});

describe('a round', () => {
  it.each(cases)('%s %s: a perfect run on Normal is 100% and S', (sid, cid) => {
    const s = by(sid), e = open(s, 'ward', cid);
    play(s, e, cid);
    const r = e.finish(s.cases.find((c) => c.id === cid)!.summary.right);
    expect(r).toMatchObject({ completion: 1, technique: 1, flow: 1, comfort: 1, grade: 'S', stars: 3, hearts: 3, missed: [], bestCombo: 5 });
    expect(r.findings?.diagnosisRight).toBe(true);
  });
  it.each(TALKS)('$id: Easy is capped at B and never loses a heart', (s) => {
    const e = open(s, 'practice');
    e.ask(s.decoys[0].id); // before the introduction
    play(s, e);
    expect(e.finish()).toMatchObject({ grade: 'B', hearts: 3 });
  });
  it('asking before the introduction costs one heart, once, and earns nothing', () => {
    const e = open(by('badl'));
    expect(e.ask('b-eat')).toMatchObject({ kind: 'unsafe', hearts: 2 });
    expect(e.ask('b-eat')).toMatchObject({ kind: 'progress', hearts: 2 });
  });
  it('decoys cost the combo, not a heart', () => {
    const e = open(by('badl'));
    e.ask('b-intro');
    expect(e.ask('rude-slow')).toMatchObject({ kind: 'stray', combo: 1, hearts: 3, points: 0 });
  });
  it('the wrong tray costs the combo, or a heart when safety is at stake', () => {
    const s = by('badl'), e = open(s, 'ward', 'badl-samad');
    e.ask('b-intro');
    e.ask('b-eat');
    expect(e.ask('b-dress').kind).toBe('neutral'); // one answer at a time
    expect(e.file('Independent')).toMatchObject({ kind: 'notYet', hearts: 3, combo: 1, right: 'Assistance' });
    e.ask('b-swallow');
    expect(e.file('Intact')).toMatchObject({ kind: 'unsafe', hearts: 2 });
    expect(e.finish().missed).toEqual(expect.arrayContaining(['b-eat', 'b-swallow']));
  });
  it('an earlier section asked late scores half', () => {
    const e = open(by('history'));
    e.ask('h-demo'); e.ask('h-ps'); e.ask('h-pmh');
    expect(e.ask('h-site')).toMatchObject({ kind: 'outOfFlow', points: 50, combo: 1 });
  });
  it('recall waits for the phrase and three other questions', () => {
    const e = open(by('amt'));
    e.ask('a-intro');
    expect(e.ask('a-recall')).toMatchObject({ kind: 'notYet' });
    e.ask('a-phrase');
    expect(e.ask('a-recall')).toMatchObject({ kind: 'notYet' });
    for (const id of ['a-where', 'a-pm', 'a-job']) { e.ask(id); e.file('Correct'); }
    expect(e.ask('a-recall')).toMatchObject({ kind: 'progress', file: true });
  });
  it('recall never dead-ends when the phrase was given last', () => {
    const s = by('amt'), e = open(s);
    play(s, e, s.cases[0].id, ['a-phrase', 'a-recall', 'a-thank']);
    e.ask('a-phrase');
    expect(e.ask('a-recall').kind).toBe('progress');
    expect(e.file('Wrong')).toMatchObject({ kind: 'outOfFlow', points: 50 });
  });
  it('hints: none on Hard, a nudge, then the card itself and an A at best', () => {
    expect(open(by('badl'), 'exam').hint()).toBeNull();
    const s = by('badl'), e = open(s);
    e.ask('b-intro');
    expect(e.hint()).toMatchObject({ level: 1, id: 'b-dress' });
    expect(e.state.score).toBe(75);
    expect(e.hint()).toMatchObject({ level: 2, id: 'b-dress' });
    expect(e.state.score).toBe(25);
    expect(e.state.hand.map((c) => c.id)).toContain('b-dress');
    play(s, e);
    expect(e.finish().grade).toBe('A');
  });
  it('missing a critical card caps the grade at B', () => {
    const s = by('history'), e = open(s);
    play(s, e, s.cases[0].id, ['h-ps']);
    expect(e.finish()).toMatchObject({ grade: 'B', missed: ['h-ps'] });
  });
  it('zero hearts: resuscitation caps at C, and Hard stops instead', () => {
    const s = by('badl');
    const kill = (mode: Mode) => {
      const e = open(s, mode, 'badl-samad');
      e.ask('b-eat');
      for (const [id, tray] of [['b-walk', 'Assistance'], ['b-transfer', 'Assistance']]) { e.ask(id); e.file(tray); }
      return e;
    };
    const e = kill('ward');
    expect(e.state.dead).toBe(true);
    expect(e.ask('b-intro').kind).toBe('neutral');
    expect(e.resuscitate()).toBe(true);
    play(s, e, 'badl-samad');
    expect(e.finish().grade).toBe('C');
    const x = kill('exam');
    expect(x.state.over).toBe(true);
    expect(x.resuscitate()).toBe(false);
    expect(x.finish().grade).toBe('F');
  });
  it('Hard stops at eight minutes', () => {
    let t = 0;
    const e = open(by('amt'), 'exam', 'amt-wee', () => t);
    t = EXAM_MS;
    expect(e.state).toMatchObject({ timeUp: true, over: true });
    expect(e.ask('a-intro').kind).toBe('neutral');
  });
  it('the menstrual card is free on a man and required on a woman', () => {
    const s = by('history'), e = open(s);
    e.ask('h-demo');
    expect(e.ask('h-menses')).toMatchObject({ kind: 'neutral', combo: 2 });
    const f = createTalk({ station: s, caseId: 'hist-lim', mode: 'ward', now: () => 0 });
    play(s, f as ReturnType<typeof open>);
    expect(f.finish().missed).toEqual(['h-menses']);
  });
});

describe('the hand', () => {
  it.each(TALKS)('$id: always holds a card for the section in hand, never only those', (s) => {
    for (let n = 0; n < 20; n++) {
      const e = open(s);
      for (;;) {
        const g = e.guide();
        if (!g) break;
        const { hand } = e.state;
        expect(new Set(hand.map((c) => c.id)).size).toBe(hand.length);
        expect(hand.length).toBeLessThanOrEqual(HAND);
        const here = hand.filter((c) => s.cards.some((x) => x.id === c.id && x.section === g.section && !FEMALE_ONLY.includes(x.id)));
        expect(here.length).toBeGreaterThan(0);
        const pickable = here.find((c) => c.id !== 'a-recall' || !e.state.hand.length) ?? here[0];
        const r = e.ask(pickable.id);
        if (r.file) e.file(answer(s, pickable.id, s.cases[0].id)!);
      }
      expect(e.finish()).toMatchObject({ completion: 1, grade: 'S' });
    }
  });
  it('swapping keeps the size and gives the card back to the pile', () => {
    const e = open(by('history'));
    const first = e.state.hand[0].id;
    e.swap(first);
    expect(e.state.hand).toHaveLength(HAND);
    expect(e.state.hand.map((c) => c.id)).not.toContain(first);
    e.swap();
    expect(e.state.hand).toHaveLength(HAND);
    expect(e.state.hand.map((c) => c.id)).toContain('h-demo');
  });
});

it('adapts to what the mark sheet and the scene expect', () => {
  const s = by('amt'), st = asStation(s), p = asPatient(s, 'amt-osman');
  expect(st.steps.map((x) => x.id)).toEqual(s.cards.map((c) => c.id));
  expect(p).toMatchObject({ name: 'Mr Osman', age: 84 });
});
