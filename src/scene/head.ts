/** The head: skull, hair, eyes with lids, brows and a morphing mouth. Everything he feels shows here. */
import { BufferAttribute, BufferGeometry, CapsuleGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { cap, clamp, ell, lerp, march, mesh, smax, smin, smooth, type Sdf } from './sdf';
import type { Look } from './look';
import { PLAIN, type FaceExtra } from './acts';

export interface Expression { lid: number; browY: number; browTilt: number; smile: number; open: number; wide: number; cheek: number }
export const CALM: Expression = { lid: 0.25, browY: 0, browTilt: 0, smile: 0.6, open: 0, wide: 1, cheek: 0 };

export const EYE = new Vector3(0.047, 0.012, 0.0935);
const MOUTH_Y = -0.083;

/** A broad, soft cat head: cheek tufts, two muzzle puffs, a small chin. Same size as the others so every target sits where it should. */
const catSdf: Sdf = (x, y, z) => {
  const ax = Math.abs(x);
  let d = ell(x, y, z, 0, 0.02, -0.01, 0.137, 0.125, 0.125);
  d = smin(d, ell(ax, y, z, 0.07, -0.048, 0.022, 0.07, 0.056, 0.066), 0.05);
  // Three soft points of fluff on each cheek, sweeping outward.
  d = smin(d, cap(ax, y, z, 0.1, -0.012, 0.008, 0.166, -0.016, -0.006, 0.027, 0.006), 0.022);
  d = smin(d, cap(ax, y, z, 0.1, -0.044, 0.01, 0.17, -0.058, -0.004, 0.028, 0.006), 0.022);
  d = smin(d, cap(ax, y, z, 0.092, -0.074, 0.01, 0.146, -0.1, -0.002, 0.026, 0.006), 0.022);
  for (let i = -1; i <= 1; i++) d = smin(d, cap(x, y, z, i * 0.014, 0.125, 0.03, i * 0.032, 0.166 - Math.abs(i) * 0.012, 0.05, 0.016, 0.005), 0.014);
  d = smin(d, ell(ax, y, z, 0.024, -0.06, 0.113, 0.034, 0.027, 0.031), 0.01);
  return smin(d, ell(x, y, z, 0, -0.094, 0.08, 0.026, 0.017, 0.027), 0.025);
};

/** The manikin's head: a plain egg on a neck. */
const eggSdf: Sdf = (x, y, z) => smin(ell(x, y, z, 0, 0.012, -0.004, 0.102, 0.142, 0.116), cap(x, y, z, 0, -0.08, -0.015, 0, -0.17, -0.02, 0.055, 0.056), 0.05);
export const headSdf = (l: Pick<Look, 'cat' | 'jaw' | 'nose' | 'chin'> & { blank?: boolean }): Sdf => l.blank ? eggSdf : l.cat ? catSdf : (x, y, z) => {
  const ax = Math.abs(x), jaw = l.jaw, n = l.nose, ch = l.chin;
  let d = ell(x, y, z, 0, 0.028, -0.01, 0.12, 0.127, 0.125);
  d = smin(d, ell(x, y, z, 0, -0.06, 0.018, 0.092 + jaw * 0.009, 0.088 + jaw * 0.003, 0.092), 0.06);
  d = smin(d, ell(ax, y, z, 0.056 + jaw * 0.004, -0.045, 0.072, 0.038 + jaw * 0.004, 0.036, 0.033), 0.04);
  d = smin(d, ell(x, y, z, 0, -0.126 - ch * 0.003, 0.066 + ch * 0.004, 0.036 + ch * 0.007, 0.024 + ch * 0.002, 0.032), 0.035);
  if (ch > 0) {
    d = smin(d, ell(ax, y, z, 0.068, -0.09, 0.016, 0.026, 0.032, 0.044), 0.026);      // jaw corners
    d = smin(d, ell(ax, y, z, 0.079, -0.018, 0.062, 0.028, 0.014, 0.034), 0.022);      // cheekbones
    d = smax(d, -ell(ax, y, z, 0.119, -0.062, 0.082, 0.026, 0.026, 0.036), 0.045);       // and a soft hollow below them
    d = smin(d, cap(x, y, z, 0, -0.09, -0.02, 0, -0.17, -0.03, 0.066, 0.066), 0.022);  // runs into the neck without a seam
  }
  d = smin(d, cap(x, y, z, 0, 0.01, 0.112, 0, -0.03, 0.13 - (1 - n) * 0.008, 0.01 * n, 0.019 * n), 0.02);
  d = smin(d, ell(ax, y, z, 0.013 * n, -0.036, 0.122, 0.012 * n, 0.011 * n, 0.013), 0.012);
  const ear = smax(ell(ax, y, z, 0.124, -0.008, -0.012, 0.016, 0.035, 0.026), -ell(ax, y, z, 0.139, -0.006, -0.004, 0.012, 0.022, 0.015), 0.008);
  return smin(d, ear, 0.012);
};

/** Big glossy waves: a side-parted crown, a sweep over one temple, and locks that fall behind the ears, clear of neck and chest. */
const wavesOf = (up: boolean): Sdf => (x, y, z) => {
  const ax = Math.abs(x);
  const shell = ell(x, y, z, 0, 0.04, -0.02, 0.137, 0.147, 0.142);
  const line = z - 0.05 - (y - 0.082 + x * 0.22) * 0.8 + ax * 0.12;
  let d = smax(shell, line * 0.75, 0.014);
  d = smin(d, cap(x, y, z, -0.04, 0.148, 0.058, 0.064, 0.122, 0.082, 0.024, 0.028), 0.025);
  d = smin(d, cap(x, y, z, 0.064, 0.122, 0.082, 0.126, 0.022, 0.036, 0.028, 0.022), 0.025);
  d = smin(d, cap(x, y, z, -0.045, 0.145, 0.055, -0.122, 0.04, 0.033, 0.022, 0.022), 0.025);
  const lock = (y0: number, y1: number, cx: number, cz: number, rx: number, rz: number, ph: number) => {
    const u = clamp((y - y1) / (y0 - y1), 0, 1), yy = y - lerp(y1, y0, u), w = Math.sin(y * 44 + ph) * 0.012 * (1.15 - u), taper = 0.55 + 0.45 * smooth(0, 0.3, u);
    return (Math.hypot((ax - cx - w - (1 - u) * 0.014) / (rx * taper), yy / 0.03, (z - cz - w * 0.6) / (rz * taper)) - 1) * Math.min(rx, rz) * taper * 0.75;
  };
  if (up) { // pinned up in a soft bun, so the neck and back are clear
    d = smin(d, ell(x, y, z, 0, 0.142, -0.112, 0.058, 0.052, 0.05), 0.02); d = smin(d, ell(ax, y, z, 0.07, -0.02, -0.082, 0.05, 0.05, 0.045), 0.04);
    return d + Math.sin(ax * 120 + z * 80 + Math.sin(y * 44) * 1.6) * 0.0013;
  }
  d = smin(d, lock(0.04, -0.185, 0.119, -0.03, 0.031, 0.05, 0), 0.022);
  d = smin(d, lock(0.03, -0.2, 0.074, -0.092, 0.047, 0.04, 1.4), 0.03);
  d = smin(d, lock(0.02, -0.19, 0.0, -0.104, 0.052, 0.036, 0.6), 0.03);
  return d + Math.sin(ax * 120 + z * 80 + Math.sin(y * 44) * 1.6) * 0.0013;
};
/** Thick hair combed back and to the side, short at the temples. */
export const swept: Sdf = (x, y, z) => {
  const shell = ell(x, y, z, 0, 0.034, -0.016, 0.126, 0.139, 0.135), line = z - 0.054 - (y - 0.082) * 0.8 + Math.abs(x) * 0.16;
  let d = smax(smax(shell, line * 0.75, 0.012), -(y + 0.04 - (z + 0.02) * -0.45), 0.012);
  for (let i = 0; i < 4; i++) { const a = -0.062 + i * 0.041; d = smin(d, cap(x, y, z, a, 0.128 + (i % 2) * 0.004, 0.07 - Math.abs(a + 0.01) * 0.25, a + 0.03, 0.168 - i * 0.007, -0.03, 0.026, 0.028), 0.014); }
  return d + Math.sin(x * 190 - z * 70) * 0.0009;
};

const hairSdf = (style: Look['style'], up = false): Sdf => style === 'waves' ? wavesOf(up) : style === 'swept' ? swept : (x, y, z) => {
  const shell = ell(x, y, z, 0, 0.032, -0.014, 0.129, style === 'bald' ? 0.13 : 0.14, 0.135) - (style === 'bald' ? 0.004 : 0);
  const part = style === 'side' ? x * 0.28 : 0;
  // Everything in front of this slanted surface is face.
  const hairline = style === 'bald' ? z - 0.012 - (y - 0.03) * 0.4 : z - 0.052 - (y - 0.075 - part) * 0.75 + Math.abs(x) * 0.1;
  const wave = style === 'crop' ? 0.006 : 0; // cropped hair sits closer to the skull
  const front = smax(shell + wave, hairline * 0.75, 0.014);
  const sideburn = smax(front, -(y + 0.035 - (z + 0.02) * -0.45), 0.012);
  let d = sideburn;
  if (style === 'crop') return d + Math.sin(x * 420) * Math.sin(y * 380) * 0.0004;
  if (style === 'quiff') d = smin(d, smin(cap(x, y, z, -0.05, 0.145, 0.055, 0.045, 0.158, 0.075, 0.026, 0.031), cap(x, y, z, 0.05, 0.15, 0.05, 0.075, 0.125, 0.0, 0.024, 0.022), 0.02), 0.035);
  else if (style !== 'bald') {
    d = smin(d, cap(x, y, z, -0.062, 0.128, 0.05, 0.07, 0.142 - (style === 'side' ? 0.012 : 0), 0.045, 0.022, 0.026), 0.03);
  } else d = smax(d, y - 0.05 - (0.02 - z) * 0.25, 0.022);
  return d + Math.sin(x * 210 + z * 60) * 0.0007;
};

type Depth = (x: number, y: number) => number;
const depth = (f: Sdf): Depth => (x, y) => { const t = march(f, x, y, 0.25, 0, 0, -1, 0.25); return 0.25 - t; };

class Mouth {
  readonly geo = new BufferGeometry();
  private n = 21; private zs: number[] = []; private pos: Float32Array; private look: Look;
  constructor(look: Look, Z: Depth) {
    this.look = look;
    // Layers: 0-1 dark inside, 2-3 tongue, 4-5 teeth, then two lip tubes of 6 sides.
    const n = this.n, rows = 6 + 12, col: number[] = [], idx: number[] = [];
    this.pos = new Float32Array(n * rows * 3);
    const dark = new Color('#4A1420'), teeth = new Color('#FFFDF6'), lip = look.cat ? look.lip.clone().multiplyScalar(0.5) : look.lip;
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const c = r < 2 ? dark : r < 4 ? look.tongue : r < 6 ? teeth : lip; col.push(c.r, c.g, c.b); }
    const strip = (a: number, b: number) => { for (let i = 0; i < n - 1; i++) { const p = a * n + i, q = b * n + i; idx.push(p, q, p + 1, q, q + 1, p + 1); } };
    strip(0, 1); strip(2, 3); strip(4, 5);
    for (let t = 0; t < 2; t++) for (let s = 0; s < 6; s++) strip(6 + t * 6 + s, 6 + t * 6 + ((s + 1) % 6));
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    this.geo.setIndex(idx);
    for (let j = 0; j <= 12; j++) for (let i = 0; i <= 12; i++) this.zs.push(Z(-0.054 + i * 0.009, MOUTH_Y - 0.048 + j * 0.007));
    this.set(0.35, 0, 1);
  }
  private z(x: number, y: number) {
    const u = clamp((x + 0.054) / 0.009, 0, 11.99), v = clamp((y - MOUTH_Y + 0.048) / 0.007, 0, 11.99), i = u | 0, j = v | 0, a = u - i, b = v - j, g = (p: number, q: number) => this.zs[q * 13 + p];
    return lerp(lerp(g(i, j), g(i + 1, j), a), lerp(g(i, j + 1), g(i + 1, j + 1), a), b);
  }
  /** smirk lifts one corner of the mouth. */
  set(smile: number, open: number, wide: number, smirk = 0, grin = 0) {
    const n = this.n, p = this.pos, w = 0.031 * wide;
    const put = (r: number, i: number, x: number, y: number, lift: number) => { const o = (r * n + i) * 3; p[o] = x; p[o + 1] = y; p[o + 2] = this.z(x, y) + lift; };
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1, x = u * w, bow = Math.pow(Math.max(0, 1 - u * u), 0.55);
      const base = MOUTH_Y + smile * 0.018 * (u * u - 0.45) + smirk * 0.007 * u - (this.look.cat ? 0.0065 * Math.abs(Math.sin(Math.PI * u)) * (1 - open * 0.7) - 0.004 : 0);
      const up = base + open * (0.009 + grin * 0.004) * bow, lo = base - open * (0.027 - grin * 0.004) * bow, gap = up - lo;
      put(0, i, x, up, 0.0006); put(1, i, x, lo, 0.0006);
      put(2, i, x * 0.7, lerp(lo, up, 0.42 * bow), 0.0012); put(3, i, x * 0.7, lo, 0.0012);
      put(4, i, x * 0.86, up, 0.0016); put(5, i, x * 0.86, up - Math.min(gap * (0.3 + grin * 0.62), 0.006 + grin * 0.016), 0.0016);
      const rad = 0.0027 * (1 + (this.look.lips - 1) * bow) * (0.45 + 0.55 * Math.pow(1 - Math.abs(u), 0.35));
      for (let t = 0; t < 2; t++) for (let s = 0; s < 6; s++) {
        const a = (s / 6) * Math.PI * 2;
        put(6 + t * 6 + s, i, x, (t ? lo - (this.look.lips - 1) * 0.0045 * bow : up + (this.look.lips - 1) * 0.0025 * bow * (1 - 0.5 * Math.exp(-u * u * 60))) + Math.sin(a) * rad, Math.cos(a) * rad * 0.8);
      }
    }
    this.geo.getAttribute('position').needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

export class Head {
  readonly group = new Group();
  readonly expr: Expression = { ...CALM };
  goal: Expression = { ...CALM };
  blink = 0; dead = 0;
  readonly gaze = { x: 0, y: 0 };
  private eyes: { ball: Group; upper: Mesh; lower: Mesh; brow: Mesh; cross: Group; side: number }[] = [];
  private mouth: Mouth | null = null; private tongueOut!: Mesh; private uvula!: Mesh; private skull: Mesh; private loose: Mesh | null = null; private tied: Mesh | null = null;
  /** What an act asks of the face, and how tight each pupil is (0 wide .. 1 pinpoint), right then left. */
  extra: FaceExtra = { ...PLAIN }; readonly pupil = [0.25, 0.25]; readonly pupilGoal = [0.25, 0.25]; private pupils: Mesh[] = []; private tongueAt = 0; private cry = 0; private key = ''; private Z: Depth; private ears: { g: Group; side: number }[] = []; private look: Look;
  /** earMood: -1 flat with worry .. 1 pricked. twitch: a flick of one ear. wink: 0..1, his left eye. sass: one raised brow and a half smile. */
  earMood = 0; twitch = 0; twitchSide = 1; wink = 0; sass = 0; private smirk = 0;

  constructor(look: Look, skinMat: MeshStandardMaterial) {
    this.look = look; const EYE_R = 0.0285 * look.eye;
    const sdf = headSdf(look), Z = (this.Z = depth(sdf));
    const skull = this.skull = new Mesh(mesh(sdf, [-0.19, -0.2, -0.15], [0.19, 0.19, 0.17], 0.0062, (x, y, z, c) => {
      c.copy(look.skin);
      const ax = Math.abs(x);
      if (look.cat) {
        // Ginger cap and back, cream face, three soft stripes on the brow.
        c.lerp(look.ginger, smooth(0.02, 0.055, y - Math.max(0, 0.03 - ax) * 1.6 + (0.06 - z) * 0.55));
        const dark = look.ginger.clone().multiplyScalar(0.66);
        c.lerp(dark, 0.8 * smooth(0.0075, 0.004, Math.min(ax, Math.abs(ax - 0.026))) * smooth(0.07, 0.085, y) * smooth(-0.02, 0.03, z));
        c.lerp(dark, 0.7 * smooth(0.35, 0.75, Math.sin(y * 95 + ax * 30)) * smooth(0.1, 0.118, ax) * smooth(-0.03, 0.0, y));
        c.lerp(new Color('#FFF6E6'), 0.85 * smooth(1.15, 0.85, Math.hypot((ax - 0.02) / 0.04, (y + 0.066) / 0.036)) * smooth(0.08, 0.1, z));
        c.lerp(look.pink, 0.45 * smooth(0.032, 0.008, Math.hypot(ax - 0.08, y + 0.036, (z - 0.08) * 0.6)));
        return;
      }
      c.lerp(look.blush, 0.75 * smooth(0.04, 0.008, Math.hypot(ax - 0.066, y + 0.04, (z - 0.09) * 0.7)));
      c.lerp(look.blush, 0.4 * smooth(0.022, 0.006, Math.hypot(x, y + 0.028, z - 0.146)));
      c.lerp(look.blush, 0.45 * smooth(0.118, 0.132, ax) * smooth(0.05, 0.03, Math.abs(y)));
      const beard = smooth(-0.05, -0.085, y) * smooth(0, 0.04, z);
      if (!look.lashes) c.multiplyScalar(1 - 0.05 * beard);
      if (look.stubble) { const s = smooth(-0.035, -0.075, y - ax * 0.32 + 0.012) * smooth(-0.03, 0.02, z) * (1 - 0.8 * smooth(0.034, 0.02, Math.hypot(x * 0.75, y + 0.083))); c.lerp(look.hair, 0.42 * Math.max(s, 0.8 * smooth(0.014, 0.006, Math.abs(y + 0.058)) * smooth(0.042, 0.03, ax) * smooth(0.06, 0.09, z))); }
    }), skinMat);
    this.group.add(skull);
    if (look.blank) return;
    { // cheeks that can fill with air
      const g = skull.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), d = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), leak = look.facialR && x < 0 ? 0.1 : 1, w = smooth(0.056, 0.012, Math.hypot(Math.abs(x) - 0.068, p.getY(i) + 0.066, (p.getZ(i) - 0.075) * 0.7)) * 0.021 * leak; d.set([n.getX(i) * w, n.getY(i) * w, n.getZ(i) * w], i * 3); }
      g.morphTargetsRelative = true; g.morphAttributes.position = [new BufferAttribute(d, 3)]; skull.updateMorphTargets();
    }

    const long = look.style === 'waves', hairMat = new MeshStandardMaterial({ vertexColors: true, roughness: long ? 0.36 : 0.55 });
    const shine = look.hair.clone().lerp(new Color(long ? '#C07E4E' : '#8A7768'), long ? 0.6 : 0.25);
    if (look.style !== 'none') {
      for (const up of long ? [false, true] : [false]) { const hair = new Mesh(mesh(hairSdf(look.style, up), [-0.19, long ? -0.25 : -0.12, -0.19], [0.19, 0.22, 0.14], long ? 0.0082 : 0.0078, (x, y, z, c) => {
        c.copy(look.hair); if (long || look.style === 'swept') c.lerp(shine, 0.42 * smooth(-0.6, 1, Math.sin(Math.abs(x) * 120 + z * 80 + Math.sin(y * 44) * 1.6)) + (long ? 0.35 * smooth(-0.02, -0.19, y) : 0));
      }), hairMat); hair.userData.flat = true; this.group.add(hair); if (up) { this.tied = hair; hair.visible = false; } else this.loose = hair; }
    }

    const lidMat = new MeshStandardMaterial({ color: look.lid ? look.skin.clone().lerp(look.lid, 0.6) : look.cat ? look.skin.clone().lerp(look.ginger, 0.35) : look.skin.clone().lerp(look.blush, 0.18), roughness: 0.5, side: DoubleSide });
    const white = new MeshStandardMaterial({ color: look.sclera, roughness: 0.2 });
    const iris = new MeshStandardMaterial({ color: look.iris, roughness: 0.18 });
    const pupil = new MeshStandardMaterial({ color: '#0C0A0C', roughness: 0.1 });
    const glint = new MeshBasicMaterial({ color: '#ffffff' });
    const browMat = new MeshStandardMaterial({ color: look.hair.clone().lerp(new Color('#6B625C'), look.hair.r > 0.4 ? 0.35 : 0), roughness: 0.7 });
    const black = new MeshStandardMaterial({ color: '#2A1B1E', roughness: 0.6 });
    const disc = (r: number, th: number, m: MeshStandardMaterial | MeshBasicMaterial) => { const s = new Mesh(new SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, th), m); s.rotation.x = Math.PI / 2; return s; };
    for (const side of [-1, 1]) {
      const at = new Group(); at.position.set(EYE.x * side * (look.cat ? 1.08 : 1), EYE.y, EYE.z - (look.eye - 1) * (look.cat ? 0.034 : 0.022)); at.rotation.y = side * 0.16; this.group.add(at);
      const ball = new Group(); at.add(ball);
      const hole = disc(EYE_R * 1.012, look.cat ? 0.58 : 0.4, pupil), tiny = new SphereGeometry(EYE_R * 1.012, 24, 8, 0, Math.PI * 2, 0, look.cat ? 0.14 : 0.1), hp0 = hole.geometry.getAttribute('position'), hp1 = tiny.getAttribute('position'), dh = new Float32Array(hp0.count * 3);
      for (let i = 0; i < hp0.count; i++) dh.set([hp1.getX(i) - hp0.getX(i), hp1.getY(i) - hp0.getY(i), hp1.getZ(i) - hp0.getZ(i)], i * 3);
      hole.geometry.morphTargetsRelative = true; hole.geometry.morphAttributes.position = [new BufferAttribute(dh, 3)]; hole.updateMorphTargets(); tiny.dispose(); this.pupils.push(hole);
      ball.add(new Mesh(new SphereGeometry(EYE_R, 24, 16), white), disc(EYE_R * 1.006, look.cat ? 0.74 : 0.57, iris), hole);
      const hl = disc(EYE_R * 1.03, 0.14, glint), hp = new Group(); hp.add(hl); hp.rotation.set(-0.27, 0.22, 0); ball.add(hp);
      const h2 = disc(EYE_R * 1.028, 0.06, glint), hq = new Group(); hq.add(h2); hq.rotation.set(0.24, -0.24, 0); ball.add(hq);
      const lid = new SphereGeometry(EYE_R * 1.09, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      const upper = new Mesh(lid, lidMat), lower = new Mesh(lid, lidMat); at.add(upper, lower);
      if (look.lashes) {
        // Winged liner and lashes ride on the edge of the upper lid.
        const ink = new MeshStandardMaterial({ color: '#1C1414', roughness: 0.6 }); upper.add(new Mesh(new TorusGeometry(EYE_R * 1.1, 0.0019, 6, 28, Math.PI * 0.8).rotateZ(Math.PI * 0.1).rotateX(Math.PI / 2), ink));
        for (let i = 0; i < 4; i++) {
          const a = Math.PI / 2 - side * (0.45 + i * 0.22), len = 0.006 + i * i * 0.0012, o = new Vector3(Math.cos(a), 0.45, Math.sin(a) * 0.8).normalize(), l = new Mesh(new CylinderGeometry(0.0002, 0.0014, len + 0.003, 5), ink);
          l.position.set(Math.cos(a) * EYE_R * 1.1, 0, Math.sin(a) * EYE_R * 1.1).addScaledVector(o, len / 2); l.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), o); upper.add(l);
        }
      }
      const brow = new Mesh(new CapsuleGeometry(0.0062 * look.brow, 0.03, 4, 10, 8), browMat);
      brow.geometry.rotateZ(Math.PI / 2);
      const bp = brow.geometry.getAttribute('position');
      for (let i = 0; i < bp.count; i++) { const x = bp.getX(i); bp.setY(i, bp.getY(i) * (1 - side * x * 9) - x * x * 7); bp.setZ(i, bp.getZ(i) * 0.7 - x * x * 7); }
      brow.geometry.computeVertexNormals(); this.group.add(brow);
      const cross = new Group();
      for (const s of [-1, 1]) { const b = new Mesh(new CapsuleGeometry(0.0045, 0.036, 3, 8), black); b.rotation.z = (s * Math.PI) / 4; cross.add(b); }
      cross.position.z = EYE_R * 1.1; cross.visible = false; at.add(cross);
      this.eyes.push({ ball, upper, lower, brow, cross, side });
    }

    this.mouth = new Mouth(look, Z);
    const lips = new Mesh(this.mouth.geo, new MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: DoubleSide }));
    lips.frustumCulled = false; this.group.add(lips);
    this.tongueOut = new Mesh(new SphereGeometry(1, 14, 10), new MeshStandardMaterial({ color: look.tongue, roughness: 0.35 }));
    this.tongueOut.scale.set(0.013, 0.02, 0.007); this.tongueOut.position.set(0.012, MOUTH_Y - 0.022, Z(0.012, MOUTH_Y - 0.02) + 0.002); this.tongueOut.visible = false;
    this.group.add(this.tongueOut);

    this.uvula = new Mesh(new CapsuleGeometry(0.0026, 0.0055, 4, 8), new MeshStandardMaterial({ color: '#E98A8E', roughness: 0.35 })); this.uvula.position.set(0, MOUTH_Y + 0.0005, Z(0, MOUTH_Y) + 0.0016); this.uvula.scale.z = 0.5; this.uvula.visible = false; this.group.add(this.uvula);
    if (look.moustache) {
      const f: Sdf = (x, y, z) => { const ax = Math.abs(x); return ell(ax, y + ax * 0.32, z, 0.016, -0.0595, 0.121 - ax * 0.35, 0.021, 0.0085, 0.012); };
      this.group.add(new Mesh(mesh(f, [-0.05, -0.09, 0.08], [0.05, -0.04, 0.15], 0.004), browMat));
    }
    if (look.lashes) {
      const gold = new MeshStandardMaterial({ color: '#F0C869', roughness: 0.22, metalness: 0.7 }); for (const s of [-1, 1]) { const e = new Mesh(new SphereGeometry(0.0072, 14, 10), gold); e.position.set(s * 0.129, -0.045, 0.004); this.group.add(e); }
      const mark = new Mesh(new SphereGeometry(0.0021, 10, 8), black); mark.position.set(-0.041, -0.064, Z(-0.041, -0.064)); this.group.add(mark);
    }
    if (look.cat) this.catParts(look, Z);
    if (look.glasses) {
      const wire = new MeshStandardMaterial({ color: '#2B2F38', roughness: 0.35, metalness: 0.3 }), lens = new MeshStandardMaterial({ color: '#DFF3FF', roughness: 0.05, transparent: true, opacity: 0.13, depthWrite: false });
      for (const s of [-1, 1]) {
        const rimG = new Mesh(new TorusGeometry(0.036, 0.0027, 8, 32), wire), glass = new Mesh(new CircleGeometry(0.036, 28), lens);
        for (const o of [rimG, glass]) { o.scale.y = 0.88; o.position.set(s * 0.048, 0.008, 0.134); o.rotation.y = s * 0.2; this.group.add(o); }
        const arm = new Mesh(new CapsuleGeometry(0.0024, 0.126, 4, 6), wire); arm.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(s * 0.04, 0.004, -0.122).normalize()); arm.position.set(s * 0.104, 0.012, 0.064); this.group.add(arm);
      }
      const bridge = new Mesh(new TorusGeometry(0.0125, 0.0025, 6, 14, Math.PI), wire); bridge.position.set(0, 0.008, 0.139); this.group.add(bridge);
    }
    this.pose();
  }

  private catParts(look: Look, Z: Depth) {
    const nose = new Mesh(mesh((x, y, z) => smin(ell(Math.abs(x), y, z, 0.0055, 0.002, 0, 0.0075, 0.0055, 0.006), ell(x, y, z, 0, -0.0035, 0, 0.0045, 0.0055, 0.006), 0.006), [-0.02, -0.014, -0.012], [0.02, 0.014, 0.012], 0.0022), new MeshStandardMaterial({ color: look.pink, roughness: 0.25 }));
    nose.scale.setScalar(1.35); nose.position.set(0, -0.036, Z(0, -0.036) + 0.002); this.group.add(nose);
    const fur = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), white = new MeshBasicMaterial({ color: '#FFFDF5' });
    const ear: Sdf = (x, y, z) => { const t = clamp(y / 0.1, 0, 0.98), w = 0.052 * (1 - t) ** 0.8 + 0.006, d = (Math.hypot(x / w, z / (0.021 * (1 - t * 0.6))) - 1) * 0.02 * (1 - t * 0.5); return smax(smax(d, y - 0.102, 0.008), -ell(x, y, z, 0, 0.036, 0.026, 0.029, 0.046, 0.02), 0.004); };
    const geo = mesh(ear, [-0.065, -0.03, -0.035], [0.065, 0.112, 0.035], 0.0052, (x, y, z, c) => { c.copy(look.ginger).lerp(new Color('#8F4F22'), 0.5 * smooth(0.07, 0.1, y)); if (z > 0.001) c.lerp(look.pink, 0.9 * smooth(1.05, 0.8, Math.hypot(x / 0.03, (y - 0.034) / 0.046))); });
    for (const s of [-1, 1]) { const g = new Group(); g.position.set(s * 0.076, 0.094, -0.008); g.add(new Mesh(geo, fur)); this.group.add(g); this.ears.push({ g, side: s }); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const dir = new Vector3(s, 0.16 - i * 0.2, 0.12).normalize(), len = 0.08 - Math.abs(i - 1) * 0.008, w = new Mesh(new CylinderGeometry(0.0004, 0.0013, len, 5), white);
      const p = new Vector3(s * 0.036, -0.05 - i * 0.0075, 0); p.z = Z(p.x, p.y); w.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir); w.position.copy(p).addScaledVector(dir, len / 2); this.group.add(w);
    }
  }

  /** Damp toward the goal expression and write it to the meshes. */
  /** Long hair goes up in a bun when someone needs to see the neck or back. */
  pinUp(b: boolean) { if (this.tied && this.loose) { this.tied.visible = b; this.loose.visible = !b; } }
  update(dt: number, talk: number) {
    if (this.look.blank) return;
    for (let i = 0; i < 2; i++) { this.pupil[i] += (this.pupilGoal[i] - this.pupil[i]) * (1 - Math.exp(-dt * 9)); this.pupils[i].morphTargetInfluences![0] = this.pupil[i]; }
    this.tongueAt += (this.extra.tongue - this.tongueAt) * (1 - Math.exp(-dt * 9)); this.cry += (this.extra.ah - this.cry) * (1 - Math.exp(-dt * 9)); this.skull.morphTargetInfluences![0] += (this.extra.puff - this.skull.morphTargetInfluences![0]) * (1 - Math.exp(-dt * 10));
    const k = 1 - Math.exp(-dt * 11), e = this.expr;
    for (const n of Object.keys(e) as (keyof Expression)[]) e[n] += (this.goal[n] - e[n]) * k;
    this.smirk += ((this.look.lashes || this.look.stubble ? 0.75 : 0) * clamp(this.goal.smile, 0, 1) + this.sass * 0.5 - this.smirk) * k;
    this.pose(talk);
  }

  private pose(talk = 0) {
    const e = this.expr, L = this.look, X = this.extra;
    for (const y of this.eyes) {
      const right = y.side < 0, weak = right && L.facialR; let shut = clamp(Math.max(e.lid, this.blink, X.shut, y.side > 0 ? this.wink : 0), L.proptosis ? -0.1 : 0, 1);
      if (weak) shut = Math.min(shut, 0.42); if (right && L.ptosisR) shut = Math.max(shut, 0.86);
      // Each eye turns in to look at something near. A right third nerve palsy leaves that eye down and out.
      const palsy = right && L.ptosisR; y.ball.rotation.set(palsy ? 0.3 : this.gaze.y + (weak && X.shut > 0.5 ? -0.5 : 0) + X.converge * 0.06, palsy ? Math.min(-0.42, this.gaze.x * 0.5) : clamp(this.gaze.x - y.side * X.converge * 0.38, -0.75, 0.75), 0);
      // The hemisphere's pole starts at the top of the eye; tilting it forward closes the lid.
      y.upper.rotation.set(lerp(-0.72, 0.42, shut), 0, -y.side * 0.08 + y.side * e.browTilt * 0.12);
      y.lower.rotation.set(Math.PI + lerp(0.86, 0.36, clamp(shut * 0.5 + e.cheek * 0.6 - (weak ? 0.5 : 0), -0.3, 1)), 0, 0);
      const by = EYE.y + 0.049 + (this.look.eye - 1) * 0.02 + (weak ? -0.45 : e.browY + (right ? this.sass : 0) - Math.max(0, X.shut - 1) * 2.5) * 0.013 - this.blink * 0.001, bx = 0.047 * y.side;
      y.brow.position.set(bx, by, this.Z(bx, by) + 0.002);
      y.brow.rotation.set(-0.35, y.side * 0.42, y.side * (0.03 - e.browTilt * 0.42 + (this.look.lashes ? 0.12 : this.look.stubble ? 0.16 : 0)));
      y.cross.visible = this.dead > 0.5; y.ball.visible = y.upper.visible = y.lower.visible = this.dead <= 0.5;
    }
    for (const e of this.ears) { const tw = e.side === this.twitchSide ? Math.sin(this.twitch * Math.PI * 4) * this.twitch : 0, low = Math.max(0, -this.earMood); e.g.rotation.set(-0.06 - low * 0.5, e.side * (0.22 + tw * 0.4), -e.side * (0.3 + low * 0.75 - Math.max(0, this.earMood) * 0.12 + tw * 0.22)); }
    const T = this.tongueOut, out = this.dead > 0.5 ? 0 : this.tongueAt, dev = L.tongueR ? -0.35 : 0; T.visible = this.dead > 0.5 || out > 0.05;
    if (out > 0.05) { T.scale.set(0.0145, 0.012 + 0.017 * out, 0.0085); T.rotation.set(-0.38, 0, dev); T.position.set(dev * 0.02, MOUTH_Y - 0.006 - 0.021 * out, this.Z(0, MOUTH_Y - 0.02) + 0.004 + 0.008 * out); } else { T.scale.set(0.013, 0.02, 0.007); T.rotation.set(0, 0, 0); T.position.set(0.012, MOUTH_Y - 0.022, this.Z(0.012, MOUTH_Y - 0.02) + 0.002); }
    this.uvula.visible = this.cry > 0.6; const grin = X.teeth;
    const open = this.dead > 0.5 ? 0.35 : clamp(Math.max(e.open + talk, this.cry * 1.05, out * 0.42, grin * 0.5) * (1 - X.puff), 0, 1.05);
    const wide = (e.wide * (1 - talk * 0.18) + grin * 0.42 - this.cry * 0.12) * (1 - X.puff * 0.4), sag = L.facialR ? -0.75 - grin * 1.1 : 0;
    const key = `${e.smile.toFixed(2)}|${open.toFixed(2)}|${wide.toFixed(2)}|${(this.smirk - sag).toFixed(2)}|${grin.toFixed(1)}`;
    if (key !== this.key) { this.key = key; this.mouth?.set(e.smile * (1 - this.cry * 0.6), open, wide, this.smirk - sag, grin); }
  }
}
