import { afterEach, expect, it } from 'vitest';
import { setCast, voice } from '../../src/ui/cast';
import { STATIONS } from '../../src/content';
afterEach(() => setCast('regular'));
it('leaves the words alone for men and the cat', () => { setCast('mochi'); expect(voice('Roll him to his left')).toBe('Roll him to his left'); });
it('switches pronouns for Vivian but not the sheet\'s he/she', () => {
  setCast('vivian');
  expect(voice('Mr Goh: roll him to his left. He winces.')).toBe('Mdm Goh: roll her to her left. She winces.');
  expect(voice('explains what he/she is going to do')).toBe('explains what he/she is going to do');
  for (const s of STATIONS) for (const c of s.cases) expect(voice([c.stem, ...Object.values(c.signs)].join(' '))).not.toMatch(/\b(he|him|his|Mr|boy)\b/i);
});
