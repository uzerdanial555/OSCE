/** Things that sit on him: pyjama legs and long sleeves, the pillow on his lap, lumps, veins, ulcers, the BP cuff, the tourniquet, pen marks. */
import { CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import type { PatientCase, Target } from '../types';
import { box, cap, ell, mesh, smax, smooth } from './sdf';
import type { Look } from './look';

const v = (x: number, y: number, z: number) => new Vector3(x, y, z), GOWN = new Color('#8DB9D8'), HEM = new Color('#F1F3EC');
const std = (color: string | Color, roughness = 0.6) => new MeshStandardMaterial({ color, roughness });
const spots = (x: number, y: number, c: Color) => { c.copy(GOWN); if (Math.sin(x * 95) * Math.sin(y * 95) > 0.72) c.lerp(HEM, 0.55); };

export interface Limbs { upper: Object3D[]; fore: Object3D[]; hand: Object3D[]; thigh: Object3D[]; shin: Object3D[]; foot: Object3D[]; hips: Object3D; waist: Object3D; chest: Object3D; head: Object3D }

export class Dress {
  private legs: Mesh[] = []; private long: Mesh[] = []; private rolls: Mesh[] = []; readonly lap = new Group();
  private cuff = new Group(); private band = new Group(); readonly marks: Mesh[] = []; private cuffT = 0;
  constructor(private L: Limbs, look: Look) {
    const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), W = look.limb + look.curves * 0.006;
    const th = mesh((x, y, z) => smax(cap(x, y, z, 0, 0, 0, 0, -0.4, 0, 0.1 + W, 0.074 + W * 0.7) + Math.sin(Math.atan2(x, z) * 5 + y * 16) * 0.002, y + 0.004, 0.03), [-0.14, -0.5, -0.14], [0.14, 0.05, 0.14], 0.0165, (x, y, _z, c) => spots(x, y, c));
    const sh = mesh((x, y, z) => smax(cap(x, y, z, 0, 0.02, 0, 0, -0.3, 0, 0.073 + W * 0.7, 0.064 + (look.oedema ? 0.01 : 0)) + Math.sin(Math.atan2(x, z) * 5 + y * 18) * 0.002, -(y + 0.3), 0.01), [-0.11, -0.34, -0.11], [0.11, 0.12, 0.11], 0.0165, (x, y, _z, c) => { spots(x, y, c); if (y < -0.282) c.copy(HEM); });
    for (const i of [0, 1]) { const a = new Mesh(th, cloth), b = new Mesh(sh, cloth); L.thigh[i].add(a); L.shin[i].add(b); this.legs.push(a, b); }
    const sl = mesh((x, y, z) => smax(smax(cap(x, y, z, 0, -0.1, 0, 0, -0.27, 0, 0.068 + W * 1.1 + look.muscle * 0.006, 0.058 + W), -(y + 0.275), 0.01), y + 0.12, 0.01) + Math.sin(y * 70) * 0.0012, [-0.1, -0.3, -0.1], [0.1, -0.09, 0.1], 0.011, (x, y, _z, c) => spots(x, y, c));
    const fo = mesh((x, y, z) => smax(cap(x, y, z, 0, 0.01, 0, 0, -0.17, 0, 0.0565 + W, 0.045 + W * 0.4), -(y + 0.172), 0.008) + Math.sin(y * 60) * 0.0014, [-0.08, -0.2, -0.08], [0.08, 0.09, 0.08], 0.011, (x, y, _z, c) => { spots(x, y, c); if (y < -0.156) c.copy(HEM); });
    for (const i of [0, 1]) { const a = new Mesh(sl, cloth), b = new Mesh(fo, cloth); L.upper[i].add(a); L.fore[i].add(b); this.long.push(a, b); const r = new Mesh(new TorusGeometry(0.062 + W * 1.1, 0.0125, 8, 22).rotateX(Math.PI / 2), std('#A9CDE6', 0.86)); r.position.y = -0.148; L.upper[i].add(r); this.rolls.push(r); }
    // Pillow for his hands, in the hips frame
    const pil = new Mesh(mesh((x, y, z) => box(x, y, z, 0.215, 0.047, 0.125, 0.045) - 0.006 * Math.cos(x * 9) * Math.cos(z * 14), [-0.24, -0.07, -0.16], [0.24, 0.07, 0.16], 0.0165), std('#F1F3EC', 0.9)); pil.castShadow = pil.receiveShadow = true; this.lap.add(pil); L.hips.add(this.lap); this.lap.visible = false;
    // BP cuff with its bulb, and a tourniquet
    const navy = std('#2B4C7E', 0.85), pale = std('#DCE5EC', 0.7), r0 = 0.061 + look.limb + look.muscle * 0.016; const tube = new Mesh(new TubeGeometry(new CatmullRomCurve3([v(0, -0.17, r0), v(0.01, -0.22, r0 + 0.03), v(0.03, -0.27, r0 + 0.035)]), 14, 0.0045, 6), std('#23303A')), bulb = new Mesh(new SphereGeometry(0.02, 12, 10).scale(1, 1.35, 1), std('#23303A', 0.4)); bulb.position.set(0.034, -0.295, r0 + 0.035);
    const dial = new Mesh(new CylinderGeometry(0.02, 0.02, 0.012, 18).rotateX(Math.PI / 2), std('#F6F8F5')), rim = new Mesh(new TorusGeometry(0.02, 0.0035, 6, 18), pale); dial.position.set(0, -0.12, r0 + 0.008); rim.position.set(0, -0.12, r0 + 0.014); const hand = new Mesh(new CapsuleGeometry(0.0013, 0.012, 2, 4), std('#E8464E')); hand.position.set(0.004, -0.117, r0 + 0.0155); hand.rotation.z = -0.7;
    this.cuff.add(new Mesh(new CylinderGeometry(r0 + 0.002, r0 - 0.004, 0.105, 24, 1).translate(0, -0.12, 0), navy), new Mesh(new CylinderGeometry(r0 + 0.004, r0 + 0.003, 0.014, 24, 1).translate(0, -0.075, 0), pale), tube, bulb, dial, rim, hand); this.cuff.visible = false;
    const rub = std('#E07A3F', 0.45); this.band.add(new Mesh(new TorusGeometry(1, 0.12, 8, 28).rotateX(Math.PI / 2), rub)); const k1 = new Mesh(new CapsuleGeometry(0.09, 0.42, 4, 8), rub), k2 = k1.clone(); k1.position.set(0.13, -0.08, 1.12); k1.rotation.z = 0.9; k2.position.set(-0.13, -0.08, 1.12); k2.rotation.z = -0.9; const kn = new Mesh(new SphereGeometry(0.17, 10, 8), rub); kn.position.set(0, 0, 1.1); this.band.add(k1, k2, kn); this.band.visible = false;
    for (let i = 0; i < 2; i++) { const m = new Mesh(new SphereGeometry(0.0062, 10, 6).scale(1.5, 0.45, 0.4), new MeshBasicMaterial({ color: '#2447B8' })); m.visible = false; m.userData.flat = true; this.marks.push(m); }
    for (const g of [this.cuff, this.band]) g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    for (const m of [...this.legs, ...this.long]) { m.castShadow = false; m.receiveShadow = true; }
  }
  /** off: how far the gown is drawn aside, 0..1. */
  update(dt: number, exposure: 'gown' | 'sleeves' | 'legs' | 'none', off: number) {
    const legs = exposure === 'legs' && off < 0.96, long = exposure === 'sleeves' && off < 0.96;
    this.legs.forEach((m, i) => { m.visible = legs && (i % 2 === 0 || off < 0.5); m.scale.y = i % 2 ? Math.max(0.02, 1 - off * 2) : Math.max(0.05, 1 - Math.max(0, off - 0.3) * 1.35); });
    this.long.forEach((m, i) => { m.visible = long && (i % 2 === 0 || off < 0.55); m.scale.y = i % 2 ? Math.max(0.02, 1 - off * 1.9) : 1 - off * 0.45; });
    for (const r of this.rolls) { r.visible = exposure === 'sleeves' && off > 0.7; r.scale.set(1, smooth(0.7, 1, off) || 0.01, 1); }
    this.cuffT = Math.max(0, this.cuffT - dt); const p = 1 + Math.sin(Math.min(1, this.cuffT) * Math.PI) * 0.07; this.cuff.scale.set(p, 1, p);
  }
  wearCuff(i: 0 | 1) { this.L.upper[i].add(this.cuff); this.cuff.rotation.y = (i ? 1 : -1) * 0.75; this.cuff.visible = true; this.cuffT = 1; }
  tie(t: Target) { const i = t.endsWith('L') ? 1 : 0, knee = t.startsWith('knee'), hi = t.startsWith('sfj'); this.L.thigh[i].add(this.band); this.band.position.y = hi ? -0.075 : knee ? -0.33 : -0.24; this.band.scale.setScalar(hi ? 0.094 : knee ? 0.062 : 0.072); this.band.visible = true; }
  get tied() { return this.band.visible; }
  untie() { this.band.visible = false; }
  unwrap() { this.cuff.visible = this.band.visible = false; for (const m of this.marks) m.visible = false; }
}

