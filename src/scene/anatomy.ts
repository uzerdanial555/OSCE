/** Where every place added for the limb, neck, spine and manikin stations sits, and which of them a finger means.
 *  side: -1 = his right, 1 = his left. Limb frames: -y runs to the hand or foot, +z is the front of the limb (palm side for the forearm),
 *  and x = side * something is the thumb side of the arm and the outer side of the leg. */
import { Vector3 } from 'three';
import type { Act, Pose, Station, Target, Tool, View } from '../types';
import type { Anchor, Part } from './patient';

export const UPPER = 0.262, FORE = 0.232, THIGH = 0.39, SHIN = 0.37;
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const T = (s: string, r: boolean) => `${s}${r ? 'R' : 'L'}` as Target;

/** Everything the meaning of a press depends on besides the spot. */
export interface Env { view: View; pose: Pose; act?: Act; exposed: boolean; exposure: Station['exposure']; manikin: boolean; joints: boolean; goitre: boolean; /** this case has leg pulses to feel / wounds to test with cotton */ pulses: boolean; wounds: boolean }
export type Press = Exclude<Tool, 'move'>;
export const STANDING_STILL = new Set<Act>(['romberg', 'walk', 'tandem']);
export const upright = (p: Pose) => p === 'sitEdge' || p === 'standing';

type Front = (x: number, y: number, dir?: number) => Vector3;
type Around = (y: number, deg: number, side: number) => Vector3;

