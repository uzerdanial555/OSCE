/** Three friendly professors at the back of the ward: invented characters, there to cheer the student on.
 *  Cheap on purpose: coarse meshes, no shadows, and nothing here ever takes a press. */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CircleGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { headSdf, swept } from './head';
import { aim, joint } from './patient';
import { box, cap, clamp, ell, lerp, march, mesh, smax, smin, smooth, type Sdf } from './sdf';

export type ProfId = 'checks' | 'stripes' | 'redtie';
export const PROFS: ProfId[] = ['checks', 'stripes', 'redtie'];
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const HEAD_Y = 1.565, SH = v(0.182, 1.315, -0.005), UP = 0.255, FO = 0.235;

const std = (color: string | Color, roughness = 0.6) => new MeshStandardMaterial({ color, roughness });
function tile(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, ru = 1, rv = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(ru, rv); t.anisotropy = 4; return t;
}
const checkDraw = (c: CanvasRenderingContext2D) => { c.fillStyle = '#C8743A'; c.fillRect(0, 0, 64, 64); c.fillStyle = 'rgba(92,48,24,.55)'; c.fillRect(0, 0, 26, 64); c.fillRect(0, 0, 64, 26); c.fillStyle = 'rgba(250,222,170,.75)'; c.fillRect(43, 0, 4, 64); c.fillRect(0, 43, 64, 4); };
const stripeDraw = (c: CanvasRenderingContext2D) => { c.fillStyle = '#FBFCFC'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#6D9BD1'; c.fillRect(12, 0, 7, 32); };
/** The whole jacket front is one picture, wrapped round the body with the middle of the canvas at his breastbone. */
const suitDraw = (c: CanvasRenderingContext2D) => {
  c.fillStyle = '#28303F'; c.fillRect(0, 0, 1024, 512); const m = 512;
  c.fillStyle = '#FBFBF8'; c.beginPath(); c.moveTo(m - 74, 0); c.lineTo(m, 300); c.lineTo(m + 74, 0); c.fill();
  c.fillStyle = '#C6252F'; c.beginPath(); c.moveTo(m - 15, 22); c.lineTo(m + 15, 22); c.lineTo(m + 10, 52); c.lineTo(m + 22, 222); c.lineTo(m, 262); c.lineTo(m - 22, 222); c.lineTo(m - 10, 52); c.fill();
  c.fillStyle = '#1C222E'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(m + s * 74, 0); c.lineTo(m + s * 132, 70); c.lineTo(m + s * 98, 96); c.lineTo(m + s * 118, 118); c.lineTo(m, 306); c.fill(); }
  c.fillRect(m - 2, 300, 4, 212); c.fillStyle = '#0F131B'; for (const y of [338, 410]) { c.beginPath(); c.arc(m, y, 9, 0, 7); c.fill(); }
  c.fillStyle = '#FBFBF8'; c.fillRect(m + 122, 158, 46, 11);
};

interface Spec { skin: string; jaw: number; cloth: { front: CanvasTexture; sleeve: CanvasTexture | null }; sleeve: string; shortSleeves: boolean; trousers: string; belly: number; brow: string; height: number }

export class Prof {
  readonly group = new Group(); readonly head = new Group();
  private arms: { side: number; up: Mesh; fo: Group; w: Vector3; e: Vector3; thumb: Mesh }[] = []; private grin: Group; private plain: Mesh; private lids: Mesh[] = []; private brows: Mesh[] = [];
  private t = Math.random() * 9; private act = 0; private actT = 0; private smile = 0; private blink = 2;
  private base: number; readonly id: ProfId;

