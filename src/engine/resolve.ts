/** Case tables are keyed `base[^armsOut][@pose][#breath][!gesture]`; the key with most matching suffixes wins.
 *  Signs may also be keyed `tool:from>to` for a drag between two targets, which beats everything. */
import type { Act, Context, Gesture, PatientCase, PercussNote, SoundId, Target, Tool } from '../types';

export type Where = Pick<Context, 'pose' | 'breath'> & { armsOut?: boolean; act?: Act };

export function lookup<T>(table: Partial<Record<string, T>>, base: string, ctx: Where, gesture?: Gesture): T | undefined {
  // earlier entries win a tie: arms out, then gesture, pose, breath
  const suffixes = [ctx.armsOut ? '^armsOut' : '', gesture ? `!${gesture}` : '', `@${ctx.pose}`, `#${ctx.breath}`];
  const masks = Array.from({ length: 16 }, (_, m) => m)
    .filter((m) => suffixes.every((s, i) => s || !(m & (8 >> i))));
  const count = (m: number) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
  masks.sort((a, b) => count(b) - count(a) || b - a);
  const [arms, ges, pose, breath] = suffixes;
  for (const m of masks) {
    const key = base + (m & 8 ? arms : '') + (m & 2 ? pose : '') + (m & 1 ? breath : '') + (m & 4 ? ges : '');
    if (table[key] !== undefined) return table[key];
  }
  return undefined;
}

/** A PressInfo or a BodyAction both fit. */
export interface At { target: Target; ctx: Where; gesture?: Gesture; to?: Target }

/** What a well person does when asked, for acts the student judges by watching. */
const NORMAL_ACT: Partial<Record<Act, string>> = {
  followFinger: 'Both eyes follow all the way. No nystagmus, no double vision.',
  farNear: 'Both pupils constrict and the eyes turn in.',
  faceMoves: 'Both sides of his face move equally.',
  ah: 'The palate rises evenly and the uvula stays in the middle.',
  tongue: 'The tongue comes out straight. No wasting or fasciculation.',
  shrug: 'Shoulders and neck are equally strong.',
  speech: 'His speech is clear.',
  armsForward: 'Both arms stay level. No drift.',
  fingerNose: 'Smooth and accurate both sides.',
  flipHands: 'Quick and regular both sides.',
  heelShin: 'The heel runs smoothly down the shin.',
  romberg: 'He stands steady with his eyes closed.',
  walk: 'A steady, normal gait.',
  tandem: 'Heel to toe without wobbling.',
  fist: 'A full fist, opened without trouble.',
  prayer: 'Palms meet flat.',
  reversePrayer: 'The backs of his hands meet comfortably.',
  elbows: 'Full movement at both elbows.',
  wristsUp: 'Wrists and fingers extend fully.',
  grip: 'He manages both without fuss.',
  swallow: 'Nothing unusual moves as he swallows.',
  cough: 'No cough impulse.',
  tiptoe: 'He rises easily each time.',
  bendForward: 'He bends freely and the spine curves smoothly.',
  bendSide: 'Equal side flexion both ways.',
  wall: 'The back of his head reaches the wall.',
  neckMoves: 'Full neck movement, without pain.',
  twist: 'Equal rotation both ways.',
};

const TENDON = /^(biceps|triceps|supinator|patella|achilles)/;
const REFLEX = { absent: 'No jerk.', normal: 'A normal jerk.', brisk: 'A brisk jerk.' };
const PLANTAR = { absent: 'The toes do not move.', normal: 'The toes curl down.', brisk: 'The big toe goes up.' };
const POWER = [
  'Nothing at all: power 0 out of 5.',
  'Only a flicker: power 1 out of 5.',
  'It moves, but cannot lift against gravity: power 2 out of 5.',
  'He beats gravity but not you: power 3 out of 5.',
  'He pushes back, but you can overcome him: power 4 out of 5.',
  'He holds firm: power 5 out of 5.',
];

export function resolveSign(p: PatientCase, at: At & { tool: Tool }): string | undefined {
  const { tool, target, ctx, gesture, to } = at;
  const act = ctx.act;
  if (to) {
    const key: string = [tool, ':', target, '>', to].join('');
    const link = p.signs[key];
    if (link) return link;
  }
  // what he does when asked is seen by looking, or by leading his eyes with a finger
  const watching = tool === 'look' || (act === 'followFinger' && target.startsWith('field'));
  if (act && watching && p.moves?.[act]) return p.moves[act];
  if (act === 'resist' && gesture === 'wiggle' && !target.startsWith('lump')) return POWER[p.weak?.[target] ?? 5];
  const written = lookup(p.signs, `${tool}:${target}`, ctx, gesture);
  if (written !== undefined) return written;
  if (act && watching) return NORMAL_ACT[act];
  if (tool === 'hammer' && TENDON.test(target)) {
    const level = p.reflexes?.[target] ?? 'normal';
    return level === 'absent' && act === 'clench' ? 'Still no jerk, even with his teeth clenched.' : REFLEX[level];
  }
  if (target.startsWith('sole') && p.reflexes?.[target]) return PLANTAR[p.reflexes[target]];
  if (act === 'relax' && gesture === 'wiggle') return 'Tone is normal.';
  return undefined;
}
export const resolveSound = (p: PatientCase, at: At): SoundId | undefined => lookup(p.sounds, at.target, at.ctx, at.gesture);
export const resolveNote = (p: PatientCase, at: At): PercussNote | undefined => lookup(p.notes, at.target, at.ctx, at.gesture);