/** Veins, ulcers and black toes, placed where this case says they are. */
export function legSigns(L: Limbs, c: PatientCase) {
  const k = c.look ?? {}, id = c.id;
  if (k.varicose) {
    const where = id.includes('ssv') ? 'ssvL' : /post|left/.test(id) ? 'gsvL' : 'gsvR', i = where.endsWith('L') ? 1 : 0, s = i ? 1 : -1, blue = std('#5B6CA6', 0.5);
    const run = (o: Object3D, pts: Vector3[], r: number, amp: number, axis: Vector3) => { const q: Vector3[] = []; const cv = new CatmullRomCurve3(pts); for (let j = 0; j <= 26; j++) { const p = cv.getPoint(j / 26); q.push(p.addScaledVector(axis, Math.sin(j * 1.25) * amp * Math.sin((j / 26) * Math.PI))); } const m = new Mesh(new TubeGeometry(new CatmullRomCurve3(q), 90, r, 6), blue); m.receiveShadow = true; m.castShadow = false; o.add(m); };
    if (where === 'ssvL') { run(L.shin[i], [v(0.004, -0.02, -0.052), v(0, -0.08, -0.064), v(-0.004, -0.15, -0.064), v(0.006, -0.22, -0.053), v(0.016, -0.29, -0.043)], 0.0042, 0.013, v(1, 0, 0)); run(L.shin[i], [v(-0.006, -0.1, -0.064), v(-0.024, -0.15, -0.06), v(-0.028, -0.2, -0.05)], 0.003, 0.006, v(0.8, 0, -0.3)); }
    else { run(L.thigh[i], [v(-s * 0.052, -0.2, 0.034), v(-s * 0.049, -0.27, 0.03), v(-s * 0.046, -0.35, 0.02)], 0.004, 0.009, v(0, 0, 1)); run(L.shin[i], [v(-s * 0.044, 0.01, 0.014), v(-s * 0.044, -0.07, 0.014), v(-s * 0.042, -0.15, 0.012), v(-s * 0.037, -0.23, 0.014), v(-s * 0.034, -0.3, 0.016)], 0.004, 0.011, v(0, 0, 1)); run(L.shin[i], [v(-s * 0.04, -0.11, 0.024), v(-s * 0.03, -0.15, 0.036), v(-s * 0.026, -0.2, 0.034)], 0.003, 0.005, v(s, 0, 0.4)); }
  }
  if (k.ulcer) {
    const sore = (o: Object3D, at: Vector3, n: Vector3, r: number, rim: string, base: string) => { const g = new Group(), disc = (q: number, z: number, col: string) => { const m = new Mesh(new SphereGeometry(1, 18, 8).scale(q, q * 0.88, 0.0035), std(col, 0.55)); m.position.z = z; m.receiveShadow = true; g.add(m); }; disc(r, 0, rim); disc(r * 0.72, 0.0016, base); disc(r * 0.3, 0.003, new Color(base).lerp(new Color('#FFE3B0'), 0.35).getStyle()); g.position.copy(at); g.quaternion.setFromUnitVectors(v(0, 0, 1), n.normalize()); o.add(g); };
    if (id.includes('aortoiliac')) for (const j of [3, 4]) { const u = j - 2, m = new Mesh(new SphereGeometry(1, 14, 10).scale(0.0118, 0.0118, 0.019), std('#1D181A', 0.75)); m.position.set(0.003 + u * 0.0165, -0.057, 0.127 - j * 0.0065); L.foot[1].add(m); }
    else if (id.includes('neuropathic')) sore(L.foot[1], v(0.004, -0.0765, 0.086), v(0, -1, 0.05), 0.0135, '#E8D6A8', '#C4383C');
    else if (id.includes('post')) sore(L.shin[1], v(-0.0465, -0.3, 0.006), v(-1, 0, 0.12), 0.019, '#8A4A3A', '#C8504A');
    else sore(L.foot[0], v(0.012, -0.066, -0.036), v(0.25, -0.75, -0.6), 0.013, '#B0564E', '#8B8784');
  }
}

