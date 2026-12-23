/** Preset cameras. Each view is a direction plus the points it must show; the distance is solved so they fit the
 *  part of the screen the HUD leaves free (below the top 12%, above the bottom 25%). */
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { Act, Pose, Station, Target, View } from '../types';
import type { Patient } from './patient';

const v = (x: number, y: number, z: number) => new Vector3(x, y, z), Yv = v(0, 1, 0);

/** What the scene is set up for; bestView needs it because a lump or the manikin changes where to look. */
export const setup: { manikin: boolean; exposure: Station['exposure']; lump: Target | null } = { manikin: false, exposure: 'gown', lump: null };
const HEAD = /^(face|eyes?|mouth|parotid|neck|trachea|carotid|forehead|cheek|jaw|ear|field|thyroid|nodes)(U|L)?(R|L|Mid)?$/;
const FEET = /^(feet|sole|heel|toes|bigToe)/, LEGS = /^(legs|hip|knee|patella|achilles|ankle|l[2-5]|s1|femoral|popliteal|postTibial|dorsalis|gsv|ssv|sfj|shin)[RL]?$/;
/** The view that shows a live lump up close. */
const lumpView = (t: Target): View => (t.startsWith('post') ? 'behind' : t.startsWith('wrist') ? 'hands' : t.startsWith('upperArm') ? 'arms' : 'head');

export function bestView(target: Target, pose: Pose): View {
  const up = pose === 'sitEdge' || pose === 'standing';
  if (target === 'lump' || target === 'lumpEdge') return setup.lump ? lumpView(setup.lump) : 'front';
  if (target === 'handrub' || target === 'gown' || target === 'clock' || target === 'occiput') return 'side';
  if (target === 'pillowHands') return 'front';
  if (/^(spine|si[RL]|para[RL]|dimples|tenAbove)/.test(target)) return up ? 'behind' : 'back';
  if (/^breast/.test(target)) return 'chest';
  if (/^ax(Ant|Post|Med|Lat|Apex)$/.test(target)) return 'arms';
  if (/^(groin|pubicTubercle|asis|deepRing|scrotum)/.test(target)) return 'abdomen';
  if (HEAD.test(target)) return 'head';
  if (/^(hands|wrist|fingers|thumb|palm|mcp|pip|dip|c6|c7|c8)/.test(target)) return 'hands';
  if (/^(shoulder|upperArm|biceps|triceps|supinator|elbow|foreArm|c5|t1)/.test(target)) return setup.manikin ? 'front' : 'arms';
  if (FEET.test(target)) return 'feet';
  if (up && /^(popliteal|ssv|achilles)/.test(target)) return 'behind';
  if (LEGS.test(target)) return 'legs';
  if (target === 'back' || target === 'sacrum' || target.startsWith('post')) return 'back';
  if (['abdomen', 'rhc', 'epigastric', 'lhc', 'lumbarR', 'umbilical', 'lumbarL', 'rif', 'suprapubic', 'lif', 'flankR', 'flankL', 'renalR', 'renalL'].includes(target)) return 'abdomen';
  return 'chest';
}

type Shot = { dir: Vector3; pts: Vector3[] };
const WHOLE = new Set<Act>(['romberg', 'walk', 'tandem', 'tiptoe', 'bendForward', 'bendSide', 'wall']);
const BUSY = new Set<Act>(['fingerNose', 'flipHands', 'elbows', 'swallow', 'twist', 'armsUp', 'fixate', 'grip', 'handsOnHips', 'reduce']);

