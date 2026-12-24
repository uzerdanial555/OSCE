import { expect, it } from 'vitest';
import saved from '../../tools/voices/lines.json';
import { allSpoken } from '../../src/ui/script';
import { spoken } from '../../src/ui/voices';
it('the recording script matches the lines in the game (else run node tools/voices/list.mjs)', () => expect(allSpoken()).toEqual(saved));
it('stage directions and the examiner are never read out', () => {
  expect(spoken('*slow blink* That means something.')).toBe('That means something.');
  expect(spoken('(holds it)')).toBe('');
  expect(spoken('Examiner: "Noted."')).toBe('');
});
