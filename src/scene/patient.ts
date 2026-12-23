/** The vinyl patient: procedural body, posing rig (IK limbs), gown, expressions, hit proxies and target anchors.
 *  Rest frame of the torso: origin mid-hips, +y to the head, +z out of the front, +x = the PATIENT's LEFT. */
import {
  Bone, BufferAttribute, BufferGeometry, CapsuleGeometry, CircleGeometry, Color, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, Quaternion, Skeleton, SkinnedMesh, SphereGeometry, Vector3,
} from 'three';
import type { CharacterId, PatientCase, Reaction, Target, Tool } from '../types';
import { cap, clamp, ell, box, lerp, march, mesh, mirrorX, smax, smin, smooth, type Sdf } from './sdf';
import { CALM, Head, type Expression } from './head';
import { lookOf, type Look } from './look';

export const MATTRESS = 0.62;
const HIP_Y = MATTRESS + 0.112;
const WAIST = 0.13, CHEST = 0.30, NECK = 0.625, HEAD_UP = 0.163, HEAD_FWD = 0.012;
const SHOULDER = new Vector3(0.186, 0.477, -0.004), HIP = new Vector3(0.082, -0.012, 0);
const UPPER = 0.262, FORE = 0.232, THIGH = 0.39, SHIN = 0.37;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);

export type Part = 'torso' | 'head' | 'foreR' | 'foreL' | 'handR' | 'handL' | 'shinR' | 'shinL' | 'arm' | 'thigh' | 'pillow';
export interface Anchor { part: Part; p: Vector3; r: number }
export type ArmMode = 'rest' | 'clear' | 'offer' | 'out' | 'hug' | 'lateral';

/** Six-pack relief on the front of the belly: how raised (0..1) and how much this point belongs to it. */
function abs6(x: number, y: number): { h: number; mask: number } {
  const ax = Math.abs(x), mask = smooth(0.095, 0.05, ax) * smooth(0.07, 0.11, y) * smooth(0.322, 0.3, y);
  // Each side sits a touch higher or lower and the rows grow toward the ribs, as they do on people.
  const q = y - 0.09 - (x > 0 ? 0.003 : -0.002) + ax * 0.12, row = (Math.PI * q) / (0.052 + q * 0.03);
  return { h: smooth(0, 0.024, ax) * smooth(0.078, 0.042, ax) * Math.pow(Math.abs(Math.sin(row)), 0.85), mask };
}
/** Slanting obliques and the serratus fingers under the chest. */
function obliques(x: number, y: number): { h: number; mask: number } {
  const ax = Math.abs(x), mask = smooth(0.07, 0.088, ax) * smooth(0.06, 0.1, y) * smooth(0.36, 0.32, y);
  return { h: Math.pow(Math.abs(Math.sin((y + ax * 0.75) * 72)), 0.6), mask };
}

/** detail = false leaves out muscle relief, for the clothes that lie over it. */
const torsoSdf = (l: Look, detail = true): Sdf => {
  const D = l.distended, B = l.barrel, H = l.heft, H1 = Math.max(0, H), M = l.muscle, V = l.curves, O = l.shoulder, cut = detail ? M * (1 - D * 0.85) : 0;
  return (x, y, z) => {
    const ax = Math.abs(x);
    let d = ell(x, y, z, 0, 0.39, -0.002, 0.163 + B * 0.012 + H * 0.006 + M * 0.012 - V * 0.016, 0.2, 0.108 + B * 0.026 + H * 0.004 - V * 0.004);
    d = smin(d, cap(ax, y, z, 0, 0.485, -0.008, 0.14 + O, 0.482, -0.006, 0.07, 0.066 + M * 0.006), 0.07);
    if (M) {
      d = smin(d, ell(ax, y, z, 0.135, 0.4, -0.022, 0.06, 0.12, 0.068), 0.05);                      // lats: the top of the V
      d = smin(d, cap(ax, y, z, 0.03, 0.575, -0.02, 0.15, 0.525, -0.012, 0.045, 0.045), 0.04);       // trapezius
      d = smin(d, ell(ax, y - ax * 0.1, z, 0.072, 0.414, 0.063 + B * 0.02, 0.092, 0.06, 0.05), 0.02);           // chest, with a clear lower edge
    } else if (V) d = smin(d, ell(ax, y, z, 0.06, 0.403, 0.062 + B * 0.02, 0.066, 0.06, 0.052), 0.05);
    else d = smin(d, ell(ax, y, z, 0.07, 0.42, 0.062 + B * 0.02, 0.068, 0.052, 0.042), 0.05);
    d = smin(d, ell(x, y, z, 0, 0.17, 0.006 + D * 0.03 + H1 * 0.014, 0.146 + D * (0.02 + V * 0.025 + M * 0.014) + H * 0.013 - M * 0.016 - V * 0.034, 0.18, 0.1 + D * 0.055 + H * 0.008 + H1 * 0.014 - V * 0.004), 0.07);
    d = smin(d, ell(x, y, z, 0, 0.005 - V * 0.012, 0, 0.16 - M * 0.012 + V * 0.013, 0.115 + V * 0.03, 0.102 + V * 0.002), 0.07);
    d = smin(d, cap(x, y, z, 0, 0.52, -0.012, 0, 0.67, 0, 0.06 + M * 0.008 - V * 0.006 + (l.cat ? 0.014 : 0), 0.05 + M * 0.007 - V * 0.005 + (l.cat ? 0.018 : 0)), 0.075);
    d = smin(d, cap(ax, y, z, 0.026, 0.522, 0.062, 0.125, 0.537, 0.044, 0.0075, 0.0065), 0.02);
    if (l.cat && detail && y > 0.44) { // a two-tier ruff of soft points that hides the neck and sits over the gown
      const a = Math.atan2(x, z);
      for (const [n, y0, y1, r0, rx, rz, off] of [[11, 0.57, 0.478, 0.07, 0.2, 0.158, 0], [9, 0.625, 0.54, 0.06, 0.16, 0.136, 0.5]]) {
        const w = (Math.PI * 2) / n, i = Math.round(a / w - off);
        for (const j of [i, i + (a / w - off > i ? 1 : -1)]) { const q = (j + off) * w, s = Math.sin(q), c = Math.cos(q); d = smin(d, cap(x, y, z, s * r0, y0, c * r0, s * rx, y1 + (1 - Math.abs(c)) * 0.05, c * rz - 0.008, 0.044, 0.007), 0.016); }
      }
    }
    if (cut && z > 0) { const a = abs6(x, y), o = obliques(x, y); d -= cut * smooth(0, 0.05, z) * (0.0125 * a.h * a.mask + 0.0055 * o.h * o.mask - 0.0025 * a.mask); }
    d = smax(d, -ell(x, y, z, 0, 0.145, 0.106 + D * 0.078 + H * 0.008 + H1 * 0.028, 0.008, 0.01, 0.014), 0.012);
    d = smax(d, -cap(x, y, z, 0, 0.1, -0.122, 0, 0.47, -0.128, 0.012 + M * 0.004, 0.014 + M * 0.004), 0.035);
    return d;
  };
};

const handSdf = (club: boolean, paw = false): Sdf => {
  if (paw) { const h = handSdf(club); return (x, y, z) => h(x, y, z) - 0.0032; }
  const tip = club ? 0.0135 : 0.0092;
  return (x, y, z) => {
    let d = cap(x, y, z, 0, 0, 0, 0, -0.03, 0, 0.0265, 0.026);
    d = smin(d, box(x, y + 0.062, z + 0.002, 0.041, 0.036, 0.0165, 0.016), 0.03);
    for (let i = 0; i < 4; i++) {
      const u = i - 1.5, bx = u * 0.0205, len = [0.064, 0.076, 0.072, 0.056][i], sp = u * 0.0065;
      let f = cap(x, y, z, bx, -0.085, 0, bx + sp, -0.092 - len, 0.013, 0.0118, 0.0098);
      if (club) f = smin(f, ell(x, y, z, bx + sp, -0.092 - len, 0.011, tip, tip * 1.05, tip), 0.006);
      d = smin(d, f, 0.009);
    }
    let th = cap(x, y, z, -0.028, -0.036, 0.006, -0.062, -0.082, 0.02, 0.0165, 0.0125);
    if (club) th = smin(th, ell(x, y, z, -0.063, -0.085, 0.02, 0.0155, 0.0155, 0.014), 0.006);
    return smin(d, th, 0.014);
  };
};
export const FINGERTIPS = [0.064, 0.076, 0.072, 0.056].map((len, i) => { const u = i - 1.5; return new Vector3(u * 0.027, -0.094 - len, 0.0115); });

