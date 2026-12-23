/** Case tables are keyed `base[^armsOut][@pose][#breath][!gesture]`; the key with most matching suffixes wins.
 *  Signs may also be keyed `tool:from>to` for a drag between two targets, which beats everything. */
import type { Context, Gesture, PatientCase, PercussNote, SoundId, Target, Tool } from '../types';

export type Where = Pick<Context, 'pose' | 'breath'> & { armsOut?: boolean };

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

export const resolveSign = (p: PatientCase, at: At & { tool: Tool }): string | undefined =>
  (at.to && p.signs[`${at.tool}:${at.target}>${at.to}`]) || lookup(p.signs, `${at.tool}:${at.target}`, at.ctx, at.gesture);
export const resolveSound = (p: PatientCase, at: At): SoundId | undefined => lookup(p.sounds, at.target, at.ctx, at.gesture);
export const resolveNote = (p: PatientCase, at: At): PercussNote | undefined => lookup(p.notes, at.target, at.ctx, at.gesture);
