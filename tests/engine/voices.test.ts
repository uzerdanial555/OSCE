import { expect, it } from 'vitest';
import saved from '../../tools/voices/lines.json';
import { PHRASES } from '../../src/content';
import { STUDENT_SAYS } from '../../src/ui/student';
import { allSpoken } from '../../src/ui/script';
import { spoken } from '../../src/ui/voices';
it('the recording script matches the lines in the game (else run node tools/voices/list.mjs)', () => expect(allSpoken()).toEqual(saved));
it('the student has something to say for every line in the drawer', () => expect(PHRASES.filter((p) => !STUDENT_SAYS[p.id]).map((p) => p.id)).toEqual([]));
it('stage directions and the examiner are never read out', () => {
  expect(spoken('*slow blink* That means something.')).toBe('That means something.');
  expect(spoken('(holds it)')).toBe('');
  expect(spoken('Examiner: "Noted."')).toBe('');
});