export function newAnchors(A: Partial<Record<Target, Anchor[]>>, o: { front: Front; around: Around; cat: boolean; limb: number; breast: boolean }) {
  const { front, around, cat, limb: W } = o, put = (t: Target, part: Part, r: number, ...p: Vector3[]) => { A[t] = p.map((q) => ({ part, p: q, r })); }, back = (x: number, y: number) => front(x, y, -1);
  for (const right of [true, false]) {
    const s = right ? -1 : 1, P = (n: string) => `${n}${right ? 'R' : 'L'}` as Part, at = (n: string, part: string, r: number, ...p: Vector3[]) => put(T(n, right), P(part), r, ...p);
    // arm
    at('shoulder', 'upper', 0.09, v(s * (0.044 + W), 0.0, 0.034), v(s * (0.055 + W), 0.0, 0));
    at('upperArm', 'upper', 0.09, v(s * (0.045 + W), -0.125, 0.018), v(0, -0.125, 0.05), v(0, -0.125, -0.045)); at('c5', 'upper', 0.085, v(s * (0.047 + W), -0.105, 0.012), v(s * 0.03, -0.105, 0.042));
    at('biceps', 'upper', 0.07, v(0, -UPPER + 0.022, 0.041)); at('triceps', 'upper', 0.07, v(s * 0.02, -UPPER + 0.05, -0.037), v(0, -UPPER + 0.05, -0.043));
    at('elbow', 'upper', 0.075, v(s * 0.04, -UPPER + 0.002, 0), v(0, -UPPER - 0.004, -0.036), v(0, -UPPER, 0.04));
    at('foreArm', 'fore', 0.085, v(s * 0.038, -0.105, 0), v(0, -0.105, 0.037), v(0, -0.105, -0.036), v(-s * 0.038, -0.105, 0));
    at('supinator', 'fore', 0.065, v(s * 0.028, -FORE + 0.06, 0.004), v(s * 0.02, -FORE + 0.06, 0.02)); at('t1', 'fore', 0.075, v(-s * 0.036, -0.045, 0.012), v(-s * 0.02, -0.045, 0.034));
    at('thumb', 'hand', 0.045, v(s * 0.06, -0.08, 0.02)); at('c6', 'hand', 0.045, v(s * 0.05, -0.066, 0.016)); at('palm', 'hand', 0.06, v(0, -0.062, 0.018));
    at('c7', 'hand', 0.05, v(s * 0.0135, -0.142, 0.014), v(s * 0.0135, -0.142, -0.006)); at('c8', 'hand', 0.045, v(-s * 0.036, -0.122, 0.012), v(-s * 0.036, -0.122, -0.008));
    at('fingers', 'hand', 0.06, v(0, -0.135, 0.014), v(0, -0.135, -0.008), v(0, -0.105, -0.014)); at('mcp', 'hand', 0.06, v(0, -0.083, -0.015), v(0, -0.083, 0.016)); at('pip', 'hand', 0.06, v(0, -0.121, -0.011), v(0, -0.121, 0.015)); at('dip', 'hand', 0.06, v(0, -0.154, -0.004), v(0, -0.154, 0.017));
    // leg
    at('hip', 'thigh', 0.09, v(s * 0.075, -0.02, 0.03), v(s * 0.05, -0.025, 0.065)); at('knee', 'shin', 0.075, v(0, 0.012, 0.052), v(s * 0.045, 0.01, 0.02), v(-s * 0.038, 0.03, 0.028));
    at('patella', 'shin', 0.08, v(0, -0.036, 0.05)); at('achilles', 'shin', 0.075, v(-s * 0.022, -SHIN + 0.032, -0.03), v(0, -SHIN + 0.03, -0.038));
    at('ankle', 'shin', 0.055, v(0, -SHIN + 0.052, 0.038), v(s * 0.036, -SHIN + 0.03, 0.008), v(-s * 0.036, -SHIN + 0.03, 0.01));
    at('sole', 'foot', 0.065, v(s * 0.012, -0.076, 0.045)); at('heel', 'foot', 0.05, v(0, -0.071, -0.028), v(0, -0.05, -0.05), v(-s * 0.034, -0.052, -0.02), v(s * 0.034, -0.052, -0.02));
    at('bigToe', 'foot', 0.044, v(-s * 0.032, -0.05, 0.135), v(-s * 0.031, -0.046, 0.122)); at('toes', 'foot', 0.045, v(s * 0.014, -0.052, 0.128), v(s * 0.014, -0.047, 0.116));
    at('l2', 'thigh', 0.13, v(0, -0.15, 0.068 + W), v(s * 0.02, -0.215, 0.07)); at('l3', 'thigh', 0.1, v(-s * 0.036, -0.335, 0.04), v(-s * 0.05, -0.335, 0.012)); at('l4', 'shin', 0.11, v(-s * 0.034, -0.215, 0.03), v(-s * 0.04, -0.215, 0.008));
    at('l5', 'foot', 0.05, v(-s * 0.004, -0.026, 0.07)); at('s1', 'foot', 0.05, v(s * 0.034, -0.042, 0.014), v(s * 0.037, -0.05, 0.04));
    put(T('femoral', right), 'torso', 0.065, front(s * 0.066, -0.022), front(s * 0.066, -0.05)); put(T('sfj', right), 'torso', 0.075, front(s * 0.062, -0.052), front(s * 0.066, -0.035)); A[T('sfj', right)]!.push({ part: P('thigh'), p: v(-s * 0.012, -0.075, 0.085), r: 0.075 }, { part: P('thigh'), p: v(s * 0.055, -0.08, 0.06), r: 0.075 }, { part: P('thigh'), p: v(s * 0.08, -0.08, 0.0), r: 0.075 });
    at('popliteal', 'shin', 0.075, v(-s * 0.045, -0.024, -0.012), v(0, -0.004, -0.053), v(0, -0.02, -0.056)); at('postTibial', 'shin', 0.05, v(-s * 0.037, -SHIN + 0.01, -0.006), v(-s * 0.03, -SHIN + 0.012, -0.024));
    at('dorsalis', 'foot', 0.05, v(-s * 0.006, -0.018, 0.052));
    A[T('gsv', right)] = [{ part: P('shin'), p: v(-s * 0.044, -0.12, 0.004), r: 0.075 }, { part: P('thigh'), p: v(-s * 0.052, -0.25, 0.03), r: 0.085 }, { part: P('shin'), p: v(-s * 0.036, -0.27, 0.014), r: 0.06 }];
    at('ssv', 'shin', 0.075, v(0, -0.135, -0.064), v(0, -0.21, -0.052));
    // face
    const h = (x: number, y: number, z: number) => v(s * x, y, z), H = 'head' as Part;
    put(T('eye', right), H, 0.05, h(0.047, 0.012, 0.12)); put(T('forehead', right), H, 0.06, h(0.045, 0.085, 0.1)); put(T('cheek', right), H, 0.05, h(0.074, -0.03, 0.092)); put(T('jaw', right), H, 0.055, h(0.066, -0.094, 0.062));
    put(T('ear', right), H, 0.05, cat ? h(0.085, 0.15, 0.0) : h(0.128, -0.005, 0.004), ...(cat ? [h(0.08, 0.13, 0.01)] : [h(0.12, -0.008, 0.02)]));
    // neck and back
    put(T('thyroid', right), 'torso', 0.045, around(0.588, 36, s), around(0.6, 118, s)); put(T('nodes', right), 'torso', 0.055, around(0.632, 62, s), around(0.625, 78, s), around(0.625, 100, s));
    put(T('si', right), 'torso', 0.055, back(s * 0.062, 0.03)); put(T('para', right), 'torso', 0.065, back(s * 0.062, 0.215), back(s * 0.062, 0.3));
    // in the air in front of him
    put(`fieldU${right ? 'R' : 'L'}`, 'chest', 0.09, v(s * 0.17, 0.915, 0.33)); put(`fieldL${right ? 'R' : 'L'}`, 'chest', 0.09, v(s * 0.17, 0.655, 0.33));
    // manikin
    const b = right ? 'breastR' : 'breastL', cx = 0.083, cy = 0.395, d = 0.037; const br = (k: string, x: number, y: number) => put(`${b}${k}` as Target, 'torso', 0.055, front(s * x, y));
    br('C', cx, cy); br('UO', cx + d, cy + d); br('UI', cx - d, cy + d); br('LO', cx + d, cy - d); br('LI', cx - d, cy - d);
    if (o.breast) put(T('axilla', right), 'torso', 0.055, around(0.45, 58, s), around(0.45, 46, s));
    put(T('groin', right), 'torso', 0.045, front(s * 0.056, -0.036));
  }
  put('thyroidMid', 'torso', 0.036, front(0, 0.598), back(0, 0.612)); put('sternum', 'torso', 0.045, front(0, 0.497));
  put('spineC', 'torso', 0.06, back(0, 0.598), around(0.598, 120, 1), around(0.598, 120, -1)); put('spineT', 'torso', 0.075, back(0, 0.4), back(0, 0.44)); put('spineL', 'torso', 0.055, back(0, 0.15), back(0, 0.17));
  put('dimples', 'torso', 0.06, back(0, 0.072)); put('tenAbove', 'torso', 0.07, back(0, 0.172)); put('occiput', 'head', 0.1, v(0, 0.02, -0.128), v(0.05, 0.02, -0.112), v(-0.05, 0.02, -0.112), v(0.09, 0.02, -0.085), v(-0.09, 0.02, -0.085));
  const legs: Anchor[] = [], feet: Anchor[] = [];
  for (const r of [true, false]) { const s = r ? -1 : 1; legs.push({ part: r ? 'thighR' : 'thighL', p: v(0, -0.27, 0.062), r: 1 }, { part: r ? 'thighR' : 'thighL', p: v(0, -0.27, -0.055), r: 1 }, { part: r ? 'thighR' : 'thighL', p: v(s * 0.06, -0.27, 0), r: 1 }); feet.push({ part: r ? 'footR' : 'footL', p: v(0, -0.026, 0.066), r: 1 }, { part: r ? 'footR' : 'footL', p: v(0, -0.074, 0.05), r: 1 }, { part: r ? 'footR' : 'footL', p: v(s * 0.036, -0.05, 0.03), r: 1 }); }
  A.legs = legs; A.feet = feet; A.clock = []; A.pillowHands = [{ part: 'lap', p: v(0, 0.045, 0.02), r: 1 }, { part: 'lap', p: v(0, 0, 0.11), r: 1 }, { part: 'lap', p: v(0, 0.02, 0.105), r: 1 }];
  // The right armpit, looked into from in front with the arm raised: five spots on a small dial.
  const C = v(-0.196, 0.43, 0.052), axis = { axApex: v(0, 0, 0), axAnt: v(0.62, -0.05, 0.55), axPost: v(-0.72, 0.0, -0.5), axLat: v(-0.18, 1, 0.1), axMed: v(0.12, -1, -0.05) };
  for (const [k, d] of Object.entries(axis)) put(k as Target, 'chest', 0.05, C.clone().addScaledVector(d, 0.05));
  put('pubicTubercle', 'torso', 0.036, front(-0.021, -0.052), front(0.021, -0.052)); put('asis', 'torso', 0.045, front(-0.118, 0.05), front(0.118, 0.05)); put('deepRing', 'torso', 0.04, front(-0.07, 0.018), front(0.07, 0.018)); put('scrotum', 'torso', 0.05, front(0, -0.1));
  A.lump = []; A.lumpEdge = [];
}

