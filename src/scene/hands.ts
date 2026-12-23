/** Finger poses for the one-piece hand: bends the straight mesh into fists, points and spreads, kept as morph targets.
 *  Hand frame: wrist at the origin, fingers down -y, palm +z, thumb at x = side * something (side: 1 left, -1 right). */
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import { clamp, smooth } from './sdf';

const LEN = [0.064, 0.076, 0.072, 0.056], ROOT = -0.09;
/** Angles in radians. Fingers run index to little. splay turns away from the middle finger, drift turns every finger to the little-finger side. */
export interface Fingers { mcp: number[]; pip: number[]; dip: number[]; splay: number; drift: number; thumb: number; out: number }
const all = (a: number) => [a, a, a, a];
export const STRAIGHT: Fingers = { mcp: all(0), pip: all(0), dip: all(0), splay: 0, drift: 0, thumb: 0, out: 0 };
const make = (p: Partial<Fingers>): Fingers => ({ ...STRAIGHT, ...p });
/** Order of the morph targets on every hand. */
export const HAND_POSES = ['half', 'fist', 'point', 'spread', 'thumb'] as const;
export type HandPose = (typeof HAND_POSES)[number];
const POSES: Record<HandPose, Fingers> = {
  half: make({ mcp: all(0.55), pip: all(0.8), dip: all(0.4), thumb: 0.5 }),
  fist: make({ mcp: all(1.35), pip: all(1.7), dip: all(0.95), thumb: 1.15 }),
  point: make({ mcp: [0, 1.35, 1.35, 1.35], pip: [0, 1.7, 1.7, 1.7], dip: [0, 0.95, 0.95, 0.95], thumb: 1.1 }),
  spread: make({ splay: 0.17, out: 0.3 }),
  thumb: make({ out: 0.55 }),
};
/** Rheumatoid hands: fingers drift to the little finger, middle joints over-straight, end joints bent. */
export const RHEUMATOID = make({ mcp: all(0.32), pip: all(-0.34), dip: all(0.75), drift: 0.36 });

