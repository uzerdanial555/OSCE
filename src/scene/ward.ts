/** The night ward: bed, curtains, window, monitor, hand-rub stand and small clutter. */
import {
  BufferAttribute, CanvasTexture, CapsuleGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, HemisphereLight, DirectionalLight, LatheGeometry, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace, SphereGeometry, SpotLight, TorusGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { box, mesh, smooth } from './sdf';
import { MATTRESS } from './patient';

const C = { curtain: '#17453F', night: '#0B1F24', linen: '#F1F3EC', gown: '#8DB9D8', heart: '#E8464E', yellow: '#F4C542', ink: '#1C2B3A' };
const std = (color: string, roughness = 0.6, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
const rbox = (w: number, h: number, d: number, r: number, m: MeshStandardMaterial, x = 0, y = 0, z = 0) => { const o = new Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m); o.position.set(x, y, z); return o; };
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

export class Ward {
  readonly group = new Group();
  readonly dispenser = new Group(); readonly folded = new Group(); readonly window = new Group(); readonly near: Mesh[] = []; readonly fill = new DirectionalLight('#FFEFE0', 1.0);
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
    const [fc, fx] = canvas(256, 256); const gr = fx.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#5E7C78'); gr.addColorStop(0.45, '#2C4C4B'); gr.addColorStop(1, C.night); fx.fillStyle = gr; fx.fillRect(0, 0, 256, 256);
    const ft = new CanvasTexture(fc); ft.colorSpace = SRGBColorSpace;
    const floor = new Mesh(new CircleGeometry(5, 40), new MeshStandardMaterial({ map: ft, roughness: 0.7 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);

    // Curtains: single-sided, so a camera behind them simply sees through.
    const curtain = (w: number, x: number, z: number, ry: number, folds: number, rail = true) => {
      const geo = new PlaneGeometry(w, 2.7, Math.round(w * 26), 6), p = geo.getAttribute('position'), col = new Float32Array(p.count * 3), c = new Color();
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
    const [wc, w] = canvas(512, 384); const sky = w.createLinearGradient(0, 0, 0, 384); sky.addColorStop(0, '#0A1B2C'); sky.addColorStop(0.7, '#1B3A4C'); sky.addColorStop(1, '#3A4E55'); w.fillStyle = sky; w.fillRect(0, 0, 512, 384);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    w.fillStyle = '#F6EFD2'; w.beginPath(); w.arc(390, 70, 20, 0, 7); w.fill(); w.fillStyle = '#0D2031'; w.beginPath(); w.arc(381, 64, 18, 0, 7); w.fill();
    for (let layer = 0; layer < 2; layer++) for (let x = -10; x < 520;) {
      const bw = 34 + rnd() * 44, h = (layer ? 90 : 150) + rnd() * 110; w.fillStyle = layer ? '#0B1B24' : '#13293A'; w.fillRect(x, 384 - h, bw, h);
      for (let yy = 384 - h + 9; yy < 380; yy += 12) for (let xx = x + 6; xx < x + bw - 7; xx += 10) if (rnd() > 0.6) { w.fillStyle = ['#F4C542', '#FFE3A1', '#9FD3E0', '#F2A65A'][(rnd() * 4) | 0]; w.globalAlpha = 0.35 + rnd() * 0.6; w.fillRect(xx, yy, 4.5, 6); w.globalAlpha = 1; }
      x += bw + 3;
    }
    const ct = new CanvasTexture(wc); ct.colorSpace = SRGBColorSpace;
    const city = new Mesh(new PlaneGeometry(4.6, 3.1), new MeshBasicMaterial({ map: ct, fog: false })); city.position.set(3.3, 1.45, 0.3); city.rotation.y = -Math.PI / 2; this.window.add(city);
    const mull = std('#30484C', 0.6); for (const [y, z, h, d] of [[1.38, 0.25, 2.7, 0.045], [0.55, 0.25, 0.07, 2.2], [1.7, 0.25, 0.04, 2.2]] as const) { const b = new Mesh(new RoundedBoxGeometry(0.05, h, d, 1, 0.01), mull); b.position.set(1.95, y, z); this.window.add(b); }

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
    mon.add(rbox(0.42, 0.32, 0.08, 0.03, shell, 0, 0, 0), rbox(0.38, 0.268, 0.01, 0.004, dark, 0, 0, 0.037), scr); mon.position.set(0.86, 1.4, -0.72); mon.rotation.set(0.04, -1.02, 0, 'YXZ');
    const mp = new Mesh(new CylinderGeometry(0.018, 0.018, 1.3, 10), steel); mp.position.set(0.9, 0.65, -0.74); const mb = new Mesh(new CylinderGeometry(0.17, 0.19, 0.03, 24), dark); mb.position.set(0.9, 0.015, -0.74);
    const mg = new Group(); mg.add(mon, mp, mb); g.add(mg); this.clutter.push({ o: mg, p: new Vector3(0.87, 1.45, -0.72), r: 0.42 });

    // Drip stand
    const iv = new Group(), ip = new Mesh(new CylinderGeometry(0.011, 0.011, 1.95, 10), steel); ip.position.y = 0.98; const arm = new Mesh(new CylinderGeometry(0.007, 0.007, 0.26, 8), steel); arm.rotation.z = Math.PI / 2; arm.position.y = 1.94;
    const bag = rbox(0.12, 0.2, 0.04, 0.019, new MeshStandardMaterial({ color: '#D9F1F0', roughness: 0.15, transparent: true, opacity: 0.75 }), 0.1, 1.78, 0); const ibase = new Mesh(new CylinderGeometry(0.15, 0.17, 0.025, 20), dark); ibase.position.y = 0.012;
    iv.add(ip, arm, bag, rbox(0.075, 0.07, 0.044, 0.004, std('#FFFFFF', 0.8), 0.1, 1.79, 0), ibase); iv.position.set(0.95, 0, -0.15); g.add(iv); this.clutter.push({ o: iv, p: new Vector3(0.95, 1.4, -0.15), r: 0.42 });

    // Bedside cabinet: water, a kopi flask, get-well flowers
    const cab = new Group(); cab.add(rbox(0.42, 0.62, 0.38, 0.02, std('#C9A27A', 0.65), 0, 0.33, 0), rbox(0.45, 0.03, 0.41, 0.012, frame, 0, 0.655, 0), rbox(0.36, 0.17, 0.01, 0.004, wood, 0, 0.5, 0.192), rbox(0.1, 0.014, 0.02, 0.005, steel, 0, 0.53, 0.2));
    const vase = new Mesh(new LatheGeometry([[0, 0], [0.035, 0], [0.045, 0.05], [0.026, 0.11], [0.034, 0.13]].map(([a, b]) => new Vector2(a, b)), 18), std('#F1F3EC', 0.3)); vase.position.set(-0.08, 0.67, -0.04); cab.add(vase);
    const fl = [std('#E8464E', 0.7), std(C.yellow, 0.7), std('#F1A9B4', 0.7)], stem = std('#3F7F5A', 0.8);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 0.035 + (i % 2) * 0.03, h = 0.9 + (i % 3) * 0.045, m = new Mesh(new SphereGeometry(0.032, 12, 8), fl[i % 3]); m.scale.y = 0.75; m.position.set(-0.08 + Math.cos(a) * r, h, -0.04 + Math.sin(a) * r); const s = new Mesh(new CylinderGeometry(0.004, 0.004, h - 0.74, 5), stem); s.position.set(-0.08 + Math.cos(a) * r * 0.55, (h + 0.74) / 2, -0.04 + Math.sin(a) * r * 0.55); s.rotation.set(Math.sin(a) * r * 2.6, 0, -Math.cos(a) * r * 2.6); cab.add(m, s); }
    const cup = new Mesh(new CylinderGeometry(0.03, 0.024, 0.08, 16), new MeshStandardMaterial({ color: '#BFE5EE', roughness: 0.1, transparent: true, opacity: 0.7 })); cup.position.set(0.1, 0.71, 0.08); cab.add(cup);
    cab.position.set(-0.82, 0, -1.3); cab.rotation.y = 0.15; g.add(cab); this.clutter.push({ o: cab, p: new Vector3(-0.82, 0.6, -1.3), r: 0.5 });

    // Slippers, waiting for him
    for (const x of [0, 0.13]) { const s = new Group(); s.add(rbox(0.095, 0.022, 0.25, 0.01, std('#3E8E9A', 0.9))); const t = new Mesh(new SphereGeometry(0.052, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#58AAB4', 0.95)); t.scale.set(0.95, 1, 1.25); t.position.set(0, 0.006, 0.045); s.add(t); s.position.set(-0.62 + x, 0.013, 0.12 + x * 0.3); s.rotation.y = 2.75 + x; g.add(s); }

    g.traverse((o) => { const m = o as Mesh; if (!m.isMesh || m.material === inv) return; const mt = m.material as MeshStandardMaterial; if (mt.transparent || !mt.isMeshStandardMaterial) return; m.receiveShadow = true; m.castShadow = m !== floor && m.geometry.type !== 'PlaneGeometry'; });

    // One warm shadow-casting lamp, a cool sky fill, a cool rim from the window.
    this.spot = new SpotLight('#FFEBD0', 44, 9, 0.62, 0.75, 2); this.spot.position.set(-0.75, 3.35, 0.95); this.spot.target.position.set(0.05, 0.6, 0.0);
    this.spot.castShadow = true; this.spot.shadow.mapSize.set(1024, 1024); this.spot.shadow.camera.near = 1.4; this.spot.shadow.camera.far = 4.6; this.spot.shadow.bias = -0.0006; this.spot.shadow.normalBias = 0.012; this.spot.shadow.radius = 2.5;
    this.hemi = new HemisphereLight('#A9CBD6', '#2A3F3C', 0.95);
    const rim = new DirectionalLight('#8FC6E8', 1.1); rim.position.set(2.5, 1.9, -1.2);
        g.add(this.spot, this.spot.target, this.hemi, rim, this.fill);
    this.drawMonitor(true);
  }

  squirt() {
    this.pumpT = 1; const at = this.dispenser.localToWorld(new Vector3(-0.09, 1.1, 0));
    this.drops.forEach((d, i) => { d.t = 0.7 + i * 0.04; d.m.visible = true; d.m.position.copy(at); d.v.set(-0.25 - Math.sin(i * 2.1) * 0.22, 0.35 + (i % 3) * 0.2, Math.cos(i * 1.7) * 0.25); });
  }
  popFolded(on: boolean) { this.folded.visible = on; this.folded.scale.setScalar(on ? 0.01 : 1); }

  update(dt: number, back: number, roll: number) {
    this.rest.rotation.x = (back * Math.PI) / 180;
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