/** Lists of candidates for a press on each part. The first match by distance wins; `else` is what the area as a whole is called. */
export function choices(part: Part, p: Vector3, tool: Press, e: Env): { list: Target[]; else: Target | null } | null {
  const r = part.endsWith('R'), s = r ? -1 : 1, S = (...n: string[]) => n.map((x) => T(x, r)), both = (...n: string[]) => n.flatMap((x) => [T(x, true), T(x, false)]);
  const sharp = tool === 'cotton' || tool === 'pin' || tool === 'fork', far = ['chest', 'abdomen', 'kneel', 'back'].includes(e.view) && !upright(e.pose), up = upright(e.pose), legsBare = e.exposure === 'legs', covered = !e.exposed;
  const neuro = e.act === 'relax' || e.act === 'resist' || e.act === 'eyesShut' || e.act === 'clench', moving = !!e.act && STANDING_STILL.has(e.act);
  switch (part) {
    case 'upperR': case 'upperL':
      if (covered && tool === 'hand' && e.exposure !== 'none') return { list: [], else: 'gown' };
      if (far && !e.manikin) return { list: [], else: null };
      if (tool === 'hand') return { list: S('shoulder', 'elbow', 'upperArm'), else: S('upperArm')[0] };
      if (tool === 'hammer') return { list: S('biceps', 'triceps'), else: S('upperArm')[0] };
      if (sharp) return { list: S('c5'), else: S('upperArm')[0] };
      if (tool === 'look') return { list: e.act === 'elbows' ? S('elbow', 'upperArm') : S('shoulder', 'upperArm'), else: S('upperArm')[0] };
      return { list: tool === 'cuff' ? S('biceps') : [], else: S('upperArm')[0] };
    case 'foreR': case 'foreL': {
      const d = Math.abs(p.y + FORE), wrist = e.view === 'arms' ? 0.066 : 0.1;
      if (tool === 'hand' && covered && e.exposure === 'sleeves' && d > wrist) return { list: [], else: 'gown' };
      if (tool === 'hammer') return { list: S('biceps', 'triceps', 'supinator', 'wrist'), else: S('foreArm')[0] };
      if (tool === 'cuff') return { list: S('biceps'), else: S('foreArm')[0] };
      if (sharp) return { list: S('t1'), else: S('foreArm')[0] };
      if (tool === 'look') return d < 0.12 && e.view !== 'arms' ? { list: [], else: 'hands' } : far ? { list: [], else: null } : { list: e.act === 'elbows' ? S('elbow') : [], else: S('foreArm')[0] };
      if (d < wrist) return { list: [], else: S('wrist')[0] };
      return far ? { list: [], else: null } : { list: tool === 'hand' ? S('elbow', 'foreArm') : [], else: S('foreArm')[0] };
    }
    case 'handR': case 'handL': {
      const palmar = p.z > 0.004, thumb = p.x * s > 0.036 && p.y < -0.055;
      if (tool === 'look') return { list: [], else: e.joints && palmar && !e.act && e.view === 'hands' ? S('palm')[0] : 'hands' };
      if (sharp) return thumb || (p.x * s > 0.03 && p.y > -0.075) ? { list: [], else: S(tool === 'fork' ? 'thumb' : 'c6')[0] } : { list: S('c7', 'c8'), else: S('palm')[0] };
      if (tool !== 'hand') return { list: [], else: p.y > -0.06 ? S('wrist')[0] : 'hands' };
      if (e.joints) return { list: [], else: S(p.y > -0.05 ? 'wrist' : thumb ? 'thumb' : p.y > -0.102 ? 'mcp' : p.y > -0.138 ? 'pip' : 'dip')[0] };
      if (p.y > -0.045 && !thumb) return { list: [], else: S('wrist')[0] };
      return { list: [], else: thumb ? S('thumb')[0] : p.y < -0.1 || (neuro && p.y < -0.075) ? S('fingers')[0] : S('palm')[0] };
    }
    case 'thighR': case 'thighL': case 'shinR': case 'shinL': case 'footR': case 'footL': {
      const thigh = part.startsWith('thigh'), foot = part.startsWith('foot'), whole: Target = thigh ? 'legs' : foot ? 'feet' : S('shin')[0];
      if (legsBare && covered && tool === 'hand' && !foot) return { list: [], else: 'gown' };
      if (e.manikin && thigh && p.y > -0.16) return e.exposure === 'legs' ? groin(tool) : { list: [], else: null };
      if (tool === 'look') {
        if (moving) return { list: [], else: foot || (!thigh && p.y < -0.26) ? 'feet' : 'legs' };
        if (foot) return e.view === 'feet' && !e.act ? { list: S('bigToe', 'toes', 'heel', 'sole', 'ankle'), else: 'feet' } : { list: [], else: 'feet' };
        if (e.view === 'feet' && p.y < -0.29 && !thigh) return { list: [], else: S('ankle')[0] };
        return { list: e.pose === 'standing' ? S('gsv', 'ssv') : [], else: whole };
      }
      if (sharp) {
        if (e.wounds && tool === 'cotton' && !thigh) return { list: foot ? S('sole', 'heel', 'toes', 'bigToe', 'ankle') : S('ankle'), else: foot ? S('ankle')[0] : whole };
        const plant = e.view === 'feet' && tool === 'cotton' && !up;
        return foot ? { list: plant ? S('sole', 'heel', 'toes', 'bigToe', 'ankle') : S('bigToe', 'l5', 's1'), else: 'feet' } : thigh ? { list: S('l2', 'l3'), else: 'legs' } : { list: e.view === 'feet' && tool === 'cotton' ? S('ankle') : S('l3', 'l4'), else: whole };
      }
      if (tool === 'hammer') return { list: S('patella', 'achilles', ...(foot ? ['sole', 'heel'] : [])), else: whole };
      if (tool === 'percuss' || tool === 'tourniquet') return thigh && p.y > -0.15 ? { list: [], else: S('sfj')[0] } : { list: tool === 'percuss' ? S('popliteal') : S('knee', 'gsv'), else: tool === 'tourniquet' && thigh ? S('gsv')[0] : whole };
      if (tool !== 'hand') return { list: [], else: whole };
      const pulses = e.pulses && !neuro;
      if (thigh) return p.y > -0.12 ? { list: hipList(e, neuro, r), else: S('hip')[0] } : { list: e.pose === 'standing' ? S('gsv', 'knee') : pulses ? S('knee', 'popliteal') : S('knee'), else: e.pose === 'standing' ? S('gsv')[0] : 'legs' };
      if (foot) return { list: e.view === 'feet' ? S('bigToe', 'toes', 'sole', 'heel', 'ankle') : pulses ? S('dorsalis', 'postTibial', 'ankle', 'bigToe', 'toes') : S('ankle', 'bigToe', 'sole', 'heel'), else: S('ankle')[0] };
      if (e.pose === 'standing') return { list: S('gsv', 'ssv', 'knee', 'popliteal'), else: whole };
      if (legsBare || ((e.view === 'legs' || e.view === 'feet') && e.pose === 'supine')) return { list: pulses ? S('popliteal', 'postTibial', 'ankle', 'knee', 'shin') : S('knee', 'ankle', 'shin'), else: whole };
      return { list: [], else: whole };
    }
    case 'torso': {
      const back = p.z < -0.045 || (p.z < 0.03 && p.y > 0.53 && e.view === 'behind');
      if (p.y > 0.545 && (!back || p.y > (e.pose === 'sitEdge' ? 0.53 : 0.57))) { // neck
        if (tool === 'look') return { list: [], else: 'neck' };
        if (e.view === 'behind' || (back && up)) return e.pose === 'standing' || tool !== 'hand' ? { list: [], else: 'spineC' } : { list: [], else: Math.abs(p.x) < 0.02 ? 'thyroidMid' : p.x < 0 ? 'thyroidR' : 'thyroidL' };
        if (e.pose === 'sitEdge' || e.goitre) return { list: ['trachea', 'thyroidMid', ...both('thyroid', 'nodes')], else: 'neck' };
        return null; // as before
      }
      if (covered && tool === 'hand' && e.exposure !== 'none') return { list: [], else: 'gown' };
      if (e.manikin && !back) {
        if (e.exposure === 'legs') return p.y < 0.1 ? groin(tool) : null;
        if (p.y > 0.29) return tool === 'look' ? { list: [], else: 'chest' } : tool === 'hand' ? { list: [...['C', 'UO', 'UI', 'LO', 'LI'].flatMap((k) => [`breastR${k}`, `breastL${k}`] as Target[]), 'axillaR', 'axillaL'], else: 'chest' } : null;
      }
      if (back && up) {
        if (tool === 'hand') return { list: ['spineC', 'spineT', 'spineL', ...both('si', 'para')], else: 'back' };
        if (tool === 'tape') return { list: ['dimples', 'tenAbove'], else: 'back' };
        if (tool === 'look') return { list: [], else: 'back' };
        return null;
      }
      if (!back && !far && Math.abs(p.x) > 0.125 && p.y > 0.44 && (tool === 'hand' || tool === 'look') && up) return { list: [], else: T('shoulder', p.x < 0) };
      if (!back && p.y < (legsBare ? 0.045 : 0)) {
        if (tool === 'look') return legsBare ? { list: [], else: 'legs' } : null;
        if (tool === 'hand' && (legsBare || e.view === 'legs')) return { list: hipList(e, neuro, p.x < 0), else: T('hip', p.x < 0) };
        if (tool === 'percuss' || tool === 'tourniquet') return legsBare ? { list: [], else: T('sfj', p.x < 0) } : null;
      }
      if ((tool === 'percuss' || tool === 'cuff') && (e.goitre || up) && p.y > 0.475 && Math.abs(p.x) < 0.05) return { list: [], else: 'sternum' };
      return null;
    }
    case 'head': {
      if (tool === 'look') return e.act === 'wall' && p.z < 0.02 ? { list: [], else: 'occiput' } : { list: ['eyes', 'mouth', ...both('parotid'), ...(e.exposure === 'none' ? both('ear') : [])], else: 'face' };
      if (tool === 'tape') return { list: ['occiput'], else: 'face' };
      if (tool === 'torch') return { list: both('eye'), else: 'face' };
      if (sharp) return { list: tool === 'fork' ? both('ear', 'forehead') : both('forehead', 'cheek', 'jaw', 'ear'), else: 'face' };
      if (tool === 'hand' && e.exposure === 'none') return e.act === 'followFinger' ? { list: ['eyes'], else: 'face' } : { list: both('forehead', 'cheek', 'jaw', 'ear'), else: 'face' };
      return null;
    }
    case 'lap': return { list: [], else: 'pillowHands' };
    default: return { list: [], else: null };
  }
}
const groin = (tool: Press): { list: Target[]; else: Target | null } => tool === 'hand' || tool === 'percuss' ? { list: ['pubicTubercle', 'asis', 'deepRing', 'groinR', 'groinL', 'scrotum'], else: null } : { list: ['groinR', 'groinL', 'scrotum'], else: 'legs' };
const hipList = (e: Env, neuro: boolean, r: boolean): Target[] => e.exposure !== 'legs' || neuro || (!e.pulses && e.pose !== 'standing' && e.act !== 'cough') ? [T('hip', r)] : [T('hip', r), T(e.pose === 'standing' || e.act === 'cough' ? 'sfj' : 'femoral', r)];