export interface Lump { group: Group; parent: Object3D; at: Vector3; n: Vector3; r: number; live: boolean; mat: MeshStandardMaterial; side: number }
/** live: it answers as 'lump' and 'lumpEdge'. The others are part of the anatomy under the finger (a thyroid nodule, a hernia). */
export function makeLump(t: Target, L: Limbs, look: Look, where: (t: Target) => { p: Vector3; n: Vector3 }, clothed: boolean): Lump | null {
  const s = t.endsWith('L') ? 1 : -1, skin = look.skin.clone(), O = { upperArmL: [L.upper[1], 0.022], upperArmR: [L.upper[0], 0.022], postUpperR: [L.chest, 0.0145], postUpperL: [L.chest, 0.0145], wristR: [L.fore[0], 0.0135], wristL: [L.fore[1], 0.0135], nodesL: [L.chest, 0.018], nodesR: [L.chest, 0.018], thyroidR: [L.chest, 0.0165], thyroidL: [L.chest, 0.0165], groinR: [L.hips, 0.029], groinL: [L.hips, 0.029] } as Partial<Record<Target, [Object3D, number]>>;
  const o = O[t]; if (!o) return null; const [parent, r] = o, back = t.startsWith('post'), node = t.startsWith('nodes'), groin = t.startsWith('groin'), arm = t.startsWith('upperArm'), g = new Group();
  let at: Vector3, n: Vector3;
  if (arm) { at = v(s * (0.048 + look.limb + look.muscle * 0.012), -0.13, 0.012); n = v(s, 0, 0.12); } else if (t.startsWith('wrist')) { at = v(s * 0.002, -0.222, -0.0245); n = v(0, 0, -1); } else { const q = where(t); at = q.p; n = q.n; }
  n.normalize(); const red = skin.clone().lerp(new Color('#D8433A'), 0.55), col = back ? red : groin && clothed ? look.shorts.clone() : skin.clone().lerp(look.blush, 0.45), mat = new MeshStandardMaterial({ color: col, roughness: groin ? 0.85 : 0.42 });
  const f = (x: number, y: number, z: number) => ell(x, y, z, 0, 0, 0, r * (arm ? 1.0 : 1.02), r * (arm ? 1.28 : groin ? 1.25 : 1), r * (groin ? 0.62 : 0.72)) + (node ? Math.sin(x * 330) * Math.sin(y * 290 + 1) * 0.0017 : arm ? Math.sin(x * 190) * Math.sin(y * 170) * 0.0006 : 0);
  const m = new Mesh(mesh(f, [-r * 1.4, -r * 1.5, -r], [r * 1.4, r * 1.5, r], r * 0.16), mat); m.castShadow = m.receiveShadow = true; g.add(m);
  if (back) { const p = new Mesh(new SphereGeometry(0.0019, 8, 6), std('#2A1614')); p.position.z = r * 0.71; g.add(p); const halo = new Mesh(new SphereGeometry(1, 20, 8).scale(r * 1.75, r * 1.75, 0.003), new MeshStandardMaterial({ color: red, transparent: true, opacity: 0.45, roughness: 0.6, depthWrite: false })); g.add(halo); }
  g.position.copy(at).addScaledVector(n, -r * 0.08); g.quaternion.setFromUnitVectors(v(0, 0, 1), n); if (arm) g.rotateZ(0); parent.add(g);
  return { group: g, parent, at: at.clone(), n, r, live: arm || back || node || t.startsWith('wrist'), mat, side: s };
}

