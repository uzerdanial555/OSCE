/** Who plays the patient, and how the words change with them. The case itself never changes. */
import type { CharacterId, PatientCase, Phrase } from '../types';
import { plainReply } from './kit';

export interface Cast { id: CharacterId; name: string; blurb: string; she?: boolean }
export const CAST: Cast[] = [
  { id: 'regular', name: 'Regular', blurb: 'Whoever the bed manager sends' },
  { id: 'vivian', name: 'Vivian', blurb: '44. Blow-dried for a ward bed', she: true },
  { id: 'marcus', name: 'Marcus', blurb: '32. Percuss around the abs' },
  { id: 'mochi', name: 'Mochi', blurb: 'Part cat. Entirely fluff' },
];
let current: Cast = CAST[0];
export const setCast = (id: CharacterId) => { current = CAST.find((c) => c.id === id) ?? CAST[0]; };
export const cast = () => current;

const SHE: [RegExp, string][] = [
  // "he/she" on the NUS sheet means the student, so words next to a slash are left alone
  [/(?<!\/)\bhe\b(?!\/)/g, 'she'], [/(?<!\/)\bHe\b(?!\/)/g, 'She'],
  [/(?<!\/)\b(?:him|his)\b(?!\/)/g, 'her'], [/(?<!\/)\b(?:Him|His)\b(?!\/)/g, 'Her'],
  [/\bMr\b/g, 'Mdm'], [/\bas a boy\b/g, 'as a girl'],
];
export const voice = (s: string): string => (current.she ? SHE.reduce((t, [a, b]) => t.replace(a, b), s) : s);

const LINES: Partial<Record<CharacterId, Record<string, string>>> = {
  vivian: { introduce: 'Lovely to meet you, doctor. Mind the hair.', comfortable: 'I am, darling. Could be a nicer pillow.', thank: 'You were very thorough. Good luck for your exam.', armsOut: 'Like I am drying my nails?' },
  marcus: { introduce: 'Sure, doc. I skipped the gym for this.', comfortable: 'All good. Is this bed rated for deadlifts?', thank: 'Thanks, doc. Go smash that exam.', armsOut: 'Like this? I practise in the mirror.' },
  mochi: { introduce: 'Mrrp? Okay. Warm hands, please.', comfortable: 'Prrrrr.', thank: 'Mrow. You may go.', armsOut: 'Behold: toe beans.', followFinger: 'Is it a laser? Please say it is a laser.', cough: 'Hairball. Sorry.', sayNinetyNine: 'Ninety-nyan. Ninety-nyan.', swallow: 'Lap lap lap.' },
};
/** A case's own answer matters clinically, so it always wins. The manikin never jokes. */
export const reply = (p: Phrase, c?: PatientCase, manikin = false): string =>
  c?.replies?.[p.id] ?? (manikin ? plainReply(p) : LINES[current.id]?.[p.id] ?? p.reply);
