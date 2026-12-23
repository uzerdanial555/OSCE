/** The ward in the golden hour: bed, curtains, window, monitor, hand-rub stand and small clutter. */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, HemisphereLight, DirectionalLight, LatheGeometry, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace, SphereGeometry, SpotLight, Sprite, SpriteMaterial, TorusGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, mesh, smooth } from './sdf';
import { MATTRESS } from './patient';

const C = { curtain: '#5E8570', night: '#33231F', linen: '#F1F3EC', gown: '#8DB9D8', heart: '#E8464E', yellow: '#F4C542', ink: '#1C2B3A' };
const std = (color: string, roughness = 0.6, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
const rbox = (w: number, h: number, d: number, r: number, m: MeshStandardMaterial, x = 0, y = 0, z = 0) => { const o = new Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m); o.position.set(x, y, z); return o; };
/** Merge the plain, never-moving meshes under a group into one per look, to keep draw calls down on phones. */
function bake(root: Group, keep: Object3D[]) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), sets = new Map<string, { mat: MeshStandardMaterial; cast: boolean; geos: BufferGeometry[] }>(), gone: Mesh[] = [];
  const walk = (o: Object3D) => {
    if (keep.includes(o)) return; for (const c of o.children) walk(c);
    const m = o as Mesh, t = m.material as MeshStandardMaterial; if (!m.isMesh || !m.visible || !t.isMeshStandardMaterial || t.map || t.vertexColors || t.transparent || t.side === DoubleSide) return;
    const key = [t.color.getHexString(), t.roughness, t.metalness, m.castShadow].join(), g = m.geometry.clone(); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); if (!g.index) g.setIndex([...Array(g.getAttribute('position').count).keys()]);
    const s = sets.get(key) ?? { mat: t, cast: m.castShadow, geos: [] }; s.geos.push(g); sets.set(key, s); gone.push(m);
  };
  for (const c of [...root.children]) walk(c);
  for (const m of gone) { m.removeFromParent(); m.geometry.dispose(); }
  for (const s of sets.values()) { const m = new Mesh(mergeGeometries(s.geos), s.mat); m.castShadow = s.cast; m.receiveShadow = true; root.add(m); }
}
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

export class Ward {
  readonly group = new Group();
  readonly dispenser = new Group(); readonly folded = new Group(); readonly window = new Group(); readonly near: Mesh[] = []; readonly fill = new DirectionalLight('#FFF4EA', 1.0);
  readonly dispenserProxy: Mesh; readonly foldedProxy: Mesh;
  /** Things that hide when they come between the camera and the patient. */
  readonly clutter: { o: Object3D; p: Vector3; r: number }[] = [];
  /** Solid bed parts that stop a touch from going through. */
  readonly occluders: Mesh[] = [];
  readonly spot: SpotLight; readonly hemi: HemisphereLight;
  private rest = new Group(); private pillow: Mesh; private pump = new Group(); private pumpT = 0;
  private drops: { m: Mesh; v: Vector3; t: number }[] = [];
  private mon: CanvasRenderingContext2D; private monTex: CanvasTexture; private monAt = 0; private beat = 0; private nextBeat = 0.8; private trace = new Float32Array(120); private head = 0; private acc = 0;
  hr = 72; irregular = false; flat = false;