  /** fine < 1 makes a denser model, for portraits. */
  constructor(id: ProfId, fine = 1.5) {
    this.id = id;
    const S: Spec = {
      checks: { skin: '#D2A17B', jaw: 0.35, cloth: { front: tile(64, 64, checkDraw, 13, 11), sleeve: tile(64, 64, checkDraw, 5, 2.4) }, sleeve: '#C8743A', shortSleeves: true, trousers: '#4A4238', belly: 0.5, brow: '#4A4644', height: 1 },
      stripes: { skin: '#E8BE98', jaw: 0, cloth: { front: tile(32, 32, stripeDraw, 34, 1), sleeve: tile(32, 32, stripeDraw, 11, 1) }, sleeve: '#F4F7FA', shortSleeves: false, trousers: '#3C4656', belly: 0, brow: '#1E1A1B', height: 0.985 },
      redtie: { skin: '#C79570', jaw: 0.75, cloth: { front: tile(1024, 512, suitDraw), sleeve: null }, sleeve: '#28303F', shortSleeves: false, trousers: '#242B39', belly: 0.25, brow: '#1B1718', height: 1.03 },
    }[id];
    this.base = S.height; const g = this.group, skin = std(S.skin, 0.55), skinC = new Color(S.skin), B = S.belly, suit = id === 'redtie';

    // Body: shirt or jacket, then trousers and shoes.
    const body: Sdf = (x, y, z) => {
      const ax = Math.abs(x);
      let d = ell(x, y, z, 0, 1.2, 0, 0.17, 0.2, 0.108); d = smin(d, cap(ax, y, z, 0, 1.32, -0.006, 0.145, 1.313, -0.005, 0.066, 0.064), 0.07);
      d = smin(d, ell(x, y, z, 0, 0.99, 0.012 + B * 0.03, 0.156 + B * 0.02, 0.17, 0.104 + B * 0.035), 0.08); d = smin(d, cap(x, y, z, 0, 1.32, -0.01, 0, 1.345, -0.008, 0.066, 0.058), 0.05);
      if (suit) d = smin(d, cap(x, y, z, 0, 0.92, 0, 0, 0.8, 0, 0.13, 0.15), 0.06);
      return smax(smax(d, y - 1.392, 0.012), (suit ? 0.79 : 0.865) - y, 0.015);
    };
    const bg = mesh(body, [-0.27, 0.74, -0.2], [0.27, 1.44, 0.24], 0.0195 * fine), p = bg.getAttribute('position'), uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = 0.5 + Math.atan2(p.getX(i), p.getZ(i) + 0.05) / (Math.PI * 2); uv[i * 2 + 1] = suit ? (p.getY(i) - 0.79) / 0.615 : (p.getY(i) - 0.86) / 0.55; }
    bg.setAttribute('uv', new BufferAttribute(uv, 2)); g.add(new Mesh(bg, new MeshStandardMaterial({ map: S.cloth.front, roughness: 0.82 })));
    const legs: Sdf = (x, y, z) => { const ax = Math.abs(x); return smin(ell(x, y, z, 0, 0.87, 0, 0.158, 0.1, 0.108), cap(ax, y, z, 0.082, 0.84, 0, 0.092, 0.07, 0.0, 0.083, 0.056), 0.04); };
    g.add(new Mesh(mesh(legs, [-0.2, 0, -0.14], [0.2, 0.98, 0.14], 0.026 * fine), std(S.trousers, 0.85)));
    for (const s of [-1, 1]) { const shoe = new Mesh(new SphereGeometry(1, 12, 8), std(suit ? '#17120F' : '#5A3A25', 0.35)); shoe.scale.set(0.052, 0.045, 0.115); shoe.position.set(s * 0.095, 0.036, 0.04); g.add(shoe); }
    // A folded collar: two wings lying on the chest, open for the shirts, closed over a tie knot for the suit.
    const front = (x: number, y: number) => 0.3 - march(body, x, y, 0.3, 0, 0, -1, 0.3), collar = new MeshStandardMaterial({ color: id === 'checks' ? '#D98A4E' : '#FFFFFF', roughness: 0.8, side: 2 });
    const patch = (c: [number, number][], lift: number, m: MeshStandardMaterial) => { // a four-cornered piece of cloth hugging the body
      const N = 5, q: number[] = [], ix: number[] = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = i / N, w = j / N, x = lerp(lerp(c[0][0], c[1][0], u), lerp(c[3][0], c[2][0], u), w), y = lerp(lerp(c[0][1], c[1][1], u), lerp(c[3][1], c[2][1], u), w), yy = Math.min(y, 1.378); q.push(x, y, Math.max(front(x, yy), 0.045) + lift - (y - yy) * 0.45); if (i < N && j < N) { const k = i * (N + 1) + j; ix.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } }
      const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(q), 3)); geo.setIndex(ix); geo.computeVertexNormals(); m.side = 2; g.add(new Mesh(geo, m));
    };
    if (!suit) patch([[-0.034, 1.4], [0.034, 1.4], [0.003, 1.318], [-0.003, 1.318]], 0.004, skin);
    for (const s of [-1, 1]) patch(suit ? [[s * 0.004, 1.4], [s * 0.058, 1.418], [s * 0.072, 1.372], [s * 0.034, 1.33]] : [[s * 0.03, 1.402], [s * 0.064, 1.422], [s * 0.088, 1.37], [s * 0.046, 1.312]], 0.011, collar);
    const stand = new Mesh(new TorusGeometry(0.0605, 0.009, 6, 16, Math.PI * 1.3).rotateZ(-Math.PI * 0.15 + Math.PI).rotateX(Math.PI / 2), collar); stand.rotation.y = Math.PI; stand.position.set(0, 1.405, -0.01); g.add(stand);
    if (suit) { const red = std('#C6252F', 0.6), knot = new Mesh(new SphereGeometry(1, 10, 8), red); knot.scale.set(0.0165, 0.019, 0.012); knot.position.set(0, 1.372, front(0, 1.372) + 0.013); g.add(knot); patch([[-0.01, 1.365], [0.01, 1.365], [0.02, 1.25], [-0.02, 1.25]], 0.007, red); }
    skin.emissive.copy(skinC).multiplyScalar(0.2); // they stand outside the pool of light; keep their skin its true colour
    const neck = new Mesh(new CapsuleGeometry(0.054, 0.1, 3, 12), skin); neck.position.set(0, 1.42, -0.008); g.add(neck);

    // Head
    const H = this.head; H.position.set(0, HEAD_Y, 0.008); g.add(H);
    const h0 = headSdf({ cat: false, jaw: S.jaw, nose: id === 'stripes' ? 0.95 : 1.08, chin: 0.2 }), beardAt = (x: number, y: number, z: number) => smooth(-0.036, -0.07, y - Math.abs(x) * 0.36 + 0.02) * smooth(-0.045, 0.0, z) * (1 - 0.9 * smooth(0.03, 0.02, Math.hypot(x * 0.8, (y + 0.082) * 1.2)));
    const face: Sdf = id === 'checks' ? (x, y, z) => h0(x, y, z) - 0.0055 * beardAt(x, y, z) : h0, blush = skinC.clone().lerp(new Color('#E2574C'), 0.24), silver = new Color('#C9CBC8'), shade = skinC.clone().lerp(new Color('#2A2322'), 0.16);
    H.add(new Mesh(mesh(face, [-0.16, -0.175, -0.15], [0.16, 0.17, 0.165], 0.0105 * fine, (x, y, z, c) => {
      c.copy(skinC); c.lerp(blush, 0.7 * smooth(0.04, 0.008, Math.hypot(Math.abs(x) - 0.066, y + 0.04, (z - 0.09) * 0.7)));
      if (id === 'checks') { const b = beardAt(x, y, z), m = smooth(0.013, 0.006, Math.abs(y + 0.0585)) * smooth(0.045, 0.034, Math.abs(x)) * smooth(0.07, 0.095, z); c.lerp(silver, 0.92 * Math.max(b, m)); c.lerp(shade, 0.35 * smooth(0.05, 0.08, y - z * 0.5)); }
    }), new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: skinC.clone().multiplyScalar(0.2) })));
    if (id !== 'checks') {
      const receding: Sdf = (x, y, z) => smax(smax(ell(x, y, z, 0, 0.032, -0.014, 0.1245, 0.133, 0.13), (z - 0.022 - (y - 0.075) * 0.42 - Math.exp(-(x * x) / 0.0011) * 0.03 + Math.abs(x) * 0.06) * 0.8, 0.012), -(y + 0.035 - (z + 0.02) * -0.45), 0.012);
      H.add(new Mesh(mesh(id === 'stripes' ? swept : receding, [-0.16, -0.12, -0.17], [0.16, 0.21, 0.13], 0.0105 * fine), std('#1D191B', 0.42)));
    }
    const Z = (x: number, y: number) => 0.25 - march(face, x, y, 0.25, 0, 0, -1, 0.25), white = std('#FBF8F1', 0.2), iris = std('#3A2418', 0.15), glint = new MeshBasicMaterial({ color: '#fff' }), dark = std('#1B1517', 0.5);
    for (const s of [-1, 1]) {
      const e = new Group(); e.position.set(s * 0.047, 0.012, 0.092); e.rotation.y = s * 0.16; H.add(e);
      const cup = (r: number, th: number, m: MeshStandardMaterial | MeshBasicMaterial) => { const q = new Mesh(new SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, th), m); q.rotation.x = Math.PI / 2; return q; };
      const hl = cup(0.0312, 0.16, glint), hg = new Group(); hg.add(hl); hg.rotation.set(-0.3, 0.24, 0); e.add(new Mesh(new SphereGeometry(0.03, 14, 10), white), cup(0.0304, 0.56, iris), hg);
      const lid = new Mesh(new SphereGeometry(0.0328, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), new MeshStandardMaterial({ color: skinC.clone().lerp(blush, 0.2), roughness: 0.5, side: 2 })); e.add(lid); this.lids.push(lid);
      const br = new Mesh(new CapsuleGeometry(0.0065, 0.032, 3, 8).rotateZ(Math.PI / 2), std(S.brow, 0.7)); br.position.set(s * 0.048, 0.061, Z(s * 0.048, 0.061) + 0.002); br.rotation.set(-0.3, s * 0.4, s * -0.08); br.userData.y = 0.061; H.add(br); this.brows.push(br);
    }
    const curve = (w: number, bend: number) => new Mesh(new TorusGeometry(w, 0.0034, 5, 14, bend).rotateZ(-Math.PI / 2 - bend / 2), dark);
    this.plain = curve(0.05, 1.0); this.plain.position.set(0, -0.036, Z(0, -0.086) + 0.0015); H.add(this.plain);
    // The grin: a half-moon of teeth with a dark rim, bent to the face.
    this.grin = new Group(); const teeth = new CircleGeometry(0.031, 18, Math.PI, Math.PI), rim = new CircleGeometry(0.0355, 18, Math.PI, Math.PI); for (const [geo, lift] of [[rim, 0.001], [teeth, 0.0026]] as const) { const q = geo.getAttribute('position'); for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i) * 0.72; q.setXYZ(i, x, y + x * x * 5, Z(x, -0.075 + y + x * x * 5) + lift); } geo.computeVertexNormals(); }
    this.grin.add(new Mesh(rim, dark), new Mesh(teeth, std('#FFFDF6', 0.3))); this.grin.position.y = -0.075; H.add(this.grin);
    if (id === 'checks') {
      const wire = std('#17181C', 0.3); for (const s of [-1, 1]) { const f: Sdf = (x, y, z) => smax(box(x, y, z, 0.036, 0.026, 0.004, 0.004), -box(x, y, z, 0.0295, 0.0195, 0.02, 0.006), 0.002); const r = new Mesh(mesh(f, [-0.045, -0.035, -0.008], [0.045, 0.035, 0.008], 0.0036), wire); r.position.set(s * 0.049, 0.01, 0.137); r.rotation.y = s * 0.2; H.add(r); const a = new Mesh(new CapsuleGeometry(0.003, 0.125, 2, 5), wire); a.quaternion.setFromUnitVectors(v(0, 1, 0), v(s * 0.04, 0.004, -0.122).normalize()); a.position.set(s * 0.106, 0.014, 0.066); H.add(a); }
      const b = new Mesh(new CapsuleGeometry(0.003, 0.018, 2, 5).rotateZ(Math.PI / 2), wire); b.position.set(0, 0.015, 0.142); H.add(b);
    }

    // Arms: two capsules and a mitten each.
    const sleeve = S.cloth.sleeve ? new MeshStandardMaterial({ map: S.cloth.sleeve, roughness: 0.82 }) : std(S.sleeve, 0.82);
    for (const side of [-1, 1]) {
      const up = new Mesh(new CapsuleGeometry(0.054, UP - 0.03, 3, 12).translate(0, -UP / 2, 0), sleeve), fo = new Group();
      if (S.shortSleeves) { up.geometry = new CapsuleGeometry(0.058, UP - 0.09, 3, 12).translate(0, -UP / 2 + 0.03, 0); const bare = new Mesh(new CapsuleGeometry(0.041, UP - 0.02, 3, 10).translate(0, -UP / 2, 0), skin); up.add(bare); }
      fo.add(new Mesh(new CapsuleGeometry(S.shortSleeves ? 0.036 : 0.044, FO - 0.03, 3, 10).translate(0, -FO / 2, 0), S.shortSleeves ? skin : sleeve));
      const hand = new Mesh(mesh((x, y, z) => smin(box(x, y + 0.045, z, 0.036, 0.042, 0.023, 0.02), cap(x, y, z, 0, 0, 0, 0, -0.03, 0, 0.026, 0.026), 0.02), [-0.05, -0.1, -0.04], [0.05, 0.04, 0.04], 0.011 * fine), skin); hand.position.y = -FO; fo.add(hand);
      const thumb = new Mesh(new CapsuleGeometry(0.0125, 0.03, 3, 8), skin); fo.add(thumb); thumb.position.set(0, -FO - 0.03, 0.04); thumb.rotation.x = Math.PI / 2;
      g.add(up, fo); this.arms.push({ side, up, fo, w: this.rest(side)[0], e: this.rest(side)[1], thumb });
    }
    const blob = new Mesh(new CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#2A1A12', transparent: true, opacity: 0.32, depthWrite: false })); blob.position.y = 0.012; g.add(blob);
    this.update(0.01, 0);
  }

  /** Wrist and elbow direction when nothing is going on. */
  private rest(s: number): [Vector3, Vector3] {
    if (this.id === 'checks') return s < 0 ? [v(0.1, 1.135, 0.185), v(-1, -0.7, 0.2)] : [v(-0.095, 1.085, 0.2), v(1, -0.7, 0.2)];
    if (this.id === 'stripes') return s < 0 ? [v(-0.235, 1.24, 0.27), v(-0.8, -1, -0.3)] : [v(0.235, 0.9, 0.04), v(0.6, 0, -1)];
    return s < 0 ? [v(-0.035, 0.94, 0.19), v(-1, -0.2, -0.4)] : [v(0.035, 0.95, 0.205), v(1, -0.2, -0.4)];
  }
  /** 1 nod, 2 clap, 3 jump. */
  cheer(level: 1 | 2 | 3) { if (this.actT > 0 && level < this.act) return; this.act = level; this.actT = level === 1 ? 1.5 : level === 2 ? 2.2 : 1.9; }
  get mouthWorld() { return this.head.localToWorld(v(0, 0.17, 0.05)); }

  update(dt: number, yaw: number, still = false) {
    this.t += dt; const t = this.t; this.actT = Math.max(0, this.actT - dt); const a = this.actT > 0 ? this.act : 0, k = 1 - Math.exp(-dt * 9), g = this.group;
    const hop = a === 3 && !still ? Math.abs(Math.sin(this.actT * 5)) * 0.13 : 0, slow = this.id === 'checks' ? Math.max(0, Math.sin(t * 0.9)) ** 4 * Math.sin(t * 3.2) * 0.1 : 0;
    g.position.y += (hop - g.position.y) * Math.min(1, k * 2.2); g.scale.set(this.base, this.base * (1 + (still ? 0 : Math.sin(t * 1.5) * 0.003)), this.base);
    let d = yaw - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * k * 0.5;
    this.head.rotation.x += ((a === 1 ? 0.13 + Math.sin(this.actT * 9) * 0.17 : slow) + 0.04 - this.head.rotation.x) * k; this.head.rotation.z = Math.sin(t * 0.7 + this.base * 40) * 0.035; this.head.rotation.y = Math.sin(t * 0.43 + this.base * 70) * 0.1;
    this.smile += ((this.id === 'stripes' || a > 0 ? 1 : 0) - this.smile) * k; this.grin.visible = this.smile > 0.3; this.grin.scale.set(lerp(0.7, 1, this.smile), lerp(0.3, 1, this.smile), 1); this.plain.visible = !this.grin.visible; this.plain.rotation.z = 0;
    if ((this.blink -= dt) < -0.14) this.blink = 2 + ((t * 77) % 3); const shut = this.blink < 0 ? Math.sin((-this.blink / 0.14) * Math.PI) : 0;
    for (const l of this.lids) l.rotation.x = lerp(this.id === 'redtie' && !a ? -0.42 : -0.56, 0.42, clamp(shut + this.smile * 0.1, 0, 1));
    for (const b of this.brows) b.position.y = b.userData.y + this.smile * 0.006 - (this.id === 'redtie' && !a ? 0.004 : 0);
    for (const r of this.arms) {
      const s = r.side, [w, e] = this.rest(s), goal = w.clone(), pole = e.clone();
      if (a === 2) { goal.set(s * (0.04 + (still ? 0 : Math.abs(Math.sin(this.actT * 11)) * 0.07)), 1.2, 0.27); pole.set(s, -0.8, 0); } else if (a === 3) { goal.set(s * 0.3, 1.69, 0.06); pole.set(s, 0, 0.2); }
      else if (this.id === 'stripes' && s < 0 && !still) goal.y += Math.sin(t * 2.4) * 0.012;
      r.w.lerp(goal, k * 1.4 > 1 ? 1 : k * 1.4); r.e.lerp(pole, k);
      const sh = v(SH.x * s, SH.y, SH.z), { mid, end } = joint(sh, r.w, UP, FO, r.e); aim(r.up, sh, mid.clone().sub(sh), v(0, 0, 1)); aim(r.fo, mid, end.clone().sub(mid), v(0, 1, 0.05));
      r.thumb.visible = this.id !== 'checks' || a > 0;
    }
  }
}

export class Professors {
  readonly group = new Group(); readonly all: Prof[];
  constructor() { this.all = PROFS.map((id) => new Prof(id)); this.all.forEach((p) => this.group.add(p.group)); this.group.scale.setScalar(0.88); }
  /** Where they stand depends on where the student stands, so that they are always seen beside the bed and never behind it. */
  gather(view: string, tall: boolean) { this.place(view === 'side' ? (tall ? [[0.42, -1.5], [0.86, -1.62], [1.3, -1.5]] : [[0.35, -1.55], [0.78, -1.3], [1.2, -1.0]]) : [[-0.7, -1.95], [0.7, -1.7], [1.12, -1.8]]); }
  place(at: [number, number][]) { this.all.forEach((p, i) => { p.group.position.x = at[i][0]; p.group.position.z = at[i][1]; }); }
  cheer(level: 1 | 2 | 3, who?: ProfId) { for (const p of this.all) if (!who || p.id === who) p.cheer(level); }
  update(dt: number, camera: Vector3, still: boolean) { if (!this.group.visible) return; for (const p of this.all) p.update(dt, Math.atan2(camera.x - p.group.position.x, camera.z - p.group.position.z) * 0.8, still); }
}