/** Sitting on the edge of the bed, or standing beside it. n, u, l: towards his front, up, and his left. */
function framingUp(view: View, pose: Pose, p: Patient, exposed: boolean): Shot {
  const sit = pose === 'sitEdge', N = sit ? v(-1, 0, 0) : v(0, 0, 1), L = sit ? v(0, 0, 1) : v(1, 0, 0), act = p.act, E = p.env;
  const D = (n: number, u: number, l: number) => N.clone().multiplyScalar(n).addScaledVector(Yv, u).addScaledVector(L, l), F = (x: number, y: number, z = 0) => p.still(x, y, z), pair = (x: number, y: number, z = 0) => [F(-x, y, z), F(x, y, z)];
  const head = [F(0, 0.955), ...pair(0.13, 0.8, 0.04)], body = [...head, ...pair(0.24, 0.3), ...(sit ? pair(0.14, -0.42, 0.42) : pair(0.16, -0.83, 0.06))], legs = E.exposure === 'legs', whole = !!act && WHOLE.has(act), fields = act === 'followFinger' || act === 'fixate' || act === 'fingerNose';
  const raised = act === 'armsUp' ? [F(0, 1.14)] : [];
  switch (view) {
    case 'side': return sit
      ? { dir: D(0.35, 0.24, 1), pts: [...head, F(0, -0.38, 0.4), v(-0.98, 1.14, 0.55), v(-0.98, 0.9, 0.55), ...(exposed && E.exposure !== 'sleeves' ? [v(-0.02, 0.66, 0.5)] : [])] }
      : { dir: D(0.13, 0.17, -1), pts: [...head, F(0, -0.8), ...(act === 'walk' || act === 'tandem' ? [F(0, 0, 0.35), F(0, 0, -0.35)] : [v(-0.62, 1.14, 0.72), v(1.7, 2.32, -0.5), v(1.7, 2.1, -0.68)])] };
    case 'foot': return { dir: sit ? D(0.55, 0.42, 1) : D(1, 0.34, 0.5), pts: body };
    case 'footLow': return { dir: sit ? D(0.6, 0.12, 1) : D(1, 0.06, 0.4), pts: body };
    case 'kneel': return { dir: D(1, -0.02, -0.35), pts: [...head, ...pair(0.2, 0, 0.2)] };
    case 'front': return { dir: D(1, sit ? 0.1 : 0.12, -0.03), pts: whole ? body : !sit && legs && !E.manikin ? [...pair(0.18, 0.1), ...pair(0.17, -0.83, 0.08)] : [...head, ...raised, ...(fields ? [...pair(0.21, 0.93, 0.33), ...pair(0.21, 0.6, 0.33)] : []), ...(E.manikin ? pair(0.3, 0.2) : pair(0.25, 0.34)), ...(E.exposure === 'none' ? [F(0, 0.22, 0.15)] : sit ? pair(0.16, 0.06, 0.34) : pair(0.16, -0.12, 0.05))] };
    case 'behind': case 'back':
      if (act === 'bendForward') { const T = (x: number, y: number) => p.restToWorld(v(x, y, -0.1)); return { dir: D(-1, 1.0, 0.03), pts: [T(-0.17, 0.0), T(0.17, 0.0), T(-0.17, 0.34), T(0.17, 0.34), T(0, -0.08)] }; }
      if (sit && p.tool === 'hand' && E.exposure === 'gown' && !act) return { dir: D(-1, 0.34, 0.04), pts: [...pair(0.14, 0.52, -0.04), ...pair(0.1, 0.78, -0.08)] }; // hands round the neck
      return { dir: D(-1, sit ? 0.3 : 0.12, 0.04), pts: whole && act !== 'bendSide' ? body : !sit && legs ? [...pair(0.17, 0.06), ...pair(0.17, -0.83, -0.05)] : [...pair(0.2, 0.42, -0.06), ...pair(0.13, 0.74, -0.06), ...pair(0.16, -0.03, -0.09), ...(act === 'bendSide' || act === 'twist' ? [...pair(0.32, 0.7), F(0, 0.95)] : [])] };
    case 'head': return { dir: D(1, 0.03, -0.05), pts: [...pair(0.15, 0.74, 0.06), F(0, 0.95, 0.04), F(0, 0.52, 0.06), ...raised, ...(fields ? [...pair(0.205, 0.94, 0.33), ...pair(0.205, 0.63, 0.33)] : [])] };
    case 'hands': {
      if (act && BUSY.has(act)) return { dir: D(1, 0.35, -0.08), pts: act === 'fingerNose' ? [...pair(0.36, 1.0, 0.1), ...pair(0.3, 0.08, 0.35)] : [...pair(0.24, 0.52, 0.2), ...pair(0.24, 0.14, 0.25), ...(act === 'swallow' || act === 'armsUp' ? [F(0, 0.95), ...raised] : [])] };
      const pts: Vector3[] = []; for (const q of p.handGoals()) pts.push(q.clone().addScaledVector(L, -0.055), q.clone().addScaledVector(L, 0.055)); return { dir: act === 'prayer' || act === 'reversePrayer' || act === 'wristsUp' || act === 'fist' ? D(1, 0.3, 0.12) : D(0.62, 0.9, -0.06), pts };
    }
    case 'chest': return { dir: D(1, 0.08, -0.03), pts: [...pair(0.19, 0.38, 0.03), F(0, 0.55, 0.05), F(0, 0.27, 0.08)] };
    case 'abdomen': return E.manikin && legs ? { dir: D(1, 0.02, 0), pts: [...pair(0.15, 0.06, 0.08), F(0, 0.08, 0.1), F(0, -0.13, 0.08)] } : { dir: D(1, 0.12, 0), pts: [...pair(0.18, 0.14, 0.03), F(0, 0.29, 0.08), F(0, 0.0, 0.08)] };
    case 'arms': return armpit(p) ?? { dir: D(1, 0.26, 0), pts: act && BUSY.has(act) ? [...pair(0.36, 0.62, 0.1), ...pair(0.36, 0.05, 0.15), ...raised] : p.armFrame() };
    case 'legs': return { dir: D(1, sit ? 0.22 : 0.08, 0), pts: sit ? [...pair(0.17, 0.08, 0.38), ...pair(0.17, -0.42, 0.44)] : [...pair(0.17, 0.06, 0), ...pair(0.17, -0.83, 0.1)] };
    case 'feet': return { dir: D(1, 0.72, 0), pts: p.footFrame() };
  }
}
/** The manikin's right armpit, close. */
function armpit(p: Patient): Shot | null {
  if (!p.env.manikin) return null; const q = p.chest.matrixWorld, c = p.partToWorld(p.anchors.axApex[0]), n = v(-0.6, -0.1, 0.85).transformDirection(q);
  return { dir: n, pts: [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => c.clone().addScaledVector(v(0.7, 0, 0.7).transformDirection(q), a * 0.16).addScaledVector(v(0, 1, 0).transformDirection(q), b * 0.17)) };
}
/** Close on the lump, still showing enough around it to say where it is. */
function onLump(p: Patient, view: View): Shot | null {
  const L = p.lump; if (!L?.live || !setup.lump || (view !== lumpView(setup.lump) && !(view === 'back' && lumpView(setup.lump) === 'behind'))) return null;
  const c = p.partToWorld(p.anchors.lump[0]), m = L.parent.matrixWorld, n = L.n.clone().transformDirection(m), r = Math.abs(n.y) > 0.9 ? v(1, 0, 0) : v(0, 0, 0).crossVectors(Yv, n).normalize(), u = v(0, 0, 0).crossVectors(n, r), k = 0.055 + L.r * 1.7;
  return { dir: n.clone().addScaledVector(Yv, 0.12), pts: [c.clone().addScaledVector(r, k), c.clone().addScaledVector(r, -k), c.clone().addScaledVector(u, k), c.clone().addScaledVector(u, -k)] };
}