export function handGeometry(club: boolean, paint?: (x: number, y: number, z: number, c: Color) => void, paw = false): BufferGeometry {
  return mesh(handSdf(club, paw), [-0.09, -0.2, -0.045], [0.07, 0.04, 0.055], 0.0056, paint);
}

const footSdf = (oed: number): Sdf => (x, y, z) => {
  let d = cap(x, y, z, 0, 0, 0, 0, -0.03, -0.006, 0.041 + oed, 0.042 + oed);
  d = smin(d, cap(x, y, z, 0, -0.04, -0.016, 0.004, -0.05, 0.09, 0.036, 0.029 + oed * 0.4), 0.045);
  d = smin(d, ell(x, y, z, 0.002, -0.054, 0.088, 0.043, 0.022, 0.04), 0.03);
  for (let i = 0; i < 5; i++) { const u = i - 2; d = smin(d, ell(x, y, z, 0.003 + u * 0.0165 - (i === 0 ? 0.002 : 0), -0.057, 0.126 - i * 0.0065, i === 0 ? 0.0135 : 0.0095, i === 0 ? 0.0125 : 0.0098, 0.017), 0.009); }
  return smax(d, -(y + 0.076), 0.012);
};

/** Skin with a touch of warm edge light, so shadows read as flesh-coloured vinyl rather than grey. */
export function skinMaterial(look?: Look): MeshStandardMaterial {
  const fur = !!look?.cat, m = new MeshStandardMaterial({ vertexColors: true, roughness: fur ? 0.92 : look?.muscle ? 0.36 : 0.44 });
  m.customProgramCacheKey = () => (fur ? 'fur' : 'skin');
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
      `float fr = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), ${fur ? '1.6' : '2.5'});\n outgoingLight *= vec3(1.0) + ${fur ? 'vec3(0.75, 0.66, 0.55)' : 'vec3(0.42, 0.16, 0.1)'} * fr;\n#include <opaque_fragment>`);
  };
  return m;
}

const invisible = new MeshBasicMaterial();
function proxy(geo: BufferGeometry, part: Part, parent: Object3D, restY = 0): Mesh {
  const m = new Mesh(geo, invisible);
  m.visible = false; m.userData = { part, restY }; parent.add(m);
  return m;
}

interface ArmState { w: Vector3; f: Vector3; p: Vector3; e: Vector3 }
interface Arm { side: number; upper: Group; fore: Group; hand: Group; sleeve: Mesh; now: ArmState; goal: ArmState; wrist: Vector3 }
interface Leg { side: number; thigh: Group; shin: Group; foot: Group; now: Vector3; goal: Vector3; pole: Vector3; pit: Mesh; pitT: number }

const v = (x: number, y: number, z: number) => new Vector3(x, y, z), t2 = (t: number) => 1.6 - t;
const tmpA = v(0, 0, 0), tmpB = v(0, 0, 0), tmpC = v(0, 0, 0), tmpM = new Matrix4();

export function aim(o: Object3D, at: Vector3, dir: Vector3, front: Vector3) {
  // The object's -y runs along dir; its +z leans to front.
  const y = tmpA.copy(dir).negate().normalize(), z = tmpB.copy(front).addScaledVector(y, -front.dot(y));
  if (z.lengthSq() < 1e-6) z.set(0.01, 0.02, 1).addScaledVector(y, -y.z);
  z.normalize();
  const x = tmpC.crossVectors(y, z);
  o.position.copy(at); o.quaternion.setFromRotationMatrix(tmpM.makeBasis(x, y, z));
}

export function joint(a: Vector3, target: Vector3, l1: number, l2: number, pole: Vector3): { mid: Vector3; end: Vector3 } {
  const d = target.clone().sub(a); let len = d.length() || 1e-4; d.divideScalar(len);
  len = clamp(len, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998);
  const c = clamp((l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), -1, 1), s = Math.sqrt(1 - c * c);
  const side = pole.clone().addScaledVector(d, -pole.dot(d)); if (side.lengthSq() < 1e-6) side.set(0, 1, 0); side.normalize();
  return { mid: a.clone().addScaledVector(d, l1 * c).addScaledVector(side, l1 * s), end: a.clone().addScaledVector(d, len) };
}

export class Patient {
  readonly group = new Group();
  readonly hips = new Bone(); readonly waist = new Bone(); readonly chest = new Bone();
  readonly proxies: Mesh[] = [];
  readonly anchors = {} as Record<Target, Anchor[]>;
  readonly look: Look; head: Head; private neck = new Group();
  private arms: Arm[] = []; private legs: Leg[] = [];
  private body: SkinnedMesh; private gown: SkinnedMesh; private hug: Mesh; private naevi: { m: Object3D; p: Vector3; n: Vector3 }[] = [];
  private limbFrame = new Quaternion();
  private sdf: Sdf;

  // Posing. back = backrest degrees, sit = 0..1 leaning forward, roll = -1 (onto his right) .. 1 (onto his left).
  back = 0; sit = 0; roll = 0; goalBack = 0; goalSit = 0; goalRoll = 0; stiff = 5;
  arm: ArmMode = 'rest'; palmsDown = false;
  lift = { side: 0, amount: 0 };
  gownOff = 0; goalGown = 0;
  breath = 0; breathMode: 'normal' | 'deep' | 'in' | 'out' | 'ninetyNine' = 'normal'; rr = 16;
  reduced = false; dead = false; look3: Vector3 | null = null;
  private react: Reaction | null = null; private reactT = 0; private t = 0; private blinkAt = 2; private phase = 0; private hop = 0;

  constructor(c: PatientCase, who: CharacterId = 'regular') {
    const look = (this.look = lookOf(c, who)), skin = skinMaterial(look);
    const sdf = (this.sdf = torsoSdf(look));
    this.rr = c.respRate;
    this.group.add(this.hips); this.hips.add(this.waist); this.waist.add(this.chest);
    this.waist.position.y = WAIST; this.chest.position.y = CHEST - WAIST;
    this.group.updateMatrixWorld(true);
    const skeleton = new Skeleton([this.hips, this.waist, this.chest]);

    const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
    const plain = torsoSdf(look, false), snow = new Color('#FFF3DF');
    const torso = mesh(sdf, [-0.26, -0.13, -0.19], [0.26, 0.69, 0.25], look.muscle ? 0.0092 : look.cat ? 0.0106 : 0.0125, (x, y, z, col) => {
      col.copy(look.skin);
      if (look.cat) { this.tabby(col, smooth(0.035, -0.02, z) , y * 62 + Math.abs(x) * 14); col.lerp(snow, 0.92 * smooth(0.002, 0.012, plain(x, y, z))); if (z <= 0) return; }
      if (look.muscle && z > 0) {
        // Painted shade in the grooves, so the relief reads from the foot of the bed too.
        const a = abs6(x, y), o = obliques(x, y), under = smooth(0.012, 0, Math.abs(y - 0.374 - Math.abs(Math.abs(x) - 0.075) * 0.25)) * smooth(0.15, 0.13, Math.abs(x)), mid = smooth(0.008, 0, Math.abs(x)) * smooth(0.36, 0.39, y) * smooth(0.49, 0.46, y), k = 1 - look.distended * 0.8;
        col.lerp(look.skin.clone().multiplyScalar(0.5), k * Math.max(0.4 * (1 - a.h) * a.mask, 0.3 * (1 - o.h) * o.mask, 0.45 * under, 0.45 * mid));
      }
      if (z > 0) {
        col.lerp(look.blush, 0.55 * smooth(0.013, 0.004, Math.hypot(x, y - 0.145)));
        col.lerp(look.blush, 0.12 * smooth(0.07, 0.02, Math.hypot(Math.abs(x) - 0.08, y - 0.41)));
      }
    });
    this.body = this.skinned(torso, skin, skeleton);
    const shorts = new MeshStandardMaterial({ color: look.shorts, roughness: 0.85 });
    this.skinned(mesh((x, y, z) => sdf(x, y, z) - lerp(-0.007, 0.009, smooth(0.009, -0.004, y - 0.022 + (z > 0 ? z * 0.08 : 0))), [-0.22, -0.15, -0.16], [0.22, 0.07, 0.2], 0.0105), shorts, skeleton);
    const band = new MeshStandardMaterial({ color: '#E9EEF0', roughness: 0.8 });
    this.skinned(mesh((x, y, z) => sdf(x, y, z) - lerp(-0.004, 0.0125, smooth(0.0125, 0.004, Math.abs(y - 0.013 + (z > 0 ? z * 0.08 : 0)))), [-0.22, -0.03, -0.16], [0.22, 0.05, 0.2], 0.0065), band, skeleton);

    // Clothes hang from a smoother body: no relief, and one continuous front under a top.
    const under: Sdf = look.top ? (x, y, z) => smin(plain(x, y, z), ell(x, y, z, 0, 0.4, 0.08, 0.075, 0.062, 0.036), 0.045) : plain;
    if (look.top) {
      // The cloth dips under the skin at its edges, which gives a clean line at any mesh density.
      const edge = (x: number, y: number) => { const ax = Math.abs(x); return Math.min(y - 0.258, 0.497 + 0.085 * smooth(0.035, 0.12, ax) - y, 0.137 + 0.12 * smooth(0.49, 0.37, y) - ax); };
      this.skinned(mesh((x, y, z) => under(x, y, z) - lerp(-0.007, 0.0078, smooth(-0.005, 0.011, edge(x, y))), [-0.24, 0.23, -0.17], [0.24, 0.6, 0.2], 0.0082, (x, y, _z, col) => { col.copy(look.top!); }), new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), skeleton).castShadow = false;
    }

