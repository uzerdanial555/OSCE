/** Preset cameras. Each view is a direction plus the points it must show; the distance is solved so they fit the
 *  part of the screen the HUD leaves free (below the top 12%, above the bottom 25%). */
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { Pose, Target, View } from '../types';
import type { Patient } from './patient';

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

export function bestView(target: Target, pose: Pose): View {
  if (target === 'handrub' || target === 'gown') return 'side';
  if (['face', 'eyes', 'mouth', 'parotidR', 'parotidL', 'neck', 'trachea', 'carotidR', 'carotidL'].includes(target)) return 'head';
  if (target === 'hands' || target === 'wristR' || target === 'wristL') return 'hands';
  if (target === 'shinR' || target === 'shinL') return 'legs';
  if (target === 'back' || target === 'sacrum' || target.startsWith('post')) return 'back';
  if (['abdomen', 'rhc', 'epigastric', 'lhc', 'lumbarR', 'umbilical', 'lumbarL', 'rif', 'suprapubic', 'lif', 'flankR', 'flankL', 'renalR', 'renalL'].includes(target)) return 'abdomen';
  void pose;
  return 'chest';
}

export function framing(view: View, pose: Pose, p: Patient, tall: boolean, exposed: boolean): { dir: Vector3; pts: Vector3[] } {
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
    case 'head': return { dir: N.clone().addScaledVector(U, -0.42).add(v(-0.08, lateral ? 0.4 : 0.06, 0)), pts: [T(-0.15, 0.74, 0.06), T(0.15, 0.74, 0.06), T(0, 0.93, 0.04), T(0, 0.52, 0.06)] };
    case 'hands': {
      const pts: Vector3[] = [];
      for (const a of p.handGoals()) pts.push(a.clone().add(v(-0.055, 0, 0)), a.clone().add(v(0.055, 0, 0)), a);
      return { dir: lateral ? N.clone().add(v(0, 0.7, 0.25)) : v(-0.16, 0.85, 0.8), pts };
    }
    case 'chest': return { dir: N.clone().addScaledVector(U, lateral ? -0.12 : -0.22).add(v(lateral ? 0 : -0.05, lateral ? 0.42 : p.goalSit ? 0.12 : 0, 0)), pts: [T(-0.19, 0.38, 0.03), T(0.19, 0.38, 0.03), T(0, 0.55, 0.05), T(0, 0.27, 0.08), ...(lateral ? face() : [])] };
    case 'abdomen': return { dir: N.clone().addScaledVector(U, -0.2).add(v(0, lateral ? 0.62 : p.goalSit ? 0.5 : 0, 0)), pts: [T(-0.18, 0.14, 0.03), T(0.18, 0.14, 0.03), T(0, lateral ? 0.48 : 0.29, 0.08), T(0, 0.02, 0.08)] };
    case 'back': return lateral
      ? { dir: N.clone().negate().add(v(0, 0.85, 0.12)), pts: [T(-0.17, 0.4, -0.06), T(0.17, 0.4, -0.06), T(0, 0.55, -0.06), T(0, 0.03, -0.09), ...face()] }
      : p.goalSit
        ? { dir: v(-0.1, 0.42, -1), pts: [T(-0.19, 0.4, -0.05), T(0.19, 0.4, -0.05), T(0, 0.57, -0.05), T(0, 0.03, -0.09)] }
        : { dir: v(-1, 0.6, -0.55), pts: [...face(), T(-0.18, 0.3, -0.05), T(0.18, 0.3, 0.05), T(0, 0, 0.1)] };
    case 'legs': return { dir: v(-0.3, 0.85, 0.62), pts: p.legFrame() };
  }
}

const Yv = v(0, 1, 0);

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