  constructor() {
    const g = this.group, steel = std('#B9C6C8', 0.32, 0.55), frame = std('#D9E2DF', 0.5), dark = std('#22343A', 0.7), linen = std(C.linen, 0.92), wood = std('#B98A5C', 0.6);

    // Floor with a painted pool of light.
    const [fc, fx] = canvas(1024, 1024); const gr = fx.createRadialGradient(512, 512, 40, 512, 512, 512); gr.addColorStop(0, '#C09470'); gr.addColorStop(0.42, '#8A6248'); gr.addColorStop(1, '#46322B'); fx.fillStyle = gr; fx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 64; i++) { fx.fillStyle = `rgba(60,32,18,${0.03 + ((i * 7) % 5) * 0.022})`; fx.fillRect(i * 16, 0, 16, 1024); fx.fillStyle = 'rgba(50,28,18,.3)'; fx.fillRect(i * 16, 0, 1, 1024); for (let j = 0; j < 7; j++) fx.fillRect(i * 16, (i * 353 + j * 149) % 1024, 16, 1.5); }
    const ft = new CanvasTexture(fc); ft.colorSpace = SRGBColorSpace;
    const floor = new Mesh(new CircleGeometry(5, 40), new MeshStandardMaterial({ map: ft, roughness: 0.7 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);

    // Curtains: single-sided, so a camera behind them simply sees through.
    const curtain = (w: number, x: number, z: number, ry: number, folds: number, rail = true) => {
      const geo = new PlaneGeometry(w, 2.7, Math.round(w * 19), 4), p = geo.getAttribute('position'), col = new Float32Array(p.count * 3), c = new Color();
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i), h = p.getY(i), a = u * folds + Math.sin(u * 3.1) * 0.8, s = Math.sin(a);
        p.setZ(i, s * 0.055 * (1 - h * 0.12) + Math.sin(a * 2.3) * 0.012);
        c.set(C.curtain).multiplyScalar(1.25 * (0.62 + 0.5 * (s * 0.5 + 0.5)) * (0.55 + 0.6 * smooth(-1.4, 0.6, h))); col.set([c.r, c.g, c.b], i * 3);
      }
      geo.setAttribute('color', new BufferAttribute(col, 3)); geo.computeVertexNormals();
      const m = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); m.position.set(x, 1.38, z); m.rotation.y = ry; m.receiveShadow = true; g.add(m);
      if (!rail) { this.near.push(m); return; } const bar = new Mesh(new CylinderGeometry(0.014, 0.014, w, 8), steel); bar.rotation.set(0, ry, Math.PI / 2, 'YXZ'); bar.position.set(x, 2.74, z); (x > 1 ? this.window : g).add(bar);
    };
    curtain(1.5, 1.75, -1.35, -Math.PI / 2, 24); curtain(1.35, 1.75, 1.75, -Math.PI / 2, 24);
    curtain(3.7, 0, -2.05, 0, 23); curtain(4.4, -2.5, 0.1, Math.PI / 2, 22, false); curtain(3.8, -0.4, 2.9, Math.PI, 22, false); g.add(this.window);

    // City at night, seen through the gap in the curtains.
    const [wc, w] = canvas(512, 384); const sky = w.createLinearGradient(0, 0, 0, 384); sky.addColorStop(0, '#6E6AA0'); sky.addColorStop(0.35, '#E08A78'); sky.addColorStop(0.68, '#FFB763'); sky.addColorStop(1, '#FFE0A0'); w.fillStyle = sky; w.fillRect(0, 0, 512, 384);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    w.fillStyle = 'rgba(255,240,190,.35)'; w.beginPath(); w.arc(300, 200, 58, 0, 7); w.fill(); w.fillStyle = '#FFF3C4'; w.beginPath(); w.arc(300, 200, 34, 0, 7); w.fill(); w.fillStyle = 'rgba(255,214,180,.55)'; for (const [x, y, l] of [[60, 70, 120], [110, 84, 90], [330, 52, 130], [400, 110, 80]]) { w.beginPath(); w.roundRect(x, y, l, 11, 6); w.fill(); }
    for (let layer = 0; layer < 2; layer++) for (let x = -10; x < 520;) {
      const bw = 34 + rnd() * 44, h = (layer ? 90 : 150) + rnd() * 110; w.fillStyle = layer ? '#B06C62' : '#DB9270'; w.fillRect(x, 384 - h, bw, h);
      for (let yy = 384 - h + 9; yy < 380; yy += 12) for (let xx = x + 6; xx < x + bw - 7; xx += 10) if (rnd() > 0.66) { w.fillStyle = ['#FFD875', '#FFEBB5', '#FFC46B', '#FFF4D0'][(rnd() * 4) | 0]; w.globalAlpha = 0.35 + rnd() * 0.6; w.fillRect(xx, yy, 4.5, 6); w.globalAlpha = 1; }
      x += bw + 3;
    }
    const ct = new CanvasTexture(wc); ct.colorSpace = SRGBColorSpace;
    const city = new Mesh(new PlaneGeometry(4.6, 3.1), new MeshBasicMaterial({ map: ct, fog: false })); city.position.set(3.3, 1.45, 0.3); city.rotation.y = -Math.PI / 2; this.window.add(city);
    const mull = std('#A9774C', 0.6); for (const [y, z, h, d] of [[1.38, 0.25, 2.7, 0.045], [0.55, 0.25, 0.07, 2.2], [1.7, 0.25, 0.04, 2.2]] as const) { const b = new Mesh(new RoundedBoxGeometry(0.05, h, d, 1, 0.01), mull); b.position.set(1.95, y, z); this.window.add(b); }

    // Bed
    const bed = new Group(); g.add(bed);
    const seat = rbox(0.94, 0.13, 1.06, 0.05, linen, 0, MATTRESS - 0.065, 0.51), backRest = rbox(0.94, 0.13, 1.06, 0.05, linen, 0, -0.177, -0.5); this.occluders.push(seat, backRest);
    bed.add(rbox(0.84, 0.1, 0.4, 0.04, linen, 0, MATTRESS - 0.062, 0), seat, rbox(0.92, 0.07, 2.02, 0.03, frame, 0, 0.42, 0.0), rbox(0.5, 0.12, 1.3, 0.04, dark, 0, 0.32, 0));
    for (const x of [-0.4, 0.4]) for (const z of [-0.85, 0.88]) {
      const leg = new Mesh(new CylinderGeometry(0.022, 0.022, 0.32, 10), steel); leg.position.set(x, 0.24, z); bed.add(leg);
      const wh = new Mesh(new TorusGeometry(0.045, 0.02, 8, 16), dark); wh.position.set(x, 0.065, z); wh.rotation.y = Math.PI / 2; bed.add(wh);
    }
    const teal = std('#2F7A70', 0.5);
    const foot = new Group(); foot.add(rbox(0.96, 0.32, 0.045, 0.022, frame, 0, 0.55, 1.075), rbox(0.7, 0.17, 0.05, 0.02, teal, 0, 0.55, 1.077)); bed.add(foot);
    const headb = new Group(); headb.add(rbox(0.96, 0.62, 0.05, 0.024, frame, 0, 0.72, -1.07), rbox(0.72, 0.36, 0.056, 0.022, teal, 0, 0.78, -1.07)); bed.add(headb);
    this.clutter.push({ o: headb, p: new Vector3(0, 0.85, -1.07), r: 0.75 });
    const chart = new Group(); chart.add(rbox(0.21, 0.28, 0.012, 0.005, wood, 0, 0, 0), rbox(0.18, 0.23, 0.014, 0.003, std('#FBFAF3', 0.9), 0, -0.012, 0.002), rbox(0.07, 0.025, 0.022, 0.006, steel, 0, 0.128, 0.004)); chart.position.set(0.2, 0.54, 1.115); chart.rotation.x = -0.05; bed.add(chart);

    // Backrest section swings about the patient's hip axis so he never sinks into it.
    this.rest.position.set(0, MATTRESS + 0.112, 0.02); bed.add(this.rest);
    this.rest.add(backRest, rbox(0.86, 0.03, 0.98, 0.014, frame, 0, -0.256, -0.5));
    this.pillow = new Mesh(mesh((x, y, z) => box(x, y, z, 0.3, 0.062, 0.18, 0.06) - 0.012 * Math.cos(x * 5) * Math.cos(z * 8) + 0.03 * Math.exp(-(x * x * 45 + z * z * 40)) * (y > 0 ? 1 : 0), [-0.34, -0.1, -0.22], [0.34, 0.1, 0.22], 0.019), std('#FBFCF8', 0.95));
    this.pillow.position.set(0, -0.09, -0.8); this.rest.add(this.pillow);

    // Folded gown at the foot of the bed
    const cloth = std(C.gown, 0.88), trim = std(C.linen, 0.9);
    this.folded.add(rbox(0.25, 0.034, 0.17, 0.016, cloth, 0, 0.017, 0), rbox(0.24, 0.03, 0.165, 0.014, cloth, 0.003, 0.046, 0.001), rbox(0.05, 0.004, 0.168, 0.002, trim, 0.06, 0.062, 0.001));
    this.folded.position.set(0.3, MATTRESS, 0.93); this.folded.rotation.y = 0.12; this.folded.visible = false; bed.add(this.folded);
    const inv = new MeshBasicMaterial();
    this.foldedProxy = new Mesh(new RoundedBoxGeometry(0.3, 0.1, 0.22, 1, 0.01), inv); this.foldedProxy.position.y = 0.03; this.foldedProxy.visible = false; this.foldedProxy.userData = { fixed: 'gown' }; this.folded.add(this.foldedProxy);

    // Hand-rub stand
    const d = this.dispenser, yellow = std(C.yellow, 0.4), gel = new MeshStandardMaterial({ color: '#CDEFF2', roughness: 0.12, transparent: true, opacity: 0.82 });
    const pole = new Mesh(new CylinderGeometry(0.014, 0.014, 0.86, 10), steel); pole.position.y = 0.43; const base = new Mesh(new CylinderGeometry(0.12, 0.14, 0.025, 24), dark); base.position.y = 0.013;
    const bottle = new Mesh(new LatheGeometry([[0, 0], [0.05, 0], [0.056, 0.012], [0.056, 0.125], [0.045, 0.15], [0.02, 0.162], [0.02, 0.175], [0, 0.175]].map(([a, b]) => new Vector2(a, b)), 24), gel); bottle.position.y = 0.885;
    const label = new Mesh(new CylinderGeometry(0.0575, 0.0575, 0.075, 24, 1, true, Math.PI * 1.05, Math.PI * 0.95), yellow); label.position.y = 0.955; (label.material as MeshStandardMaterial).side = DoubleSide;
    const tray = new Mesh(new CylinderGeometry(0.085, 0.075, 0.022, 24), yellow); tray.position.y = 0.875;
    const neck = new Mesh(new CylinderGeometry(0.011, 0.011, 0.05, 10), std('#FFFFFF', 0.4)); neck.position.y = 1.075;
    const top = rbox(0.05, 0.022, 0.034, 0.01, yellow, 0, 1.1, 0), spout = new Mesh(new CapsuleGeometry(0.0085, 0.05, 4, 8), yellow); spout.rotation.z = Math.PI / 2 - 0.2; spout.position.set(-0.05, 1.1, 0);
    this.pump.add(neck, top, spout); d.add(pole, base, tray, bottle, label, this.pump); d.position.set(-0.72, 0, 0.98); d.rotation.y = 0.5; g.add(d);
    this.dispenserProxy = new Mesh(new CylinderGeometry(0.105, 0.105, 0.34, 10), inv); this.dispenserProxy.position.y = 1.0; this.dispenserProxy.visible = false; this.dispenserProxy.userData = { fixed: 'handrub' }; d.add(this.dispenserProxy);
    const dm = new MeshStandardMaterial({ color: '#E4FBFF', roughness: 0.05, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 7; i++) { const m = new Mesh(new SphereGeometry(0.008 + (i % 3) * 0.003, 8, 6), dm); m.visible = false; g.add(m); this.drops.push({ m, v: new Vector3(), t: 0 }); }

    // Monitor on a stand
    const mon = new Group(), shell = std('#E6ECE9', 0.45); const [mc, mx] = canvas(256, 176); this.mon = mx; this.monTex = new CanvasTexture(mc); this.monTex.colorSpace = SRGBColorSpace;
    const scr = new Mesh(new PlaneGeometry(0.36, 0.247), new MeshBasicMaterial({ map: this.monTex, toneMapped: false })); scr.position.z = 0.043;
    mon.add(rbox(0.42, 0.32, 0.08, 0.03, shell, 0, 0, 0), rbox(0.38, 0.268, 0.01, 0.004, dark, 0, 0, 0.037), scr); mon.position.set(1.02, 1.36, 0.06); mon.rotation.set(0.04, -1.2, 0, 'YXZ');
    const mp = new Mesh(new CylinderGeometry(0.018, 0.018, 1.3, 10), steel); mp.position.set(1.06, 0.63, 0.05); const mb = new Mesh(new CylinderGeometry(0.17, 0.19, 0.03, 24), dark); mb.position.set(1.06, 0.015, 0.05);
    const mg = new Group(); mg.add(mon, mp, mb); g.add(mg); this.clutter.push({ o: mg, p: new Vector3(1.03, 1.4, 0.05), r: 0.42 });

    // Drip stand
    const iv = new Group(), ip = new Mesh(new CylinderGeometry(0.011, 0.011, 1.95, 10), steel); ip.position.y = 0.98; const arm = new Mesh(new CylinderGeometry(0.007, 0.007, 0.26, 8), steel); arm.rotation.z = Math.PI / 2; arm.position.y = 1.94;
    const bag = rbox(0.12, 0.2, 0.04, 0.019, new MeshStandardMaterial({ color: '#D9F1F0', roughness: 0.15, transparent: true, opacity: 0.75 }), 0.1, 1.78, 0); const ibase = new Mesh(new CylinderGeometry(0.15, 0.17, 0.025, 20), dark); ibase.position.y = 0.012;
    iv.add(ip, arm, bag, rbox(0.075, 0.07, 0.044, 0.004, std('#FFFFFF', 0.8), 0.1, 1.79, 0), ibase);
    { const ink = new MeshBasicMaterial({ color: '#2F7A70' }); for (const f of [0, Math.PI, -Math.PI / 2]) { const face = new Group(); for (const s of [-1, 1]) { const e = new Mesh(new SphereGeometry(0.0055, 8, 6), ink); e.position.set(s * 0.014, 0.012, 0); face.add(e); } const m = new Mesh(new TorusGeometry(0.018, 0.0028, 6, 14, Math.PI * 0.8), ink); m.rotation.z = Math.PI * 1.1; m.position.y = -0.002; face.add(m); const h = new Group(); h.position.set(0.1, 1.79, 0); h.rotation.y = f; face.position.z = f === -Math.PI / 2 ? 0.041 : 0.024; h.add(face); iv.add(h); } } iv.position.set(1.12, 0, 0.55); g.add(iv); this.clutter.push({ o: iv, p: new Vector3(1.12, 1.4, 0.55), r: 0.42 });

    // Bedside cabinet: water, a kopi flask, get-well flowers
    const cab = new Group(); cab.add(rbox(0.42, 0.62, 0.38, 0.02, std('#C9A27A', 0.65), 0, 0.33, 0), rbox(0.45, 0.03, 0.41, 0.012, frame, 0, 0.655, 0), rbox(0.36, 0.17, 0.01, 0.004, wood, 0, 0.5, 0.192), rbox(0.1, 0.014, 0.02, 0.005, steel, 0, 0.53, 0.2));
    const vase = new Mesh(new LatheGeometry([[0, 0], [0.035, 0], [0.045, 0.05], [0.026, 0.11], [0.034, 0.13]].map(([a, b]) => new Vector2(a, b)), 18), std('#F1F3EC', 0.3)); vase.position.set(-0.08, 0.67, -0.04); cab.add(vase);
    const fl = [std('#E8464E', 0.7), std(C.yellow, 0.7), std('#F1A9B4', 0.7)], stem = std('#3F7F5A', 0.8);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 0.035 + (i % 2) * 0.03, h = 0.9 + (i % 3) * 0.045, m = new Mesh(new SphereGeometry(0.032, 12, 8), fl[i % 3]); m.scale.y = 0.75; m.position.set(-0.08 + Math.cos(a) * r, h, -0.04 + Math.sin(a) * r); const s = new Mesh(new CylinderGeometry(0.004, 0.004, h - 0.74, 5), stem); s.position.set(-0.08 + Math.cos(a) * r * 0.55, (h + 0.74) / 2, -0.04 + Math.sin(a) * r * 0.55); s.rotation.set(Math.sin(a) * r * 2.6, 0, -Math.cos(a) * r * 2.6); cab.add(m, s); }
    const cup = new Mesh(new CylinderGeometry(0.03, 0.024, 0.08, 16), new MeshStandardMaterial({ color: '#BFE5EE', roughness: 0.1, transparent: true, opacity: 0.7 })); cup.position.set(0.13, 0.71, 0.09); cab.add(cup); cab.add(this.duck());
    this.lamp(cab); this.hang(g); cab.position.set(-0.82, 0, -1.3); cab.rotation.y = 0.15; g.add(cab); this.clutter.push({ o: cab, p: new Vector3(-0.82, 0.6, -1.3), r: 0.5 });

    // Slippers, waiting for him
    for (const x of [0, 0.13]) { const s = new Group(); s.add(rbox(0.095, 0.022, 0.25, 0.01, std('#3E8E9A', 0.9))); const t = new Mesh(new SphereGeometry(0.052, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#58AAB4', 0.95)); t.scale.set(0.95, 1, 1.25); t.position.set(0, 0.006, 0.045); s.add(t); this.bunny(s); s.position.set(-0.62 + x, 0.013, 0.12 + x * 0.3); s.rotation.y = 2.75 + x; g.add(s); }

    const decor = new Group(); g.add(decor); this.cosy(decor);
    g.traverse((o) => { const m = o as Mesh; if (!m.isMesh || m.material === inv) return; const mt = m.material as MeshStandardMaterial; if (mt.transparent || !mt.isMeshStandardMaterial) return; m.receiveShadow = true; m.castShadow = m !== floor && m.geometry.type !== 'PlaneGeometry'; });
    decor.traverse((o) => { o.castShadow = false; }); cab.traverse((o) => { const m = o as Mesh; if (m.isMesh && m.geometry.type !== 'RoundedBoxGeometry') m.castShadow = false; });
    for (const r of [decor, cab, iv, headb, foot, d, mg]) bake(r, [this.pump, this.dispenserProxy]);
    bake(bed, [this.rest, headb, foot, chart, this.folded, ...this.occluders]);

    // One warm shadow-casting lamp, a cool sky fill, a cool rim from the window.
    this.spot = new SpotLight('#FFEBD2', 42, 9, 0.62, 0.75, 2); this.spot.position.set(-0.75, 3.35, 0.95); this.spot.target.position.set(0.05, 0.6, 0.0);
    this.spot.castShadow = true; this.spot.shadow.mapSize.set(1024, 1024); this.spot.shadow.camera.near = 1.4; this.spot.shadow.camera.far = 4.6; this.spot.shadow.bias = -0.0006; this.spot.shadow.normalBias = 0.012; this.spot.shadow.radius = 2.5;
    this.hemi = new HemisphereLight('#FFE6CC', '#6B4A38', 1.0);
    const rim = new DirectionalLight('#FFB469', 1.5); rim.position.set(2.6, 1.7, 0.4);
        g.add(this.spot, this.spot.target, this.hemi, rim, this.fill);
    this.drawMonitor(true);
  }

  /** Bedside lamp, kopi cup, get-well cards, plants and a bear who is also a patient. */
  private lamp(cab: Group) {
    const shade = new Mesh(new CylinderGeometry(0.055, 0.092, 0.11, 20, 1, true), new MeshBasicMaterial({ color: '#FFD493', side: DoubleSide, toneMapped: false })); shade.position.set(-0.13, 0.96, -0.1); const stem = new Mesh(new CylinderGeometry(0.008, 0.008, 0.2, 8), std('#B98A5C')), foot = new Mesh(new CylinderGeometry(0.045, 0.05, 0.016, 16), std('#B98A5C')); stem.position.set(-0.13, 0.8, -0.1); foot.position.set(-0.13, 0.68, -0.1); cab.add(shade, stem, foot);
    const glow = document.createElement('canvas'); glow.width = glow.height = 64; const q = glow.getContext('2d')!, r = q.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,205,120,.75)'); r.addColorStop(1, 'rgba(255,190,100,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64);
    const halo = new Sprite(new SpriteMaterial({ map: new CanvasTexture(glow), transparent: true, depthWrite: false })); halo.scale.set(0.62, 0.62, 1); halo.position.copy(shade.position); cab.add(halo);
  }
  private cosy(g: Group) {
    const pot = std('#C46F4A', 0.8), leaf = std('#5C9A5E', 0.7), leaf2 = std('#7DB46C', 0.7);
    const plant = (x: number, z: number, s: number, to = g) => {
      const p = new Group(), a = new Mesh(new CylinderGeometry(0.12, 0.09, 0.2, 18), pot), rim = new Mesh(new CylinderGeometry(0.13, 0.13, 0.035, 18), pot); a.position.y = 0.1; rim.position.y = 0.2; p.add(a, rim);
      for (let i = 0; i < 9; i++) { const q = i * 2.4, h = 0.34 + (i % 3) * 0.14, l = new Mesh(new SphereGeometry(1, 8, 6), i % 2 ? leaf : leaf2); l.scale.set(0.055, h * 0.5, 0.014); l.position.set(Math.cos(q) * (0.05 + (i % 3) * 0.03), 0.2 + h * 0.45, Math.sin(q) * (0.05 + (i % 3) * 0.03)); l.rotation.set(Math.sin(q) * 0.5, -q, -Math.cos(q) * 0.5); p.add(l); }
      p.position.set(x, 0, z); p.scale.setScalar(s); to.add(p);
    };
    plant(1.5, 0.95, 1.25); const tub = new Group(); plant(-1.45, -1.6, 1.1, tub); bake(tub, []); this.group.add(tub); this.clutter.push({ o: tub, p: new Vector3(-1.45, 0.5, -1.6), r: 0.55 });
    // Cards taped to the headboard
    const card = (x: number, y: number, r: number, bg: string, ink: string, heart: boolean) => { const [c, k] = canvas(96, 72); k.fillStyle = bg; k.fillRect(0, 0, 96, 72); k.strokeStyle = k.fillStyle = ink; k.lineWidth = 5; k.lineCap = 'round'; k.beginPath(); if (heart) { k.moveTo(48, 58); k.bezierCurveTo(10, 34, 26, 10, 48, 28); k.bezierCurveTo(70, 10, 86, 34, 48, 58); k.fill(); } else { k.arc(48, 36, 22, 0, 7); k.stroke(); k.beginPath(); k.arc(48, 38, 11, 0.3, 2.84); k.stroke(); k.beginPath(); k.arc(40, 29, 3, 0, 7); k.arc(56, 29, 3, 0, 7); k.fill(); } const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; const m = new Mesh(new PlaneGeometry(0.13, 0.0975), new MeshStandardMaterial({ map: t, roughness: 0.9 })); m.position.set(x, y, -1.035); m.rotation.z = r; g.add(m); };
    card(-0.31, 0.93, 0.1, '#FFF6E0', '#E8464E', true); card(0.33, 0.95, -0.12, '#FFE3A1', '#2F7A70', false); card(0.22, 0.86, 0.07, '#F8D3D0', '#B5642F', true);
    // Bear, with a plaster
    const bear = new Group(), fur = std('#B97F4E', 0.95), pale = std('#E9C79A', 0.95), ink = std('#1D1512', 0.3), ball = (r: number, m: MeshStandardMaterial, x: number, y: number, z: number, sy = 1, sz = 1) => { const b = new Mesh(new SphereGeometry(r, 12, 8), m); b.scale.set(1, sy, sz); b.position.set(x, y, z); bear.add(b); return b; };
    ball(0.055, fur, 0, 0.055, 0); ball(0.047, fur, 0, 0.138, 0.004); ball(0.036, pale, 0, 0.055, 0.026, 1.1, 0.95); ball(0.019, pale, 0, 0.128, 0.044, 0.85); ball(0.006, ink, 0, 0.134, 0.062);
    for (const s of [-1, 1]) { ball(0.018, fur, s * 0.036, 0.178, 0); ball(0.0055, ink, s * 0.017, 0.147, 0.046); ball(0.021, fur, s * 0.055, 0.075, 0.018, 1.4); ball(0.025, fur, s * 0.036, 0.02, 0.055, 1, 1.3); ball(0.014, pale, s * 0.036, 0.022, 0.082, 1, 0.5); }
    const tape = rbox(0.034, 0.012, 0.004, 0.002, std('#FBE3CF', 0.9), 0.018, 0.17, 0.034); tape.rotation.set(-0.6, 0.2, 0.7); bear.add(tape); bear.position.set(-0.3, MATTRESS, 0.93); bear.rotation.y = -0.45; bake(bear, []); for (const m of bear.children) { m.receiveShadow = true; } this.group.add(bear); this.bear = bear; this.clutter.push({ o: bear, p: new Vector3(-0.3, 0.72, 0.93), r: 0.2 });
    // Kopi on the sill of the cabinet: thick cup, saucer, spoon
    const cup = std('#F4EFE4', 0.35), kopi = std('#4A2A18', 0.2), k = new Group(), body = new Mesh(new CylinderGeometry(0.033, 0.024, 0.05, 16), cup), top = new Mesh(new CircleGeometry(0.029, 16), kopi), sau = new Mesh(new CylinderGeometry(0.055, 0.04, 0.009, 18), cup), ear = new Mesh(new TorusGeometry(0.015, 0.0045, 6, 12), cup), band = new Mesh(new CylinderGeometry(0.0315, 0.0295, 0.01, 16, 1, true), std('#3E8E5A', 0.5)); body.position.y = 0.034; top.position.y = 0.0597; top.rotation.x = -Math.PI / 2; ear.position.set(0.037, 0.036, 0); band.position.y = 0.044; band.scale.setScalar(1.03); k.add(body, top, sau, ear, band); k.position.set(-0.68, 0.675, -1.2); g.add(k);
  }

  /** The slippers are rabbits. Nobody on the ward mentions it. */
  private bunny(s: Group) {
    const plush = std('#58AAB4', 0.95), inner = std('#F1A9B4', 0.9), ink = std('#15242A', 0.3);
    for (const e of [-1, 1]) {
      const ear = new Mesh(new CapsuleGeometry(0.012, 0.045, 4, 10), plush); ear.scale.z = 0.55; ear.position.set(e * 0.021, 0.075, 0.03); ear.rotation.set(-0.45, 0, -e * 0.22); s.add(ear);
      const pink = new Mesh(new CapsuleGeometry(0.006, 0.032, 4, 8), inner); pink.scale.z = 0.5; pink.position.set(e * 0.021, 0.076, 0.037); pink.rotation.copy(ear.rotation); s.add(pink);
      const eye = new Mesh(new SphereGeometry(0.0055, 8, 6), ink); eye.position.set(e * 0.018, 0.043, 0.088); s.add(eye);
    }
    const nose = new Mesh(new SphereGeometry(0.0065, 8, 6), inner); nose.position.set(0, 0.031, 0.105); s.add(nose);
  }
  /** Bath-time colleague, on the cabinet. */
  private duck(): Group {
    const g = new Group(), y = std(C.yellow, 0.35), o = std('#EE8434', 0.4), ink = std('#15242A', 0.2);
    const body = new Mesh(mesh((x, yy, z) => { const a = Math.hypot(x / 0.034, (yy - 0.026) / 0.026, z / 0.043) - 1, b = Math.hypot(x, yy - 0.066, z - 0.018) - 0.023, t = Math.hypot(x / 0.014, (yy - 0.045) / 0.012, (z + 0.042) / 0.018) - 1; return Math.min(a * 0.026, b, t * 0.012); }, [-0.045, -0.005, -0.07], [0.045, 0.1, 0.055], 0.0065), y); g.add(body);
    const beak = new Mesh(new SphereGeometry(0.01, 10, 6), o); beak.scale.set(1.1, 0.45, 1.2); beak.position.set(0, 0.062, 0.043); g.add(beak);
    for (const s of [-1, 1]) { const e = new Mesh(new SphereGeometry(0.0032, 8, 6), ink); e.position.set(s * 0.0125, 0.073, 0.036); g.add(e); }
    g.position.set(0.02, 0.672, 0.09); g.rotation.y = -0.5; return g;
  }

  /** The clock on its wall post, and the height chart he stands against. */
  readonly clock = new Group(); clockProxy!: Mesh; readonly wall = new Group(); private hands: Group[] = []; private minutes = 10 * 60 + 8; racing = false; bear: Object3D | null = null;
  private hang(g: Group) {
    const flat = (c: string) => new MeshBasicMaterial({ color: c, fog: false }), [cv, k] = canvas(256, 256); k.fillStyle = '#FFF8E8'; k.beginPath(); k.arc(128, 128, 126, 0, 7); k.fill(); k.strokeStyle = C.ink;
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, q = i % 5 ? 112 : 98; k.lineWidth = i % 5 ? 2.5 : 8; k.lineCap = 'round'; k.beginPath(); k.moveTo(128 + Math.sin(a) * q, 128 - Math.cos(a) * q); k.lineTo(128 + Math.sin(a) * 117, 128 - Math.cos(a) * 117); k.stroke(); }
    k.lineWidth = 6; k.beginPath(); k.arc(96, 150, 5, 0, 7); k.arc(160, 150, 5, 0, 7); k.fillStyle = C.ink; k.fill(); k.beginPath(); k.arc(128, 152, 17, 0.4, 2.74); k.stroke();
    const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; const face = new Mesh(new CircleGeometry(0.165, 40), new MeshBasicMaterial({ map: t, fog: false })), rim = new Mesh(new TorusGeometry(0.172, 0.02, 10, 40), flat('#2F7A70')), post = new Mesh(new CylinderGeometry(0.03, 0.03, 2.75, 12), std('#A9774C', 0.6)); post.position.set(0, -0.78, -0.05); this.clock.add(face, rim, post);
    for (const [len, w, c] of [[0.082, 0.011, C.ink], [0.122, 0.0075, C.ink], [0.13, 0.0035, C.heart]] as const) { const h = new Group(), m = new Mesh(new PlaneGeometry(w * 2, len), flat(c)); m.position.set(0, len / 2 - 0.014, 0.006 + this.hands.length * 0.003); h.add(m); this.hands.push(h); this.clock.add(h); }
    this.clockProxy = new Mesh(new CircleGeometry(0.21, 20), new MeshBasicMaterial()); this.clockProxy.position.z = 0.03; this.clockProxy.visible = false; this.clockProxy.userData = { fixed: 'clock' }; this.clock.add(this.clockProxy);
    this.clock.position.set(1.66, 2.12, -0.52); this.clock.rotation.y = -Math.PI / 2 + 0.03; g.add(this.clock);
    // Height chart: a cream panel with a giraffe-tall ruler
    const [wc, w] = canvas(256, 512); w.fillStyle = '#F7E9CF'; w.fillRect(0, 0, 256, 512); w.fillStyle = '#E3C79A'; w.fillRect(0, 470, 256, 42); w.fillStyle = w.strokeStyle = '#2F7A70'; w.font = '700 20px system-ui'; for (let i = 0; i <= 40; i++) { const y = 508 - i * 12.2; w.fillRect(0, y, i % 5 ? 16 : 34, 3); if (i % 10 === 0 && i) w.fillText(String(i * 5), 40, y + 8); }
    const wt = new CanvasTexture(wc); wt.colorSpace = SRGBColorSpace; const panel = new Mesh(new RoundedBoxGeometry(1.05, 2.1, 0.05, 2, 0.015), [0, 1, 2, 3].map(() => std('#EBD9B8', 0.9) as MeshStandardMaterial).concat([new MeshStandardMaterial({ map: wt, roughness: 0.9 }), std('#EBD9B8', 0.9)])); panel.position.y = 1.05; this.wall.add(panel); this.wall.visible = false; g.add(this.wall);
  }
  private spot2 = new Vector3(-0.72, 0, 0.98); private fold2 = new Vector3(0.3, MATTRESS, 0.93);
  /** Wheels the hand rub, and moves the folded clothes, to where he is now. */
  arrange(pose: string, now: boolean) {
    this.spot2.set(...(pose === 'sitEdge' ? [-0.98, 0, 0.55] : pose === 'standing' ? [-0.62, 0, 0.68] : [-0.72, 0, 0.98]) as [number, number, number]); this.fold2.set(...(pose === 'sitEdge' ? [-0.12, MATTRESS, 0.52] : pose === 'standing' ? [-0.28, MATTRESS, 0.45] : [0.3, MATTRESS, 0.93]) as [number, number, number]);
    if (now) { this.dispenser.position.copy(this.spot2); this.folded.position.copy(this.fold2); }
  }

  squirt() {
    this.pumpT = 1; const at = this.dispenser.localToWorld(new Vector3(-0.09, 1.1, 0));
    this.drops.forEach((d, i) => { d.t = 0.7 + i * 0.04; d.m.visible = true; d.m.position.copy(at); d.v.set(-0.25 - Math.sin(i * 2.1) * 0.22, 0.35 + (i % 3) * 0.2, Math.cos(i * 1.7) * 0.25); });
  }
  popFolded(on: boolean) { this.folded.visible = on; this.folded.scale.setScalar(on ? 0.01 : 1); }

  update(dt: number, back: number, roll: number) {
    this.rest.rotation.x = (back * Math.PI) / 180;
    this.dispenser.position.lerp(this.spot2, 1 - Math.exp(-dt * 6)); this.folded.position.lerp(this.fold2, 1 - Math.exp(-dt * 6));
    this.minutes += (dt * (this.racing ? 60 : 1)) / 60; const mi = this.minutes; this.hands[0].rotation.z = -(mi / 720) * Math.PI * 2; this.hands[1].rotation.z = -(mi / 60) * Math.PI * 2; this.hands[2].rotation.z = -mi * Math.PI * 2;
    const r = Math.abs(roll); this.pillow.position.y = -0.09 + r * 0.075; this.pillow.scale.y = 1 + r * 0.25;
    this.pumpT = Math.max(0, this.pumpT - dt * 3); this.pump.position.y = -Math.sin(this.pumpT * Math.PI) * 0.03;
    for (const d of this.drops) if (d.t > 0) { d.t -= dt; d.v.y -= dt * 2.6; d.m.position.addScaledVector(d.v, dt); d.m.visible = d.t > 0; }
    if (this.folded.visible) { const s = this.folded.scale.x; this.folded.scale.setScalar(s + (1 - s) * (1 - Math.exp(-dt * 9))); }
    this.beat += dt; if (this.beat > this.nextBeat) { this.beat = 0; this.nextBeat = (60 / this.hr) * (this.irregular ? 0.65 + Math.random() * 0.8 : 1); }
    this.acc += dt; let drew = false;
    while (this.acc > 1 / 45) { this.acc -= 1 / 45; this.trace[this.head] = this.flat ? 0 : ecg(this.beat - this.acc); this.head = (this.head + 1) % this.trace.length; drew = true; }
    if (drew && (this.monAt += dt) > 0.066) { this.monAt = 0; this.drawMonitor(); }
  }
  private drawMonitor(first = false) {
    const c = this.mon, n = this.trace.length; c.fillStyle = '#071A1C'; c.fillRect(0, 0, 256, 176);
    c.strokeStyle = this.flat ? C.heart : '#5BE3A6'; c.lineWidth = 3.5; c.lineJoin = 'round'; c.beginPath();
    for (let i = 0; i < n; i++) { const gap = (i - this.head + n) % n; const x = 8 + (i / n) * 168, y = 76 - this.trace[i] * 46; if (gap < 8 && !first) { c.moveTo(x, y); continue; } if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    c.fillStyle = this.flat ? C.heart : '#5BE3A6'; c.font = '700 50px "Bricolage Grotesque", system-ui, sans-serif'; c.textAlign = 'right'; c.fillText(this.flat ? '0' : String(Math.round(this.hr)), 246, 74);
    c.strokeStyle = '#6FC3E8'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 60; i++) { const y = 138 - (this.flat ? 0 : Math.max(0, Math.sin(i * 0.42 + this.head * 0.05)) * 15); if (i) c.lineTo(8 + i * 2.8, y); else c.moveTo(8, y); } c.stroke();
    this.monTex.needsUpdate = true;
  }
}
const bump = (t: number, a: number, w: number) => Math.exp(-(((t - a) / w) ** 2));
const ecg = (t: number) => bump(t, 0.08, 0.026) * 0.16 - bump(t, 0.17, 0.011) * 0.18 + bump(t, 0.2, 0.013) - bump(t, 0.232, 0.013) * 0.28 + bump(t, 0.4, 0.045) * 0.26;