    const gownCol = new Color('#8DB9D8'), hem = new Color('#F1F3EC');
    const gownSdf: Sdf = (x, y, z) => {
      const flare = smooth(0.2, -0.1, y);
      const fold = Math.sin(Math.atan2(x, z) * 11 + y * 9) * 0.0035 * flare + Math.sin(x * 34 - y * 26) * 0.0012;
      let d = under(x, y, z) - (look.top ? 0.019 : 0.014) - flare * 0.012 + fold;
      d = smax(d, -(y + 0.1), 0.012);
      return smax(d, y - 0.548 + (z > 0 ? 0.05 * smooth(0.075, 0, Math.abs(x)) : 0.0) - Math.abs(x) * 0.12, 0.01);
    };
    const gownGeo = mesh(gownSdf, [-0.28, -0.13, -0.21], [0.28, 0.6, 0.29], 0.0125, (x, y, z, col) => {
      col.copy(gownCol);
      const dots = Math.sin(x * 95) * Math.sin(y * 95); if (dots > 0.72) col.lerp(hem, 0.55);
      if (y < -0.082 || y > 0.535 + Math.abs(x) * 0.12 - (z > 0 ? 0.05 * smooth(0.075, 0, Math.abs(x)) : 0)) col.copy(hem);
    });
    this.gown = this.skinned(gownGeo, cloth, skeleton, true);

    // Neck, head
    this.neck.position.set(0, NECK - CHEST, 0); this.chest.add(this.neck);
    this.head = new Head(look, skin); this.head.group.position.set(0, HEAD_UP, HEAD_FWD); if (look.cat) this.head.group.scale.setScalar(1.07); this.neck.add(this.head.group);
    this.shadow(this.head.group);

    if (look.cat) this.buildTail();
    this.buildArms(skin, gownCol, hem);
    this.buildLegs(skin, shorts);

    this.hug = new Mesh(mesh((x, y, z) => box(x, y, z, 0.18, 0.135, 0.062, 0.058) - 0.006 * Math.cos(x * 9) * Math.cos(y * 12), [-0.21, -0.17, -0.09], [0.21, 0.17, 0.09], 0.014), new MeshStandardMaterial({ color: '#F1F3EC', roughness: 0.9 }));
    this.hug.castShadow = this.hug.receiveShadow = true; this.hug.position.set(0, 0.15 - CHEST, 0.2 + look.distended * 0.05); this.chest.add(this.hug);
    this.proxies.push(proxy(new SphereGeometry(1, 10, 8).scale(0.17, 0.125, 0.06), 'pillow', this.hug));