const rot = (p: Vector3, cy: number, cz: number, a: number) => { const y = p.y - cy, z = p.z - cz, c = Math.cos(a), s = Math.sin(a); p.y = cy + y * c + z * s; p.z = cz - y * s + z * c; };
/** Moves one point of the straight hand to where it is in the given pose. */
export function bend(p: Vector3, f: Fingers, side: number): Vector3 {
  const m = -side, x0 = p.x * m, y0 = p.y; // work on the right hand, where the thumb is at -x
  p.x = x0;
  const isThumb = x0 < -0.043 ? y0 > -0.1 && y0 < -0.03 : x0 < -0.03 && y0 > -0.078 && y0 < -0.03;
  if (isThumb || (y0 > -0.09 && y0 < -0.02 && x0 < -0.026)) {
    const w = smooth(-0.024, -0.05, x0) * smooth(-0.02, -0.045, y0), a = w * f.thumb, dx = p.x + 0.03, dz = p.z - 0.004;
    p.x = -0.03 + dx * Math.cos(a) + dz * Math.sin(a) * 0.4 + w * f.thumb * 0.006; p.z = 0.004 - dx * Math.sin(a) + dz * Math.cos(a) + w * f.thumb * 0.006; p.y -= w * f.thumb * 0.014;
    const o = w * f.out, ex = p.x + 0.03, ey = p.y + 0.036; p.x = -0.03 + ex * Math.cos(o) + ey * Math.sin(o); p.y = -0.036 - ex * Math.sin(o) + ey * Math.cos(o);
  } else if (y0 < ROOT + 0.014) {
    const s = ROOT - y0, i = clamp(Math.round(x0 / (0.0205 + 0.08 * Math.max(0, s)) + 1.5), 0, 3), L = LEN[i], js = [0, L * 0.47, L * 0.78], an = [f.mcp[i], f.pip[i], f.dip[i]];
    for (let j = 2; j >= 0; j--) rot(p, ROOT - js[j], 0.0005 + js[j] * 0.13, an[j] * smooth(-0.009, 0.009, s - js[j]));
    const b = smooth(-0.012, 0.01, s) * ((i - 1) * f.splay + f.drift), rx = (i - 1.5) * 0.0205, dx = p.x - rx, dy = p.y - ROOT;
    p.x = rx + dx * Math.cos(b) - dy * Math.sin(b); p.y = ROOT + dx * Math.sin(b) + dy * Math.cos(b);
  }
  p.x *= m; return p;
}
/** Reshape a geometry for good (used for hands that are always deformed). */
export function reshape(g: BufferGeometry, f: Fingers, side: number): BufferGeometry { const d = deltas(g, f, side), p = g.getAttribute('position'), n = g.getAttribute('normal'); for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) + d[0].getX(i), p.getY(i) + d[0].getY(i), p.getZ(i) + d[0].getZ(i)); n.setXYZ(i, n.getX(i) + d[1].getX(i), n.getY(i) + d[1].getY(i), n.getZ(i) + d[1].getZ(i)); } return g; }
function deltas(g: BufferGeometry, f: Fingers, side: number): [BufferAttribute, BufferAttribute] {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), dp = new Float32Array(p.count * 3), dn = new Float32Array(p.count * 3), a = new Vector3(), b = new Vector3(), e = 0.0008;
  for (let i = 0; i < p.count; i++) {
    a.set(p.getX(i), p.getY(i), p.getZ(i)); b.set(a.x + n.getX(i) * e, a.y + n.getY(i) * e, a.z + n.getZ(i) * e); bend(a, f, side); bend(b, f, side); b.sub(a).normalize();
    dp.set([a.x - p.getX(i), a.y - p.getY(i), a.z - p.getZ(i)], i * 3); dn.set([b.x - n.getX(i), b.y - n.getY(i), b.z - n.getZ(i)], i * 3);
  }
  return [new BufferAttribute(dp, 3), new BufferAttribute(dn, 3)];
}
export function addPoses(g: BufferGeometry, side: number) {
  g.morphTargetsRelative = true; const d = HAND_POSES.map((k) => deltas(g, POSES[k], side));
  g.morphAttributes.position = d.map((x) => x[0]); g.morphAttributes.normal = d.map((x) => x[1]);
}

/** Nails, pads and swollen knuckles ride along with the bent fingers. */
export class Riders {
  private list: { o: Object3D; p: Vector3[]; q: Quaternion[] }[] = []; private key = '';
  constructor(side: number, items: Object3D[], base: Fingers | null) {
    const frame = (at: Vector3, f: Fingers | null) => { const h = 0.004, g = (v: Vector3) => { if (base) bend(v, base, side); return f ? bend(v, f, side) : v; }, o = g(at.clone()), y = g(at.clone().add(new Vector3(0, h, 0))).sub(o).normalize(), z = g(at.clone().add(new Vector3(0, 0, h))).sub(o); z.addScaledVector(y, -z.dot(y)).normalize(); return { o, q: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z)) }; };
    for (const o of items) { const at = o.position.clone(), q0 = o.quaternion.clone(), fs = [frame(at, null), ...HAND_POSES.map((k) => frame(at, POSES[k]))]; this.list.push({ o, p: fs.map((f) => f.o), q: fs.map((f) => f.q.multiply(q0)) }); }
  }
  set(w: number[]) {
    const k = w.map((x) => x.toFixed(3)).join(); if (k === this.key) return; this.key = k;
    for (const r of this.list) { r.o.position.copy(r.p[0]); r.o.quaternion.copy(r.q[0]); w.forEach((x, i) => { if (Math.abs(x) < 0.002) return; r.o.position.addScaledVector(r.p[i + 1], x).addScaledVector(r.p[0], -x); r.o.quaternion.slerp(r.q[i + 1], clamp(x, 0, 1)); }); }
  }
}
export const setHand = (m: Mesh, w: number[]) => { const t = m.morphTargetInfluences!; for (let i = 0; i < w.length; i++) t[i] = w[i]; };