/** Joints, tendons and lumps can be worked back and forth; on the chest, belly and back a rub stays a drag. */
const RUB = /^(wrist|foreArm|elbow|shoulder|fingers|thumb|mcp|pip|dip|palm|hip|knee|ankle|bigToe|toes|heel|sole|field|lump|shin|upperArm|jaw|cheek)/;
export const canWiggle = (t: Target) => RUB.test(t);

/** Which two places a drag can join. */
export function linked(a: Target, b: Target): boolean {
  if (a === b) return false;
  const F = (t: Target) => LINK[t]; const fa = F(a), fb = F(b); if (!fa || !fb) return family(a) === family(b);
  if (fa !== fb) return false;
  return fa === 'leg' ? /[RL]$/.test(a) && /[RL]$/.test(b) && a.slice(-1) !== b.slice(-1) : fa === 'arm' ? a.slice(0, -1) === b.slice(0, -1) : fa !== 'never';
}
const LINK: Partial<Record<Target, string>> = {};
const tag = (k: string, names: string[], sided = true) => { for (const n of names) if (sided) { LINK[T(n, true)] = k; LINK[T(n, false)] = k; } else LINK[n as Target] = k; };
tag('arm', ['wrist', 'foreArm', 'elbow', 'shoulder', 'upperArm', 'fingers', 'thumb', 'mcp', 'pip', 'dip', 'palm', 'biceps', 'triceps', 'supinator', 'c5', 'c6', 'c7', 'c8', 't1']); tag('hands', ['hands'], false);
tag('leg', ['hip', 'knee', 'patella', 'achilles', 'ankle', 'sole', 'bigToe', 'toes', 'heel', 'l2', 'l3', 'l4', 'l5', 's1', 'femoral', 'popliteal', 'postTibial', 'dorsalis', 'gsv', 'ssv', 'sfj', 'shin']); tag('never', ['legs', 'feet', 'clock', 'pillowHands', 'deepRing', 'asis', 'pubicTubercle', 'scrotum'], false); tag('never', ['groin']);
tag('lump', ['lump', 'lumpEdge'], false);
const HEAD = /^(face|eyes?|mouth|parotid|neck|trachea|carotid|forehead|cheek|jaw|ear|field|thyroid|nodes|occiput)/;
export const family = (t: Target) => (LINK[t] ?? (t === 'gown' || t === 'handrub' ? t : HEAD.test(t) ? 'head' : 'trunk'));