export class Prop {
  readonly cup = new Group(); readonly cap = new Group(); readonly lid = new Group(); readonly coin: Mesh;
  constructor(left: Object3D, right: Object3D) {
    // held in his left hand, in the left hand's frame; the lid and the coin are in his right
    const glass = new MeshStandardMaterial({ color: '#BFE5EE', roughness: 0.1, transparent: true, opacity: 0.75 }), water = std('#7FC7E3', 0.1), teal = std('#2F7A70', 0.5), white = std('#F6F4EA', 0.5);
    const body = new Mesh(new CylinderGeometry(0.03, 0.024, 0.075, 18), glass), w = new Mesh(new CylinderGeometry(0.026, 0.0225, 0.045, 16), water); w.position.y = -0.012; this.cup.add(body, w);
    const jar = new Mesh(new CylinderGeometry(0.027, 0.027, 0.075, 18), std('#E98A3A', 0.35)), lab = new Mesh(new CylinderGeometry(0.0275, 0.0275, 0.034, 18), white), neck = new Mesh(new CylinderGeometry(0.02, 0.02, 0.014, 16), white); neck.position.y = 0.044; this.cap.add(jar, lab, neck);
    const lid = new Mesh(new CylinderGeometry(0.0245, 0.0245, 0.02, 14), teal); this.lid.add(lid);
    this.coin = new Mesh(new CylinderGeometry(0.0125, 0.0125, 0.0026, 20), new MeshStandardMaterial({ color: '#E9C25A', roughness: 0.25, metalness: 0.6 }));
    for (const g of [this.cup, this.cap]) { left.add(g); g.position.set(0.0, -0.075, 0.042); g.rotation.z = Math.PI / 2; g.visible = false; }
    this.lid.position.set(0.0, -0.13, 0.055); this.lid.rotation.x = 0.35; right.add(this.lid, this.coin); this.coin.position.set(-0.026, -0.128, 0.052); this.coin.rotation.set(1.2, 0, 0.4); this.lid.visible = this.coin.visible = false;
    for (const g of [this.cap, this.lid, this.coin]) g.traverse((o) => { o.castShadow = true; });
  }
  show(p: 'cup' | 'cap' | 'coin' | null) { this.cup.visible = p === 'cup'; this.cap.visible = this.lid.visible = p === 'cap'; this.coin.visible = p === 'coin'; }
}