export function framing(view: View, pose: Pose, p: Patient, tall: boolean, exposed: boolean): Shot {
  const close = onLump(p, view); if (close) return close;
  if (pose === 'sitEdge' || pose === 'standing') return framingUp(view, pose, p, exposed);
  const rad = MathUtils.degToRad(p.goalSit ? 82 : p.goalBack), phi = pose === 'leftLateral' ? 1.16 : pose === 'rightLateral' ? -1.16 : 0;
  // Front normal and head direction of the trunk in the pose he is heading for.
  const N = v(Math.sin(phi), Math.cos(phi) * Math.cos(rad), Math.cos(phi) * Math.sin(rad)), U = v(0, Math.sin(rad), -Math.cos(rad));
  const T = (x: number, y: number, z: number) => p.restToWorld(v(x, y, z));
  const lateral = phi !== 0, bed = (x: number, z: number, y = 0.66) => v(x, y, z);
  const face = () => { const h = p.headWorld; return [h.clone().add(v(0.12, 0.14, 0)), h.clone().add(v(-0.12, -0.12, 0)), h.clone().add(v(0, 0.1, -0.1))]; };
  const big = p.look.distended; // see over a swollen belly, not into it
  const shape = Math.max(p.look.curves, p.look.muscle);
  switch (view) {
    case 'side': return { dir: tall ? v(-0.5, 0.58, 0.95) : v(-1, 0.42, 0.4), pts: [...face(), bed(-0.1, 0.86), bed(tall ? 0.18 : 0.38, 0.7), v(-0.74, 1.14, 0.98), v(-0.74, 0.9, 0.98), ...(exposed ? [bed(0.36, 0.95)] : []), v(tall ? 0.8 : 0.35, 1.44, -1.55)] };
    case 'foot': return { dir: v(-0.14, pose === 'supine' ? 0.5 + p.look.distended * 0.35 : 0.5, 1), pts: [...face(), T(-0.2, 0.45, 0), T(0.2, 0.45, 0), bed(-0.3, 0.5), bed(0.3, 0.5), v(-0.74, 1.12, 0.98), v(-0.6, 1.44, -1.9)] };
    case 'footLow': return { dir: v(-0.06, pose === 'supine' ? 0.42 + big * 0.4 : 0.3, 1), pts: [...face(), T(-0.26, 0.45, 0), T(0.26, 0.45, 0), T(-0.2, 0, 0.1), T(0.2, 0, 0.1)] };
    case 'kneel': return { dir: tall ? v(-0.7, 0.78 + big * 0.5 + shape * 0.3, 0.55).lerp(N, pose === 'leftLateral' ? 0.9 : 0) : v(-1, 0.92 + big * 0.75 + shape * 0.6, 0.45).lerp(N, pose === 'leftLateral' ? 0.9 : 0), pts: [...face(), T(-0.16, 0.05, 0.05), T(0.14, 0.03, 0.08), T(0.16, 0.3, 0.05)] };
    case 'head': if (p.act === 'followFinger' || p.act === 'fixate' || p.act === 'fingerNose') return { dir: N.clone().addScaledVector(U, -0.12), pts: [T(-0.205, 0.94, 0.33), T(0.205, 0.94, 0.33), T(-0.205, 0.63, 0.33), T(0.205, 0.63, 0.33), T(0, 0.52, 0.06)] };
      return { dir: N.clone().addScaledVector(U, -0.42).add(v(-0.08, lateral ? 0.4 : 0.06, 0)), pts: [T(-0.15, 0.74, 0.06), T(0.15, 0.74, 0.06), T(0, 0.93, 0.04), T(0, 0.52, 0.06)] };
    case 'hands': {
      const pts: Vector3[] = [], act = p.act; if (act && BUSY.has(act)) return { dir: N.clone().addScaledVector(U, -0.3), pts: act === 'fingerNose' ? [T(-0.36, 1, 0.1), T(0.36, 1, 0.1), T(-0.34, -0.02, 0.1), T(0.34, -0.02, 0.1)] : [T(-0.25, 0.52, 0.15), T(0.25, 0.52, 0.2), T(-0.25, 0.14, 0.2), T(0.25, 0.14, 0.2)] };
      for (const a of p.handGoals()) pts.push(a.clone().add(v(-0.055, 0, 0)), a.clone().add(v(0.055, 0, 0)), a);
      return { dir: lateral ? N.clone().add(v(0, 0.7, 0.25)) : v(-0.16, 0.85, 0.8), pts };
    }
    case 'chest': return { dir: N.clone().addScaledVector(U, lateral ? -0.12 : -0.22).add(v(lateral ? 0 : -0.05, lateral ? 0.42 : p.goalSit ? 0.12 : 0, 0)), pts: [T(-0.19, 0.38, 0.03), T(0.19, 0.38, 0.03), T(0, 0.55, 0.05), T(0, 0.27, 0.08), ...(lateral ? face() : [])] };
    case 'abdomen': if (p.env.manikin && p.env.exposure === 'legs') return { dir: N.clone().addScaledVector(U, -0.1), pts: [T(-0.15, 0.06, 0.08), T(0.15, 0.06, 0.08), T(0, 0.08, 0.1), T(0, -0.13, 0.08)] };
      return { dir: N.clone().addScaledVector(U, -0.2).add(v(0, lateral ? 0.62 : p.goalSit ? 0.5 : 0, 0)), pts: [T(-0.18, 0.14, 0.03), T(0.18, 0.14, 0.03), T(0, lateral ? 0.48 : 0.29, 0.08), T(0, 0.02, 0.08)] };
    case 'back': return lateral
      ? { dir: N.clone().negate().add(v(0, 0.85, 0.12)), pts: [T(-0.17, 0.4, -0.06), T(0.17, 0.4, -0.06), T(0, 0.55, -0.06), T(0, 0.03, -0.09), ...face()] }
      : p.goalSit
        ? { dir: v(-0.1, 0.42, -1), pts: [T(-0.19, 0.4, -0.05), T(0.19, 0.4, -0.05), T(0, 0.57, -0.05), T(0, 0.03, -0.09)] }
        : { dir: v(-1, 0.6, -0.55), pts: [...face(), T(-0.18, 0.3, -0.05), T(0.18, 0.3, 0.05), T(0, 0, 0.1)] };
    case 'front': return { dir: N.clone().addScaledVector(U, -0.35), pts: [T(-0.13, 0.95, 0), T(0.13, 0.95, 0), T(-0.36, 0.5, 0), T(0.36, 0.5, 0), T(-0.2, 0.12, 0.08), T(0.2, 0.12, 0.08), ...(p.act === 'fingerNose' || p.act === 'followFinger' || p.act === 'fixate' ? [T(-0.21, 0.93, 0.33), T(0.21, 0.93, 0.33)] : [])] };
    case 'behind': return framing('back', pose, p, tall, exposed);
    case 'arms': return armpit(p) ?? { dir: N.clone().addScaledVector(U, -0.2), pts: p.armFrame() };
    case 'feet': { const top = p.tool === 'pin' || p.tool === 'fork', up = p.act === 'legsUp'; return { dir: up ? v(-0.7, 0.75, 0.9) : top ? v(-0.12, 1, 0.16) : v(-0.1, 0.44, 1), pts: p.footFrame() }; }
    case 'legs': return p.act === 'legsUp' ? { dir: v(-0.4, 0.95, -0.72), pts: [...p.hipFrame(), ...p.footFrame(), T(-0.1, 0.1, 0.1)] } : p.env.exposure === 'legs' || p.tool !== 'look' || p.act === 'heelShin' ? { dir: v(p.tool === 'look' || p.tool === 'hammer' ? -0.16 : -0.02, 1, 0.24), pts: [...p.hipFrame(p.tool === 'pin' || p.tool === 'fork' || p.tool === 'cotton'), ...p.footFrame(), ...(p.figure4 ? p.legFrame() : [])] } : { dir: v(-0.3, 0.85, 0.62), pts: p.legFrame() };
  }
}


