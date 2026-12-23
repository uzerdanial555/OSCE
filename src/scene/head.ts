/** The head: skull, hair, eyes with lids, brows and a morphing mouth. Everything he feels shows here. */
import { BufferAttribute, BufferGeometry, CapsuleGeometry, CircleGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { cap, clamp, ell, lerp, march, mesh, smax, smin, smooth, type Sdf } from './sdf';
import type { Look } from './look';

export interface Expression { lid: number; browY: number; browTilt: number; smile: number; open: number; wide: number; cheek: number }
export const CALM: Expression = { lid: 0.25, browY: 0, browTilt: 0, smile: 0.6, open: 0, wide: 1, cheek: 0 };

export const EYE = new Vector3(0.047, 0.012, 0.0935);
const EYE_R = 0.0285, MOUTH_Y = -0.083;

const headSdf = (jaw: number): Sdf => (x, y, z) => {
  const ax = Math.abs(x);
  let d = ell(x, y, z, 0, 0.028, -0.01, 0.12, 0.127, 0.125);
  d = smin(d, ell(x, y, z, 0, -0.06, 0.018, 0.092 + jaw * 0.009, 0.088 + jaw * 0.003, 0.092), 0.06);
  d = smin(d, ell(ax, y, z, 0.056 + jaw * 0.004, -0.045, 0.072, 0.038 + jaw * 0.004, 0.036, 0.033), 0.04);
  d = smin(d, ell(x, y, z, 0, -0.126, 0.066, 0.036, 0.024, 0.032), 0.035);
  d = smin(d, cap(x, y, z, 0, 0.01, 0.112, 0, -0.03, 0.13, 0.01, 0.019), 0.02);
  d = smin(d, ell(ax, y, z, 0.013, -0.036, 0.122, 0.012, 0.011, 0.013), 0.012);
  const ear = smax(ell(ax, y, z, 0.124, -0.008, -0.012, 0.016, 0.035, 0.026), -ell(ax, y, z, 0.139, -0.006, -0.004, 0.012, 0.022, 0.015), 0.008);
  return smin(d, ear, 0.012);
};

const hairSdf = (style: Look['style']): Sdf => (x, y, z) => {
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
  private n = 21; private zs: number[] = []; private pos: Float32Array;
  constructor(look: Look, Z: Depth) {
    // Layers: 0-1 dark inside, 2-3 tongue, 4-5 teeth, then two lip tubes of 6 sides.
    const n = this.n, rows = 6 + 12, col: number[] = [], idx: number[] = [];
    this.pos = new Float32Array(n * rows * 3);
    const dark = new Color('#4A1420'), teeth = new Color('#FFFDF6'), lip = look.lip;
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
  set(smile: number, open: number, wide: number) {
    const n = this.n, p = this.pos, w = 0.031 * wide;
    const put = (r: number, i: number, x: number, y: number, lift: number) => { const o = (r * n + i) * 3; p[o] = x; p[o + 1] = y; p[o + 2] = this.z(x, y) + lift; };
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1, x = u * w, bow = Math.pow(Math.max(0, 1 - u * u), 0.55);
      const base = MOUTH_Y + smile * 0.018 * (u * u - 0.45);
      const up = base + open * 0.009 * bow, lo = base - open * 0.027 * bow, gap = up - lo;
      put(0, i, x, up, 0.0006); put(1, i, x, lo, 0.0006);
      put(2, i, x * 0.7, lerp(lo, up, 0.42 * bow), 0.0012); put(3, i, x * 0.7, lo, 0.0012);
      put(4, i, x * 0.86, up, 0.0016); put(5, i, x * 0.86, up - Math.min(gap * 0.3, 0.006), 0.0016);
      const rad = 0.0027 * (0.45 + 0.55 * Math.pow(1 - Math.abs(u), 0.35));
      for (let t = 0; t < 2; t++) for (let s = 0; s < 6; s++) {
        const a = (s / 6) * Math.PI * 2;
        put(6 + t * 6 + s, i, x, (t ? lo : up) + Math.sin(a) * rad, Math.cos(a) * rad * 0.8);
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
  private mouth: Mouth; private tongueOut: Mesh; private key = ''; private Z: Depth;

  constructor(look: Look, skinMat: MeshStandardMaterial) {
    const sdf = headSdf(look.jaw), Z = (this.Z = depth(sdf));
    const skull = new Mesh(mesh(sdf, [-0.15, -0.165, -0.15], [0.15, 0.17, 0.16], 0.0062, (x, y, z, c) => {
      c.copy(look.skin);
      const ax = Math.abs(x);
      c.lerp(look.blush, 0.75 * smooth(0.04, 0.008, Math.hypot(ax - 0.066, y + 0.04, (z - 0.09) * 0.7)));
      c.lerp(look.blush, 0.4 * smooth(0.022, 0.006, Math.hypot(x, y + 0.028, z - 0.146)));
      c.lerp(look.blush, 0.45 * smooth(0.118, 0.132, ax) * smooth(0.05, 0.03, Math.abs(y)));
      const beard = smooth(-0.05, -0.085, y) * smooth(0, 0.04, z);
      c.multiplyScalar(1 - 0.05 * beard);
    }), skinMat);
    this.group.add(skull);

    const hairMat = new MeshStandardMaterial({ color: look.hair, roughness: 0.62 });
    this.group.add(new Mesh(mesh(hairSdf(look.style), [-0.16, -0.12, -0.17], [0.16, 0.2, 0.13], 0.0075), hairMat));

    const lidMat = new MeshStandardMaterial({ color: look.skin.clone().lerp(look.blush, 0.18), roughness: 0.5, side: DoubleSide });
    const white = new MeshStandardMaterial({ color: look.sclera, roughness: 0.2 });
    const iris = new MeshStandardMaterial({ color: look.iris, roughness: 0.18 });
    const pupil = new MeshStandardMaterial({ color: '#0C0A0C', roughness: 0.1 });
    const glint = new MeshBasicMaterial({ color: '#ffffff' });
    const browMat = new MeshStandardMaterial({ color: look.hair.clone().lerp(new Color('#6B625C'), look.hair.r > 0.4 ? 0.35 : 0), roughness: 0.7 });
    const black = new MeshStandardMaterial({ color: '#2A1B1E', roughness: 0.6 });
    const disc = (r: number, th: number, m: MeshStandardMaterial | MeshBasicMaterial) => { const s = new Mesh(new SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, th), m); s.rotation.x = Math.PI / 2; return s; };
    for (const side of [-1, 1]) {
      const at = new Group(); at.position.set(EYE.x * side, EYE.y, EYE.z); at.rotation.y = side * 0.16; this.group.add(at);
      const ball = new Group(); at.add(ball);
      ball.add(new Mesh(new SphereGeometry(EYE_R, 24, 16), white), disc(EYE_R * 1.006, 0.54, iris), disc(EYE_R * 1.012, 0.3, pupil));
      const hl = disc(EYE_R * 1.03, 0.12, glint), hp = new Group(); hp.add(hl); hp.rotation.set(-0.27, 0.22, 0); at.add(hp);
      const lid = new SphereGeometry(EYE_R * 1.09, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      const upper = new Mesh(lid, lidMat), lower = new Mesh(lid, lidMat); at.add(upper, lower);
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

    if (look.moustache) {
      const f: Sdf = (x, y, z) => { const ax = Math.abs(x); return ell(ax, y + ax * 0.32, z, 0.016, -0.0595, 0.121 - ax * 0.35, 0.021, 0.0085, 0.012); };
      this.group.add(new Mesh(mesh(f, [-0.05, -0.09, 0.08], [0.05, -0.04, 0.15], 0.004), browMat));
    }
    const rim = new MeshStandardMaterial({ color: look.lip.clone().lerp(look.skin, 0.4), roughness: 0.5 });
    for (const e of this.eyes) { const t = new Mesh(new TorusGeometry(EYE_R * 1.08, 0.0012, 5, 20, Math.PI * 0.7).rotateZ(Math.PI * 0.15), rim); t.rotation.x = Math.PI / 2; e.lower.add(t); }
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

  /** Damp toward the goal expression and write it to the meshes. */
  update(dt: number, talk: number) {
    const k = 1 - Math.exp(-dt * 11), e = this.expr;
    for (const n of Object.keys(e) as (keyof Expression)[]) e[n] += (this.goal[n] - e[n]) * k;
    this.pose(talk);
  }

  private pose(talk = 0) {
    const e = this.expr;
    for (const y of this.eyes) {
      const shut = clamp(Math.max(e.lid, this.blink), 0, 1);
      y.ball.rotation.set(this.gaze.y, this.gaze.x, 0);
      // The hemisphere's pole starts at the top of the eye; tilting it forward closes the lid.
      y.upper.rotation.set(lerp(-0.72, 0.42, shut), 0, -y.side * 0.08 + y.side * e.browTilt * 0.12);
      y.lower.rotation.set(Math.PI + lerp(0.86, 0.36, clamp(shut * 0.5 + e.cheek * 0.6, 0, 1)), 0, 0);
      const by = EYE.y + 0.047 + e.browY * 0.013 - this.blink * 0.001, bx = 0.047 * y.side;
      y.brow.position.set(bx, by, this.Z(bx, by) + 0.002);
      y.brow.rotation.set(-0.35, y.side * 0.42, y.side * (0.03 - e.browTilt * 0.42));
      y.cross.visible = this.dead > 0.5; y.ball.visible = y.upper.visible = y.lower.visible = this.dead <= 0.5;
    }
    this.tongueOut.visible = this.dead > 0.5;
    const open = this.dead > 0.5 ? 0.35 : clamp(e.open + talk, 0, 1);
    const key = `${e.smile.toFixed(2)}|${open.toFixed(2)}|${e.wide.toFixed(2)}`;
    if (key !== this.key) { this.key = key; this.mouth.set(e.smile, open, e.wide * (1 - talk * 0.18)); }
  }
}
