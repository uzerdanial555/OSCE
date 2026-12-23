import { expect, it } from 'vitest';
import { buildOfferDeck, createEngine, resolveSign } from '../../src/engine';
import { PHRASES, STATIONS } from '../../src/content';
import type { Action, Context, Station } from '../../src/types';

const ctx: Context = { view: 'side', pose: 'supine', breath: 'normal', exposed: true, armsOut: false };
const say = (phrase: string): Action => ({ kind: 'speech', phrase, ctx });
const rub: Action = { kind: 'body', tool: 'hand', target: 'handrub', gesture: 'tap', ms: 50, ctx };
const run = (s: Station) => createEngine({ station: s, patient: s.cases[0], mode: 'ward', now: () => 0 });

it.each(STATIONS)('$id: checking comfort early does not make later steps late', (s) => {
  const e = run(s);
  e.act(rub); e.act(say('introduce')); e.act(say('comfortable'));
  if (s.id === 'abdo') e.act(say('askPain'));
  const r = e.act({ kind: 'body', tool: 'look', target: 'hands', gesture: 'hold', ms: 700, ctx: { ...ctx, view: 'hands' } });
  expect(r.kind).toBe('step');
});
it('the notch is felt towards the spleen, never towards the liver', () => {
  const p = STATIONS[2].cases[0];
  const at = (target: 'rif' | 'lhc', to: 'rhc' | 'lhc' | 'rif') => resolveSign(p, { tool: 'hand', target, to, gesture: 'link', ctx });
  expect(at('rif', 'lhc')).toMatch(/notch/);
  expect(at('lhc', 'rif')).toMatch(/notch/);
  expect(at('rif', 'rhc')).not.toMatch(/notch/);
});
it('the abdo deck never calls hepatomegaly wrong', () => {
  for (let i = 0; i < 50; i++) expect(buildOfferDeck(STATIONS[2], PHRASES).map((p) => p.id)).not.toContain('offerHepatomegaly');
});