    if (look.spider) this.buildNaevi();
    this.buildTorsoProxies();
    this.buildAnchors();
    this.setArm('rest'); this.setLegs();
    this.snap();
  }

  private shadow(o: Object3D) { o.traverse((m) => { if ((m as Mesh).isMesh && m.visible) { const g = (m as Mesh).geometry; m.castShadow = (g.index?.count ?? 0) / 3 > 700 && !(m as Mesh).userData.flat; // nails, lids and lips are too small to matter
      m.receiveShadow = true; } }); }

  private skinned(geo: BufferGeometry, mat: MeshStandardMaterial, sk: Skeleton, isGown = false): SkinnedMesh {
    const p = geo.getAttribute('position'), n = geo.getAttribute('normal'), N = p.count;
    const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), mo = new Float32Array(N * 3), off = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = smooth(0.03, 0.22, y), b = smooth(0.22, 0.38, y);
      si.set([0, 1, 2, 0], i * 4); sw.set([1 - a, a - b, b, 0], i * 4);
      const front = smooth(-0.06, 0.05, z), w = 0.0105 * smooth(0.2, 0.34, y) * smooth(0.56, 0.44, y) + 0.009 * smooth(0.03, 0.14, y) * smooth(0.3, 0.2, y);
      const am = w * (0.3 + 0.7 * front);
      mo.set([n.getX(i) * am, n.getY(i) * am * 0.4, n.getZ(i) * am], i * 3);
      off.set([x * 0.13, -0.05 + (y + 0.1) * 0.1 - y, z * 0.16], i * 3);
    }
    geo.setAttribute('skinIndex', new BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new BufferAttribute(sw, 4));
    geo.morphTargetsRelative = true;
    geo.morphAttributes.position = isGown ? [new BufferAttribute(mo, 3), new BufferAttribute(off, 3)] : [new BufferAttribute(mo, 3)];
    if (this.look.muscle && mat.vertexColors && !isGown) for (const s of [-1, 1]) { // one morph per side of the chest, for showing off
      const f = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const q = p.getZ(i) > 0 ? smooth(0.075, 0.02, Math.hypot(p.getX(i) - s * 0.08, (p.getY(i) - 0.425) * 1.3)) : 0; f.set([0, q * 0.009, q * 0.012], i * 3); } geo.morphAttributes.position.push(new BufferAttribute(f, 3)); }
    const m = new SkinnedMesh(geo, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
    if (!mat.vertexColors) m.castShadow = false; // shorts lie on the body, which already casts
    this.group.add(m); m.bind(sk, new Matrix4());
    return m;
  }

  private buildArms(skin: MeshStandardMaterial, gown: Color, hem: Color) {
    const L = this.look, sc = L.skin, elbow = L.skin.clone().lerp(L.blush, 0.4), W = L.limb, M = L.muscle;
    const up = mesh((x, y, z) => {
      let d = smin(cap(x, y, z, 0, 0, 0, 0, -UPPER, 0, 0.057 + W, 0.041 + W * 0.5), ell(x, y, z, 0, -0.1, 0.012, 0.045 + W, 0.07, 0.045 + W), 0.04);
      if (M) { d = smin(d, ell(x, y, z, 0, -0.03, 0, 0.076, 0.07, 0.074), 0.012); d = smin(d, ell(x, y, z, 0, -0.142, 0.03, 0.043, 0.064, 0.042), 0.014); d = smin(d, ell(x, y, z, 0, -0.13, -0.028, 0.046, 0.075, 0.038), 0.016); }
      if (L.cat) for (const k of [-0.03, 0, 0.03]) d = smin(d, cap(x, y, z, k * 0.4, -UPPER + 0.015, -0.025, k, -UPPER - 0.03 + Math.abs(k) * 0.5, -0.066, 0.02, 0.004), 0.018);
      return d;
    }, [-0.1, -0.33, -0.1], [0.1, 0.1, 0.1], 0.0095, (_x, y, z, c) => { c.copy(sc); if (L.cat) this.tabby(c, 1, y * 60); else c.lerp(elbow, smooth(-0.21, -0.26, y) * smooth(0.01, -0.03, z)); });
    const fo = mesh((x, y, z) => smin(cap(x, y, z, 0, 0, 0, 0, -FORE, 0, 0.041 + W * 0.5, 0.0262 + Math.max(0, W) * 0.2), ell(x, y, z, 0, -0.065, 0.004, 0.044 + W * 0.85, 0.07, 0.041 + W * 0.7), 0.04), [-0.08, -0.29, -0.08], [0.08, 0.08, 0.08], 0.009, (_x, y, z, c) => { c.copy(sc); if (L.cat) this.tabby(c, smooth(-0.17, -0.13, y), y * 60); else c.lerp(elbow, smooth(-0.02, 0.02, y) * smooth(0, -0.03, z)); });
    const nic = new Color('#C98A2B');
    const ha = handGeometry(L.clubbing, (x, y, z, c) => {
      c.copy(sc);
      const palmar = smooth(-0.002, 0.012, z);
      const red = L.palm;
      c.lerp(red, palmar * smooth(-0.005, -0.03, y) * (L.cat ? (red.equals(L.sole) ? 0.12 : 0.6) : 1));
      c.lerp(L.tip, smooth(-0.125, -0.158, y) * (L.cat ? 0.25 : 1));
      if (L.nicotine) c.lerp(nic, 0.75 * smooth(-0.115, -0.14, y) * smooth(0.0, -0.006, x) * smooth(-0.045, -0.04, x));
    }, L.cat);
    const sl = mesh((x, y, z) => smax(cap(x, y, z, 0.0, 0.0, 0, 0, -0.19, 0, 0.0685 + W * 1.1 + M * 0.006, 0.066 + W * 1.2) + Math.sin(Math.atan2(x, z) * 6 + y * 20) * 0.002, -(y + 0.155), 0.01), [-0.12, -0.19, -0.12], [0.12, 0.12, 0.12], 0.0105, (x, y, _z, c) => { c.copy(gown); if (Math.sin(x * 95) * Math.sin(y * 95) > 0.72) c.lerp(hem, 0.55); if (y < -0.138) c.copy(hem); });
    const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
    const nail = new MeshStandardMaterial({ color: L.tip.clone().lerp(new Color('#FFE9E0'), 0.55), roughness: 0.18 });
    for (const side of [-1, 1]) {
      const flip = side === 1, mk = (g: BufferGeometry) => (flip ? mirrorX(g) : g);
      const upper = new Group(), fore = new Group(), hand = new Group();
      upper.add(new Mesh(mk(up), skin)); fore.add(new Mesh(mk(fo), skin)); hand.add(new Mesh(mk(ha), skin));
      const sleeve = new Mesh(mk(sl), cloth); upper.add(sleeve); sleeve.userData.flat = true;
      const k = L.clubbing ? 1.45 : 1;
      FINGERTIPS.forEach((f) => { const n = new Mesh(new SphereGeometry(1, 8, 6), nail); n.scale.set(0.0062 * k, 0.0082 * k, 0.0032 * (L.clubbing ? 1.7 : 1)); n.position.set(f.x * -side, f.y + 0.004, f.z - 0.0085 * (L.clubbing ? 1.25 : 1)); n.rotation.x = -0.15; hand.add(n); });
      const tn = new Mesh(new SphereGeometry(1, 8, 6), nail); tn.scale.set(0.0075 * k, 0.0095 * k, 0.004); tn.position.set(side * 0.064, -0.085, 0.0085 - (L.clubbing ? 0.003 : 0)); tn.rotation.z = side * 0.6; hand.add(tn);
      if (L.cat) { const bean = new MeshStandardMaterial({ color: L.palm, roughness: 0.4 }), pad = (x: number, y: number, z: number, a: number, b: number) => { const m = new Mesh(new SphereGeometry(1, 10, 6), bean); m.scale.set(a, b, 0.006); m.position.set(x * -side, y, z); hand.add(m); }; FINGERTIPS.forEach((f) => pad(f.x, f.y + 0.008, f.z + 0.0095, 0.0092, 0.0115)); pad(0, -0.058, 0.0145, 0.026, 0.02); pad(-0.062, -0.08, 0.0345, 0.0095, 0.011); }
      for (const g of [upper, fore, hand]) { this.shadow(g); this.group.add(g); }
      this.proxies.push(
        proxy(new CapsuleGeometry(0.058 + W, UPPER - 0.02, 4, 10).translate(0, -UPPER / 2, 0), 'arm', upper),
        proxy(new CapsuleGeometry(0.04 + W * 0.5, FORE - 0.03, 4, 10).translate(0, -FORE / 2, 0), flip ? 'foreL' : 'foreR', fore),
        proxy(new SphereGeometry(1, 12, 8).scale(0.06, 0.1, 0.034).translate(0, -0.085, 0.004), flip ? 'handL' : 'handR', hand),
      );
      const st = (): ArmState => ({ w: v(side * 0.28, 0.07, -0.05), f: v(0, -1, 0), p: v(0, 0, 1), e: v(side, 0, -1) });
      this.arms.push({ side, upper, fore, hand, sleeve, now: st(), goal: st(), wrist: v(0, 0, 0) });
    }
  }

  private buildLegs(skin: MeshStandardMaterial, shorts: MeshStandardMaterial) {
    const L = this.look, sc = L.skin, knee = L.skin.clone().lerp(L.blush, 0.45), oe = L.oedema ? 0.013 : 0, W = L.limb * 0.7 + L.curves * 0.006, M = L.muscle;
    const th = mesh((x, y, z) => { const d = cap(x, y, z, 0, 0, 0, 0, -THIGH, 0, 0.066 + W, 0.053); return M ? smin(d, ell(Math.abs(x + 0.004), y, z, 0.024, -0.27, 0.022, 0.036, 0.085, 0.042), 0.018) : d; }, [-0.1, -0.46, -0.1], [0.1, 0.1, 0.1], 0.0145, (_x, y, z, c) => { c.copy(sc); if (L.cat) this.tabby(c, 1, y * 55); else c.lerp(knee, smooth(-0.32, -0.38, y) * smooth(0, 0.04, z)); });
    const sh = mesh((x, y, z) => { let d = smin(cap(x, y, z, 0, 0, 0, 0, -SHIN, 0, 0.053, 0.0385 + oe), ell(x, y, z, 0, -0.11, -0.018, 0.047, 0.1, 0.047), 0.05); d = smin(d, ell(x, y, z, 0, 0.004, 0.034, 0.028, 0.03, 0.026), 0.03); return oe ? smin(d, ell(x, y, z, 0, -0.27, 0, 0.056, 0.12, 0.056), 0.05) : d; },
      [-0.09, -0.44, -0.09], [0.09, 0.08, 0.09], 0.013, (_x, y, z, c) => { c.copy(sc); if (L.cat) this.tabby(c, smooth(-0.29, -0.22, y), y * 55); else c.lerp(knee, smooth(-0.05, 0, y) * smooth(0, 0.04, z)); });
    const ft = mesh(footSdf(oe), [-0.07, -0.09, -0.07], [0.07, 0.06, 0.18], 0.0078, (_x, y, _z, c) => { c.copy(sc).lerp(L.sole, smooth(-0.055, -0.07, y)); });
    const sl = mesh((x, y, z) => smax(smax(cap(x, y, z, 0, 0.0, 0, 0, -0.2, 0, 0.074 + W, 0.089 + W * 0.6) + Math.sin(Math.atan2(x, z) * 5 + y * 14) * 0.0018, -(y + 0.2), 0.012), y + 0.004, 0.03), [-0.12, -0.24, -0.12], [0.12, 0.12, 0.12], 0.0125);
    for (const side of [-1, 1]) {
      const thigh = new Group(), shin = new Group(), foot = new Group(), mk = (g: BufferGeometry) => (side === 1 ? mirrorX(g) : g);
      thigh.add(new Mesh(mk(th), skin), new Mesh(mk(sl), shorts)); thigh.children[1].userData.flat = true; shin.add(new Mesh(mk(sh), skin));
      // ft has its big toe at -x, which is medial for his left foot.
      foot.add(new Mesh(side === 1 ? ft : mirrorX(ft), skin));
      if (L.cat) { const bean = new MeshStandardMaterial({ color: L.sole, roughness: 0.4 }), pad = (x: number, y: number, z: number, a: number, b: number) => { const m = new Mesh(new SphereGeometry(1, 10, 6), bean); m.scale.set(a, 0.006, b); m.position.set(x * side, y, z); m.rotation.x = -0.25; foot.add(m); }; pad(0, -0.076, 0.072, 0.027, 0.021); for (let i = 0; i < 5; i++) pad(-0.03 + i * 0.0165, -0.069, 0.127 - i * 0.0065, 0.0075, 0.0095); }
      const pit = new Mesh(new CircleGeometry(0.013, 20), new MeshBasicMaterial({ color: L.skin.clone().multiplyScalar(0.45), transparent: true, opacity: 0, depthWrite: false }));
      shin.add(pit);
      for (const g of [thigh, shin, foot]) { this.shadow(g); this.group.add(g); }
      pit.castShadow = false;
      const part: Part = side === 1 ? 'shinL' : 'shinR';
      this.proxies.push(
        proxy(new CapsuleGeometry(0.082, THIGH - 0.03, 4, 10).translate(0, -THIGH / 2, 0), 'thigh', thigh),
        proxy(new CapsuleGeometry(0.054, SHIN - 0.05, 4, 10).translate(0, -SHIN / 2, 0), part, shin),
        proxy(new SphereGeometry(1, 10, 8).scale(0.05, 0.05, 0.1).translate(0, -0.04, 0.05), part, foot),
      );
      this.legs.push({ side, thigh, shin, foot, now: v(side * 0.1, -0.75, -0.05), goal: v(side * 0.1, -0.75, -0.05), pole: v(0, 0.1, 1), pit, pitT: 0 });
    }
  }

  /** Ginger tabby over cream: amount of ginger, and the phase of the stripes. */
  private tabby(c: Color, ginger: number, phase: number) {
    c.lerp(this.look.ginger, ginger); c.lerp(this.look.ginger.clone().multiplyScalar(0.68), ginger * 0.75 * smooth(0.45, 0.8, Math.sin(phase)));
  }

  private tail: { mesh: Mesh; side: number; pts: Vector3[] } | null = null;
  private buildTail() {
    const R = 22, S = 10, idx: number[] = [], col: number[] = [], c = new Color(), g = new BufferGeometry();
    for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) { c.copy(this.look.skin); this.tabby(c, smooth(0.86, 0.78, i / R), i * 1.35); col.push(c.r, c.g, c.b); }
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + ((j + 1) % S); idx.push(a, a + S, b, b, a + S, b + S); }
    g.setAttribute('position', new BufferAttribute(new Float32Array((R + 1) * S * 3), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx);
    const m = new Mesh(g, skinMaterial(this.look)); (m.material as MeshStandardMaterial).side = 2; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.group.add(m); this.tail = { mesh: m, side: 1, pts: [] };
  }
  /** The tail leaves the base of the spine, crosses the mattress on the side his back faces, and curls up at the tip. */
  private placeTail() {
    const T = this.tail; if (!T) return;
    const want = Math.abs(this.roll) > 0.3 ? -Math.sign(this.roll) : 1; T.side += (want - T.side) * 0.12;
    const s = T.side, t = this.t, sw = this.dead ? 0 : Math.sin(t * 1.7) * 0.035 + this.swish * Math.sin(t * 11) * 0.07, lat = Math.abs(this.roll), floor = MATTRESS + 0.046, h = this.hips.position;
    const base = this.hips.localToWorld(v(0, -0.045, -0.07)), P = [base, v(lerp(h.x + s * 0.11, base.x + s * 0.07, lat), lerp(floor, base.y - 0.05, lat * 0.6), h.z + 0.11), v(h.x + s * 0.27, floor, h.z + 0.24), v(h.x + s * (0.315 + sw * 0.4), floor + 0.004, h.z + 0.4), v(h.x + s * (0.27 + sw), floor + 0.035, h.z + 0.52), v(h.x + s * (0.31 + sw * 1.9), floor + 0.1 + Math.abs(sw) * 0.3, h.z + 0.56)];
    const n = P.length - 1, R = 22, S = 10, pos = T.mesh.geometry.getAttribute('position'), at = (u: number) => { const f = clamp(u, 0, 0.9999) * n, i = Math.floor(f), w = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)], q = (k: 'x' | 'y' | 'z') => 0.5 * (2 * b[k] + (c[k] - a[k]) * w + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * w * w + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * w * w * w); return v(q('x'), q('y'), q('z')); };
    for (let i = 0; i <= R; i++) {
      const u = i / R, p = at(u), d = at(u + 0.02).sub(at(u - 0.02)).normalize(), a = v(0, 1, 0).cross(d); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); const b = d.clone().cross(a), r = i === R ? 0.002 : (0.03 + 0.024 * smooth(0, 0.6, u)) * Math.sqrt(1 - Math.max(0, (u - 0.88) / 0.125) ** 2);
      for (let j = 0; j < S; j++) { const q = (j / S) * Math.PI * 2, rr = r * (1 + (j % 2) * 0.07); pos.setXYZ(i * S + j, p.x + (a.x * Math.cos(q) + b.x * Math.sin(q)) * rr, Math.max(MATTRESS - 0.004, p.y + (a.y * Math.cos(q) + b.y * Math.sin(q)) * rr), p.z + (a.z * Math.cos(q) + b.z * Math.sin(q)) * rr); }
    }
    pos.needsUpdate = true; T.mesh.geometry.computeVertexNormals();
  }

  private buildNaevi() {
    const pts: [number, number, number][] = [[-0.075, 0.475, 0.012], [0.05, 0.492, 0.009], [0.098, 0.44, 0.011], [-0.03, 0.42, 0.008], [-0.115, 0.425, 0.009]];
    const mat = new MeshBasicMaterial({ color: '#C2303A', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const [x, y, s] of pts) {
      const p: number[] = []; const N = 9;
      for (let i = 0; i < N; i++) { const a = (i / N) * 6.283 + (i % 2) * 0.2, r = s * (0.75 + 0.35 * ((i * 7) % 3) / 2), w = 0.16; p.push(Math.cos(a - w) * s * 0.2, Math.sin(a - w) * s * 0.2, 0, Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r, 0, Math.cos(a + w) * s * 0.2, Math.sin(a + w) * s * 0.2, 0); }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); (mat as MeshBasicMaterial).side = 2;
      const o = new Group(); o.add(new Mesh(g, mat), new Mesh(new CircleGeometry(s * 0.3, 12), mat));
      const at = this.front(x, y), n = this.normal(at); o.quaternion.setFromUnitVectors(v(0, 0, 1), n);
      this.chest.add(o); this.naevi.push({ m: o, p: at.setY(at.y - CHEST), n });
    }
  }

  private front(x: number, y: number, dir = 1) { const t = march(this.sdf, x, y, 0.45 * dir, 0, 0, -dir, 0.45); return v(x, y, (0.45 - t) * dir); }
  private around(y: number, deg: number, side: number) { const a = (deg * Math.PI) / 180, dx = Math.sin(a) * side, dz = Math.cos(a); const t = march(this.sdf, dx * 0.45, y, dz * 0.45, -dx, 0, -dz, 0.44); return v(dx * (0.45 - t), y, dz * (0.45 - t)); }
  private normal(p: Vector3) { const f = this.sdf, e = 0.004; return v(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize(); }

  private buildTorsoProxies() {
    const cut = (lo: number, hi: number, bone: Bone, restY: number) => {
      const g = mesh((x, y, z) => Math.max(this.sdf(x, y, z), lo - y, y - hi), [-0.26, lo - 0.05, -0.2], [0.26, hi + 0.05, 0.26], 0.0185).translate(0, -restY, 0);
      this.proxies.push(proxy(g, 'torso', bone, restY));
    };
    cut(-0.12, 0.13, this.hips, 0); cut(0.1, 0.3, this.waist, WAIST); cut(0.27, 0.66, this.chest, CHEST);
    this.proxies.push(proxy(new SphereGeometry(1, 20, 16).scale(0.128, 0.152, 0.132), 'head', this.head.group));
  }

  private buildAnchors() {
    const A = this.anchors, put = (t: Target, part: Part, r: number, ...p: Vector3[]) => { A[t] = p.map((q) => ({ part, p: q, r })); };
    const T = (t: Target, r: number, ...p: Vector3[]) => put(t, 'torso', r, ...p);
    T('aortic', 0.045, this.front(-0.034, 0.462)); T('pulmonary', 0.045, this.front(0.034, 0.462));
    T('parasternal', 0.04, this.front(0.03, 0.402)); T('tricuspid', 0.045, this.front(0.026, 0.342)); T('mitral', 0.05, this.front(0.1, 0.312));
    T('antUpperR', 0.055, this.front(-0.105, 0.452)); T('antUpperL', 0.055, this.front(0.105, 0.452));
    T('antLowerR', 0.058, this.front(-0.088, 0.345)); T('antLowerL', 0.05, this.front(0.1, 0.38));
    T('axillaR', 0.055, this.around(0.375, 62, -1)); T('axillaL', 0.055, this.around(0.375, 62, 1));
    const bk = (x: number, y: number) => this.front(x, y, -1);
    T('postUpperR', 0.058, bk(-0.075, 0.478)); T('postUpperL', 0.058, bk(0.075, 0.478));
    T('postMidR', 0.055, bk(-0.082, 0.385)); T('postMidL', 0.055, bk(0.082, 0.385));
    T('postBaseR', 0.055, bk(-0.082, 0.292)); T('postBaseL', 0.055, bk(0.082, 0.292));
    T('sacrum', 0.065, bk(0, 0.062));
    const lum = 0.092 - this.look.curves * 0.013, col = 0.084, rows = [0.232, 0.145, 0.058];
    T('rhc', 0.052, this.front(-col, rows[0])); T('epigastric', 0.05, this.front(0, rows[0] + 0.006)); T('lhc', 0.052, this.front(col, rows[0]));
    T('lumbarR', 0.05, this.front(-lum, rows[1] - 0.008)); T('umbilical', 0.05, this.front(0, rows[1])); T('lumbarL', 0.05, this.front(lum, rows[1] - 0.008));
    T('rif', 0.052, this.front(-col, rows[2])); T('suprapubic', 0.05, this.front(0, rows[2] - 0.004)); T('lif', 0.052, this.front(col, rows[2]));
    T('renalR', 0.034, this.front(-0.046, 0.189)); T('renalL', 0.034, this.front(0.046, 0.189));
    const fl = 74 - this.look.distended * 24;
    T('flankR', 0.05, this.around(0.14, fl, -1)); T('flankL', 0.05, this.around(0.14, fl, 1));
    T('trachea', 0.03, this.front(0, 0.566)); T('carotidR', 0.028, this.around(0.603, 48, -1)); T('carotidL', 0.028, this.around(0.603, 48, 1));
    T('neck', 0.05, this.around(0.6, 62, -1), this.around(0.6, 62, 1)); 
    T('chest', 1, this.front(0, 0.41)); T('abdomen', 1, this.front(0, 0.145)); T('back', 1, bk(0, 0.38)); T('gown', 1, this.front(0, 0.26));
    const hz = (x: number, y: number) => v(x, y, 0.12);
    put('eyes', 'head', 0.036, v(-0.047, 0.012, 0.12), v(0.047, 0.012, 0.12)); put('mouth', 'head', 0.04, hz(0, -0.085));
    put('parotidR', 'head', 0.044, v(-0.094, -0.06, 0.05)); put('parotidL', 'head', 0.044, v(0.094, -0.06, 0.05)); put('face', 'head', 1, v(0, 0.078, 0.108));
    const w = v(0, -FORE + 0.012, 0.024);
    put('wristR', 'foreR', 0.075, w); put('wristL', 'foreL', 0.075, w.clone());
    A.hands = [{ part: 'handR', p: v(0, -0.085, 0), r: 1 }, { part: 'handL', p: v(0, -0.085, 0), r: 1 }];
    put('shinR', 'shinR', 1, v(0, -0.2, 0.045)); put('shinL', 'shinL', 1, v(0, -0.2, 0.045));
    A.handrub = [];
  }

  /** Which target does a point on this body part belong to, for this tool? */
  classify(part: Part, p: Vector3, tool: Exclude<Tool, 'move'>, covered: boolean): Target | null {
    const near = (list: Target[]): Target | null => {
      let best: Target | null = null, bd = 1;
      for (const t of list) for (const a of this.anchors[t]) { const d = p.distanceTo(a.p) / a.r; const s = p.distanceTo(a.p); if (d < 1 && (best === null || s < bd)) { bd = s; best = t; } }
      return best;
    };
    const R = part.endsWith('R');
    switch (part) {
      case 'torso': {
        if (p.y > 0.55 || (p.y > 0.53 && p.z > 0.02 && Math.abs(p.x) < 0.045)) return tool === 'look' ? 'neck' : near(['trachea', 'carotidR', 'carotidL']) ?? 'neck';
        if (covered && tool === 'hand') return 'gown';
        const back = p.z < -0.045;
        if (tool === 'look') return back ? (p.y < 0.13 ? 'sacrum' : 'back') : p.y > 0.272 ? 'chest' : 'abdomen';
        const hit = back
          ? near(['postUpperR', 'postUpperL', 'postMidR', 'postMidL', 'postBaseR', 'postBaseL', 'sacrum', 'flankR', 'flankL'])
          : near(['aortic', 'pulmonary', 'tricuspid', 'mitral', 'parasternal', 'antUpperR', 'antUpperL', 'antLowerR', 'antLowerL', 'axillaR', 'axillaL', 'rhc', 'epigastric', 'lhc', 'lumbarR', 'umbilical', 'lumbarL', 'rif', 'suprapubic', 'lif', 'renalR', 'renalL', 'flankR', 'flankL']);
        return hit ?? (back ? 'back' : p.y > 0.272 ? 'chest' : 'abdomen');
      }
      case 'head': return near(['eyes', 'mouth', 'parotidR', 'parotidL']) ?? 'face';
      case 'foreR': case 'foreL': { const d = Math.abs(p.y + FORE); return tool === 'look' ? (d < 0.12 ? 'hands' : null) : d < 0.1 ? (R ? 'wristR' : 'wristL') : null; }
      case 'handR': case 'handL': return tool !== 'look' && p.y > -0.045 ? (R ? 'wristR' : 'wristL') : 'hands';
      case 'shinR': return 'shinR';
      case 'shinL': return 'shinL';
      case 'arm': return covered && tool === 'hand' ? 'gown' : null;
      default: return null;
    }
  }

  /** Rest-frame point -> world, following the nearest spine bone. */
  restToWorld(p: Vector3, out = v(0, 0, 0)): Vector3 {
    const [b, y] = p.y > 0.29 ? [this.chest, CHEST] as const : p.y > 0.12 ? [this.waist, WAIST] as const : [this.hips, 0] as const;
    return b.localToWorld(out.set(p.x, p.y - y, p.z));
  }
  partToWorld(a: Anchor, out = v(0, 0, 0)): Vector3 {
    if (a.part === 'torso') return this.restToWorld(a.p, out);
    const i = a.part.endsWith('L') ? 1 : 0;
    const o = a.part === 'head' ? this.head.group : a.part.startsWith('fore') ? this.arms[i].fore : a.part.startsWith('hand') ? this.arms[i].hand : this.legs[i].shin;
    return o.localToWorld(out.copy(a.p));
  }
  /** Outward surface direction of an anchor, in world space. */
  anchorNormal(a: Anchor): Vector3 {
    const q = new Quaternion();
    if (a.part === 'torso') { (a.p.y > 0.29 ? this.chest : a.p.y > 0.12 ? this.waist : this.hips).getWorldQuaternion(q); return this.normal(a.p).applyQuaternion(q); }
    return v(0, 0, 1);
  }
  /** Where the hands are heading (steady: ignores lifting and flapping), as wrist and fingertip points. */
  handGoals(): Vector3[] {
    return this.arms.flatMap((a) => [a.goal.w.clone(), a.goal.w.clone().addScaledVector(a.goal.f.clone().normalize(), 0.17), a.goal.w.clone().addScaledVector(a.goal.f.clone().normalize(), -0.07)])
      .map((q) => this.chest.localToWorld(q.setY(q.y - CHEST)));
  }
  legFrame(): Vector3[] { return this.legs.flatMap((l) => [v(-0.05, 0.02, 0.05), v(0.05, 0.02, 0.05), v(-0.05, -SHIN - 0.05, 0.1), v(0.05, -SHIN - 0.05, 0.1)].map((q) => l.shin.localToWorld(q))); }
  get headWorld() { return this.head.group.getWorldPosition(v(0, 0, 0)); }

  setArm(m: ArmMode) {
    this.arm = m;
    const lat = this.goalRoll;
    for (const a of this.arms) {
      const s = a.side, g = a.goal, D = this.look.distended;
      if (m === 'rest') { g.w.set(s * 0.272, 0.07, -0.055); g.f.set(s * 0.08, -1, 0.02); g.p.set(-s * 0.75, 0, 0.55); g.e.set(s, 0, -0.7); }
      else if (m === 'clear') { g.w.set(s * 0.375, 0.13, -0.06); g.f.set(s * 0.25, -1, 0.02); g.p.set(-s * 0.2, 0, 1); g.e.set(s, 0.3, -0.5); }
      else if (m === 'offer') {
        // Turned so the palm (or the nails) faces someone looking down from the foot end, whatever the backrest angle.
        const a = ((this.goalSit ? 90 : this.goalBack) * Math.PI) / 180 - Math.PI / 2, k = this.palmsDown ? -1 : 1;
        g.w.set(s * 0.1, lerp(0.36, 0.27, clamp(this.goalBack / 45, 0, 1)), 0.335 + D * 0.03);
        g.f.set(s * 0.1, -0.6, 0.78).applyAxisAngle(X, -a); g.p.set(0, 0.78 * k, 0.6 * k).applyAxisAngle(X, -a); g.e.set(s, -0.5, -0.3);
      }
      else if (m === 'out') { g.w.set(s * 0.135, 0.44, 0.455); g.f.set(s * 0.05, 0.93, 0.36); g.p.set(0, -0.36, 0.93); g.e.set(s, -0.7, 0); }
      else if (m === 'hug') { g.w.set(s * 0.045, s < 0 ? 0.2 : 0.125, 0.292 + D * 0.03); g.f.set(-s, 0.1, 0.08); g.p.set(0, 0, -1); g.e.set(s, -0.4, 0.1); }
      else {
        const down = Math.sign(lat) === s;
        if (down) { g.w.set(s * 0.255, 0.7, 0.13); g.f.set(-s * 0.55, 0.8, 0.12); g.p.set(-s, 0.1, 0); g.e.set(s * 0.3, 0.1, 1); }
        else { g.w.set(s * 0.02, 0.6, 0.27); g.f.set(-s * 0.75, 0.6, -0.1); g.p.set(-s * 0.7, -0.2, -0.5); g.e.set(s * 0.5, 0.75, 0.3); }
      }
    }
  }
  setLegs() {
    const r = this.goalRoll, semi = clamp(this.goalBack / 45, 0, 1);
    for (const l of this.legs) {
      const upper = r !== 0 && Math.sign(r) !== l.side;
      if (r) l.goal.set(l.side * 0.075, upper ? -0.46 : -0.6, upper ? 0.16 : 0.06);
      else l.goal.set(l.side * 0.11, lerp(-0.745, -0.725, semi), -0.062);
    }
  }

  setReaction(r: Reaction, sec = 1.4) { this.react = r; this.reactT = sec; }
  get reaction() { return this.react; }
  jolt() { this.hop = 1; }
  pit(side: 'R' | 'L', p: Vector3) { const l = this.legs[side === 'L' ? 1 : 0]; l.shin.worldToLocal(l.pit.position.copy(p)); l.pit.position.z = Math.max(0.03, Math.sqrt(Math.max(0, 0.0028 - l.pit.position.x ** 2))) + 0.004; l.pitT = 5; }

  /** Jump straight to the goal pose. */
  snap() { this.back = this.goalBack; this.sit = this.goalSit; this.roll = this.goalRoll; for (const a of this.arms) { a.now.w.copy(a.goal.w); a.now.f.copy(a.goal.f); a.now.p.copy(a.goal.p); a.now.e.copy(a.goal.e); } for (const l of this.legs) l.now.copy(l.goal); this.place(); }

  private place() {
    const ang = ((lerp(this.back, 66, this.sit)) * Math.PI) / 180, phi = this.roll * 1.16, ar = Math.abs(this.roll);
    const rollQ = new Quaternion().setFromAxisAngle(Y, phi);
    this.hips.quaternion.setFromAxisAngle(X, -Math.PI / 2 + ang).multiply(rollQ);
    this.limbFrame.setFromAxisAngle(X, -Math.PI / 2).multiply(rollQ);
    this.hips.position.set(-this.roll * 0.05, HIP_Y + ar * 0.052 + this.hopY(), 0.02);
    this.waist.rotation.x = this.sit * 0.2; this.chest.rotation.x = this.sit * 0.22;
    this.hug.visible = this.sit > 0.35 && !this.dead; this.hug.scale.setScalar(smooth(0.3, 0.8, this.sit) || 0.001);
    this.group.updateMatrixWorld(true);
    const cq = this.chest.getWorldQuaternion(new Quaternion());
    const flap = this.look.flap && this.arm === 'out' ? Math.max(0, Math.sin(this.t * 5.2)) ** 6 * 0.95 + Math.sin(this.t * 23) * 0.04 : 0;
    for (const a of this.arms) {
      const s = this.chest.localToWorld(v((SHOULDER.x + this.look.shoulder) * a.side, SHOULDER.y - CHEST, SHOULDER.z));
      const fx = a.side > 0 ? this.flexArm : 0; // the arm away from the student, so nothing is ever in the way
      const target = this.chest.localToWorld(v(lerp(a.now.w.x, a.side * 0.335, fx), lerp(a.now.w.y, 0.66, fx) - CHEST, lerp(a.now.w.z, 0.1, fx)));
      if (this.lift.side === a.side) target.y += this.lift.amount;
      const pole = a.now.e.clone().applyQuaternion(cq), pal = a.now.p.clone().applyQuaternion(cq), fin = a.now.f.clone().applyQuaternion(cq);
      if (fx > 0.01) { pole.lerp(v(a.side, -0.25, 0.1).applyQuaternion(cq), fx); fin.lerp(v(-a.side * 0.8, 0.5, 0).applyQuaternion(cq), fx); pal.lerp(v(-a.side * 0.3, -1, 0).applyQuaternion(cq), fx); }
      if (flap) { const f0 = fin.clone(); fin.multiplyScalar(Math.cos(flap)).addScaledVector(pal, Math.sin(flap)); pal.multiplyScalar(Math.cos(flap)).addScaledVector(f0, -Math.sin(flap)); }
      const { mid, end } = joint(s, target, UPPER, FORE, pole);
      aim(a.upper, s, mid.clone().sub(s), pole.clone().negate());
      aim(a.fore, mid, end.clone().sub(mid), pal);
      aim(a.hand, end, fin, pal); a.wrist.copy(end);
    }
    const pelvis = this.hips.quaternion.clone().slerp(this.limbFrame, 0.5);
    for (const l of this.legs) {
      const h = v(HIP.x * l.side, HIP.y, HIP.z).applyQuaternion(pelvis).add(this.hips.position);
      const t = l.now.clone().applyQuaternion(this.limbFrame).add(this.hips.position);
      const pole = l.pole.clone().applyQuaternion(this.limbFrame), { mid, end } = joint(h, t, THIGH, SHIN, pole);
      aim(l.thigh, h, mid.clone().sub(h), pole); aim(l.shin, mid, end.clone().sub(mid), pole);
      l.foot.position.copy(end); l.foot.quaternion.copy(this.limbFrame).multiply(new Quaternion().setFromAxisAngle(X, 0.3 + (this.dead ? 0 : this.toes * Math.sin(this.t * 9 + l.side)))).multiply(new Quaternion().setFromAxisAngle(Y, l.side * 0.22));
    }
    this.placeTail();
    this.group.updateMatrixWorld(true);
  }
  private hopY() { return this.hop > 0 ? Math.sin((1 - this.hop) * Math.PI) * 0.09 : 0; }

  // Small habits, played only while nobody is touching him.
  private flexArm = 0; private toes = 0; private swish = 0; private flip = 0; private habit = ''; private habitT = 0; private nextHabit = 5; private winkT = 0;
  private habits(dt: number, idle: number) {
    const who = this.look.who, quiet = idle > 3.5 && !this.react && !this.dead && !this.reduced && this.breathMode === 'normal';
    this.habitT = Math.max(0, this.habitT - dt); if (!quiet || this.habitT <= 0) { this.habit = ''; }
    if (quiet && !this.habit && (this.nextHabit -= dt) <= 0) {
      const all = { regular: ['brow', 'toes', 'brow', 'tilt'], vivian: ['flip', 'brow', 'toes', 'brow'], marcus: ['pecs', 'arm', 'brow', 'pecs'], mochi: ['ear', 'tail', 'ear', 'toes'] }[who], n = Math.floor(this.t * 7.3) % all.length;
      this.habit = all[n]; if (this.habit === 'arm' && (this.arm !== 'rest' || Math.abs(this.goalRoll) > 0.1)) this.habit = 'pecs';
      this.habitT = this.habit === 'arm' ? 2.2 : this.habit === 'flip' ? 0.9 : 1.6; this.nextHabit = 3.5 + ((this.t * 13.7) % 4); this.head.twitchSide = n % 2 ? 1 : -1;
    }
    const h = this.habit, go = (now: number, on: boolean, sp = 6) => now + ((on ? 1 : 0) - now) * (1 - Math.exp(-dt * sp)), hd = this.head;
    this.flexArm = go(this.flexArm, h === 'arm'); this.toes = go(this.toes, h === 'toes') * (h === 'toes' ? 1 : 0.98); if (this.toes < 0.01) this.toes = 0; this.swish = go(this.swish, h === 'tail' || this.react === 'happy'); hd.sass = go(hd.sass, h === 'brow' || h === 'arm', 9);
    this.flip = h === 'flip' ? this.habitT / 0.9 : 0; hd.twitch = h === 'ear' ? this.habitT / 1.6 : 0;
    hd.earMood += ((this.dead || this.react === 'wince' || this.react === 'shiver' ? -1 : this.react === 'shock' || this.react === 'happy' ? 1 : 0) - hd.earMood) * (1 - Math.exp(-dt * 10));
    const m = this.body.morphTargetInfluences!; if (m.length > 2) { const p = h === 'pecs' ? Math.sin(t2(this.habitT) * 15) : 0; m[1] = Math.max(0, p); m[2] = Math.max(0, -p); }
    this.winkT = Math.max(0, this.winkT - dt); hd.wink = this.winkT > 0 ? Math.sin(clamp(this.winkT / 0.45, 0, 1) * Math.PI) ** 0.5 : 0;
  }
  /** A friendly wink, now and then, while talking. */
  wink() { if (!this.dead) this.winkT = 0.45; }

  update(dt: number, talking: number, pointer: Vector3 | null, idle: number) {
    this.t += dt; const t = this.t, k = 1 - Math.exp(-dt * this.stiff), ka = 1 - Math.exp(-dt * 6);
    this.back += (this.goalBack - this.back) * k; this.sit += (this.goalSit - this.sit) * k; this.roll += (this.goalRoll - this.roll) * k;
    for (const a of this.arms) { a.now.w.lerp(a.goal.w, ka); a.now.f.lerp(a.goal.f, ka); a.now.p.lerp(a.goal.p, ka); a.now.e.lerp(a.goal.e, ka); }
    for (const l of this.legs) { l.now.lerp(l.goal, ka); l.pitT = Math.max(0, l.pitT - dt); (l.pit.material as MeshBasicMaterial).opacity = 0.55 * clamp(l.pitT, 0, 1); l.pit.visible = l.pitT > 0; }
    this.hop = Math.max(0, this.hop - dt * 2.6);

    this.habits(dt, idle);

    // Breathing
    const deep = this.breathMode === 'deep', rate = deep ? 0.24 : this.rr / 60;
    this.phase += dt * rate * Math.PI * 2;
    const wave = Math.sin(this.phase);
    const want = this.dead ? -0.2 : this.breathMode === 'in' ? 1.15 : this.breathMode === 'out' ? -0.45 : deep ? 0.45 + wave * 0.75 : 0.18 + wave * 0.3;
    this.breath += (want - this.breath) * (1 - Math.exp(-dt * 7));
    this.gownOff += (this.goalGown - this.gownOff) * (1 - Math.exp(-dt * 7));
    if (Math.abs(this.goalGown - this.gownOff) < 0.004) this.gownOff = this.goalGown;
    for (const m of [this.body, this.gown]) m.morphTargetInfluences![0] = this.breath;
    this.gown.morphTargetInfluences![1] = this.gownOff; this.gown.visible = this.gownOff < 0.97; this.body.castShadow = this.gownOff > 0.3;
    for (const a of this.arms) { a.sleeve.visible = this.gownOff < 0.9; a.sleeve.scale.set(1, 1 - this.gownOff * 0.8, 1); }
    for (const n of this.naevi) n.m.position.copy(n.p).addScaledVector(n.n, 0.0012 + this.breath * 0.0105);

    // Face
    const who = this.look.who, f: Expression = { ...CALM, ...(who === 'vivian' ? { lid: 0.36, browY: 0.2, smile: 0.75 } : who === 'marcus' ? { lid: 0.42, browTilt: 0.12, browY: -0.15, smile: 0.55 } : who === 'mochi' ? { lid: 0.1, smile: 0.9 } : { lid: 0.2, smile: 0.7, browY: 0.1 }) };
    if (this.reactT > 0) { this.reactT -= dt; if (this.reactT <= 0) this.react = null; }
    let shake = 0, talk = talking > 0 ? 0.35 + 0.35 * Math.sin(t * 19) * Math.sin(t * 7.3) : 0;
    if (deep || this.breathMode === 'in') { f.open = deep ? 0.35 : 0.1; f.smile = 0.05; f.wide = 0.8; }
    if (idle > 14 && !this.react) { f.smile *= 0.35; f.lid = Math.max(f.lid, 0.34); f.browTilt = -0.15; }
    switch (this.react) {
      case 'wince': Object.assign(f, { lid: 0.86, browY: -0.7, browTilt: 1, smile: -0.9, open: 0.4, wide: 1.2, cheek: 1 }); shake = 0.0012; break;
      case 'relief': Object.assign(f, { lid: 0.62, browY: 0.2, browTilt: -0.5, smile: 0.7 }); break;
      case 'giggle': Object.assign(f, { lid: 0.74, browY: 0.7, browTilt: -0.3, smile: 1.1, open: 0.55 + 0.25 * Math.sin(t * 22), wide: 1.15, cheek: 1 }); shake = 0.0025; if (this.look.cat) { Object.assign(f, { lid: 0.94, open: 0.05, smile: 1.25 }); shake = 0.0011; } break; // Mochi purrs instead
      case 'sigh': Object.assign(f, { lid: 0.5, browY: 0.1, browTilt: -0.6, smile: -0.35, open: 0.22, wide: 0.7 }); break;
      case 'shiver': Object.assign(f, { lid: 0.3, browY: 0.1, browTilt: -0.9, smile: -0.4, open: 0.12 + 0.1 * Math.sin(t * 40), wide: 1.1 }); shake = 0.0024; break;
      case 'happy': Object.assign(f, { lid: 0.2, browY: 0.6, smile: 1.15, open: 0.3, wide: 1.15, cheek: 0.6 }); break;
      case 'shock': Object.assign(f, { lid: -0.15, browY: 1.3, browTilt: -0.4, smile: 0, open: 0.8, wide: 0.6 }); break;
      case 'talk': talk = 0.35 + 0.35 * Math.sin(t * 19) * Math.sin(t * 7.3); break;
    }
    this.head.goal = f; this.head.dead = this.dead ? 1 : 0;
    this.blinkAt -= dt; if (this.blinkAt < -0.15) this.blinkAt = 1.8 + ((t * 7919) % 3.4);
    this.head.blink = this.blinkAt < 0 ? Math.sin(clamp(-this.blinkAt / 0.15, 0, 1) * Math.PI) : 0;
    let gx = Math.sin(t * 0.31) * 0.12, gy = Math.sin(t * 0.23) * 0.05;
    if (pointer) { const d = this.head.group.worldToLocal(pointer.clone()); const l = d.length() || 1; gx = clamp(Math.atan2(d.x, Math.max(0.12, d.z)), -0.42, 0.42); gy = clamp(-d.y / l * 0.5, -0.34, 0.34); }
    const kg = 1 - Math.exp(-dt * 9), hd = this.head;
    hd.gaze.x += (gx - hd.gaze.x) * kg; hd.gaze.y += (gy - hd.gaze.y) * kg;
    hd.update(dt, this.dead ? 0 : Math.max(0, talk));
    const lat = this.roll;
    this.neck.rotation.set(-0.02 - this.sit * 0.36 + clamp(hd.gaze.y, -0.1, 0.12) * 0.35, hd.gaze.x * 0.22 - Math.sin(this.flip * Math.PI * 2) * 0.32, lat * 0.12 + (this.dead ? 0.16 : 0) + Math.sin(this.flip * Math.PI) * 0.16 + (this.habit === 'tilt' ? Math.sin(clamp(this.habitT / 1.6, 0, 1) * Math.PI) * 0.12 : 0));
    this.group.position.x = this.reduced ? 0 : Math.sin(t * 47) * shake;
    this.place();
  }

  dispose() { this.group.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); for (const x of Array.isArray(m.material) ? m.material : [m.material]) if (x !== invisible) x.dispose(); } }); this.body.skeleton.dispose(); }
}