/** Orbiting camera state: moves between presets along an arc, never through the patient. */
export class Rig {
  private az = -1; private el = 0.6; private dist = 3; private focus = v(0, 0.8, 0); private fresh = true;
  readonly goalPos = v(0, 0, 0); readonly goalFocus = v(0, 0, 0);
  private camera: PerspectiveCamera;
  constructor(camera: PerspectiveCamera) { this.camera = camera; }

  aim(f: { dir: Vector3; pts: Vector3[] }, dt: number, cut: boolean) {
    const cam = this.camera, d = f.dir.clone().normalize(), fw = d.clone().negate(), r = v(0, 0, 0).crossVectors(fw, Yv).normalize(), u = v(0, 0, 0).crossVectors(r, fw);
    const tv = Math.tan(MathUtils.degToRad(cam.fov) / 2), th = tv * cam.aspect, tall = cam.aspect < 1;
    const B = -tv * (1 - 2 * 0.275), Tt = tv * (1 - 2 * 0.145), mx = tall ? 0.075 : 0.13, R = th * (1 - 2 * mx), L = -R;
    const solve = (ax: Vector3, lo: number, hi: number) => { let a = Infinity, b = -Infinity; for (const p of f.pts) { const x = p.dot(ax), z = p.dot(fw); a = Math.min(a, x - lo * z); b = Math.max(b, x - hi * z); } return { cf: (a - b) / (hi - lo), a, b }; };
    const h = solve(r, L, R), w = solve(u, B, Tt); let near = Infinity, mid = 0; for (const p of f.pts) { near = Math.min(near, p.dot(fw)); mid += p.dot(fw) / f.pts.length; }
    const cf = Math.min(h.cf, w.cf, near - 0.35);
    const cr = ((h.a + L * cf) + (h.b + R * cf)) / 2, cu = ((w.a + B * cf) + (w.b + Tt * cf)) / 2, dist = mid - cf;
    this.goalPos.set(0, 0, 0).addScaledVector(r, cr).addScaledVector(u, cu).addScaledVector(fw, cf);
    this.goalFocus.copy(this.goalPos).addScaledVector(fw, dist);
    const az = Math.atan2(d.x, d.z), el = Math.asin(d.y), k = cut || this.fresh ? 1 : 1 - Math.exp(-dt * 5.2);
    let da = az - this.az; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.az += da * k; this.el += (el - this.el) * k; this.dist += (dist - this.dist) * k; this.focus.lerp(this.goalFocus, k); this.fresh = false;
    const dir = v(Math.sin(this.az) * Math.cos(this.el), Math.sin(this.el), Math.cos(this.az) * Math.cos(this.el));
    cam.position.copy(this.focus).addScaledVector(dir, this.dist); cam.up.copy(Yv); cam.lookAt(this.focus); cam.updateMatrixWorld(true);
  }
}
