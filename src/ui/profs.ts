/** Three cartoon professors at the back of the ward. They encourage; they never flirt, hint or scold. */
import type { ProfId } from '../types';

export type Moment = 'roll' | 'max' | 'stumble' | 'heart' | 'revive' | 'half' | 'S' | 'A' | 'B' | 'C' | 'F';
const LINES: Record<Moment, [ProfId, string][]> = {
  roll: [['checks', 'Good. Systematic. I like that.'], ['stripes', 'Yes! Keep that flow going!'], ['redtie', 'Hmm. Acceptable. Very acceptable.']],
  max: [['redtie', 'Now THAT is an examination!'], ['stripes', 'You are on fire! Clinically well, but on fire!'], ['checks', 'Beautiful. The patient is in good hands.']],
  stumble: [['checks', 'Breathe. Go back to your routine.'], ['stripes', 'No stress! Everyone blanks. Carry on!'], ['redtie', 'I failed my first one too. Do not tell anybody.']],
  heart: [['stripes', 'Better here than in the real exam. You have got this!'], ['checks', 'Now you will never forget that one.'], ['redtie', 'Again. Slowly. You know this.']],
  revive: [['stripes', 'We are SO back!'], ['redtie', 'Let us not put that in the notes.'], ['checks', 'A second chance. Use it well.']],
  half: [['checks', 'Halfway. Steady hands.'], ['stripes', 'Halfway there! Looking good!'], ['redtie', 'Half done. Do not get comfortable.']],
  S: [['redtie', 'I have no comments. I never have no comments.'], ['checks', 'I would let you examine my own mother.']],
  A: [['stripes', 'So close to perfect! One more run?'], ['checks', 'Very good work. Truly.']],
  B: [['checks', 'Solid. Polish the red bits and come back.'], ['stripes', 'That is a pass! Now let us make it pretty!']],
  C: [['stripes', 'You survived! So did he! We build from here!'], ['redtie', 'I have seen worse. From consultants.']],
  F: [['checks', 'Every good doctor has had a day like this. Again tomorrow.'], ['stripes', 'Shake it off. One more go, just the red ones!'], ['redtie', 'Failing here is free. Use it.']],
};
export const PROF_NAME: Record<ProfId, string> = { checks: 'Prof Checks', stripes: 'Prof Stripes', redtie: 'Prof Red Tie' };

let last = -1e9;
const used = new Set<string>();
export const resetProfs = () => { last = -1e9; used.clear(); };
export function prof(m: Moment, now: number, rng: () => number = Math.random): { who: ProfId; line: string } | null {
  const must = m.length === 1 || m === 'heart' || m === 'revive' || m === 'max';
  if (!must && now - last < 25_000) return null;
  const fresh = LINES[m].filter(([, l]) => !used.has(l));
  if (!fresh.length) return null;
  const [who, line] = fresh[Math.floor(rng() * fresh.length)];
  used.add(line); last = now;
  return { who, line };
}
export const allProfLines = (): [ProfId, string][] => Object.values(LINES).flat();
