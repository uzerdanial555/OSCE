import { expect, it } from 'vitest';
import { buildOfferDeck, resolveSign } from '../../src/engine';
import { PHRASES, STATIONS } from '../../src/content';
import type { Context } from '../../src/types';

const ctx: Context = { view: 'side', pose: 'supine', breath: 'normal', exposed: true, armsOut: false };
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
