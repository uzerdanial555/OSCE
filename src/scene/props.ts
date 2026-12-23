/** What the student brings to the bedside: gloved hands, stethoscope, torch ring; plus the move arrows, guide rings and the soul. */
import {
  BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, RingGeometry, SRGBColorSpace, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import type { Tool } from '../types';
import { cap, clamp, ell, mesh, mirrorX, smin } from './sdf';
import { handGeometry } from './patient';

export class Props {
  readonly group = new Group();
  private hand = new Group(); private left = new Group(); private hammer = new Group(); private steth = new Group(); private bell: Object3D; private dia: Object3D; private ring: Mesh;
  private show = 0; private want = false; private tool: Tool = 'look'; private tapT = 0; private press = 0; private down = false; private t = 0;

  constructor() {
    const glove = new MeshStandardMaterial({ color: '#CFE6EE', roughness: 0.55 }), geo: BufferGeometry = handGeometry(false), geoL = mirrorX(geo);
    const cuff = new MeshStandardMaterial({ color: '#F4F7F6', roughness: 0.85 });
    const mk = (g: BufferGeometry) => { const o = new Group(), c = new Mesh(new CylinderGeometry(0.034, 0.038, 0.07, 18), cuff); c.position.y = 0.045; o.add(new Mesh(g, glove), c); return o; };
    // The hand geometry points its fingers down -y with the palm on +z. rotateX(PI) turns the fingers up and the palm onto the skin.
    // Palpating hand: fingertips meet the skin at the origin; local +z is out of the skin.
    const h = mk(geo); h.rotation.set(Math.PI, 0, 0); h.position.set(0, -0.15, 0.022); const hp = new Group(); hp.add(h); hp.rotation.x = -0.36; this.hand.add(hp);
    // Percussion: left hand flat, right middle finger strikes it.
    const l = mk(geoL); l.rotation.set(Math.PI, 0, 0); l.position.set(0.004, -0.13, 0.016); const lp = new Group(); lp.add(l); lp.rotation.z = -1.15; this.left.add(lp);
    const r = mk(geo); r.rotation.set(Math.PI, 0, 0); r.position.set(0, -0.16, 0.0); const rp = new Group(); rp.add(r); rp.rotation.x = -0.8; this.hammer.add(rp); this.hammer.position.set(0, 0, 0.036);
    // Stethoscope
    const steel = new MeshStandardMaterial({ color: '#D7DEE2', roughness: 0.22, metalness: 0.75 }), rubber = new MeshStandardMaterial({ color: '#23303A', roughness: 0.5 }), tube = new MeshStandardMaterial({ color: '#B8323C', roughness: 0.42 });
    const lathe = (p: [number, number][], m: MeshStandardMaterial) => { const o = new Mesh(new LatheGeometry(p.map(([a, b]) => new Vector2(a, b)), 28), m); o.rotation.x = Math.PI / 2; return o; };
    this.dia = new Group(); this.dia.add(lathe([[0, 0], [0.026, 0], [0.028, 0.004], [0.026, 0.01], [0.012, 0.014], [0.008, 0.02], [0, 0.021]], steel), new Mesh(new TorusGeometry(0.0265, 0.003, 8, 28), rubber)); this.dia.children[1].position.z = 0.003;
    this.bell = new Group(); this.bell.add(lathe([[0.012, 0], [0.018, 0], [0.0185, 0.004], [0.012, 0.014], [0.008, 0.024], [0, 0.026]], steel), new Mesh(new TorusGeometry(0.0172, 0.0028, 8, 24), rubber)); this.bell.children[1].position.z = 0.0025;
    const cv = new CatmullRomCurve3([new Vector3(0, 0, 0.022), new Vector3(0, -0.018, 0.034), new Vector3(0.012, -0.07, 0.05), new Vector3(0.05, -0.16, 0.085), new Vector3(0.11, -0.28, 0.16), new Vector3(0.16, -0.46, 0.28)]);
    this.steth.add(this.dia, this.bell, new Mesh(new TubeGeometry(cv, 40, 0.0062, 8), tube));
    this.ring = new Mesh(new RingGeometry(0.03, 0.034, 40), new MeshBasicMaterial({ color: '#FFF3C9', transparent: true, opacity: 0.8, depthTest: false })); this.ring.renderOrder = 5; this.ring.position.z = 0.012;
    this.group.add(this.hand, this.left, this.hammer, this.steth, this.ring);
    this.group.traverse((o) => { if ((o as Mesh).isMesh && o !== this.ring) o.castShadow = true; });
    this.group.visible = false;
  }
  set(tool: Tool) { this.tool = tool; }
  place(at: Vector3, n: Vector3, camUp: Vector3) {
    const y = camUp.clone().addScaledVector(n, -camUp.dot(n)); if (y.lengthSq() < 1e-4) y.set(0, 0, -1).addScaledVector(n, n.z); y.normalize();
    this.group.position.copy(at); this.group.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(y, n), y, n)); this.want = true;
  }
  hide() { this.want = false; }
  setDown(b: boolean) { this.down = b; }
  tap() { this.tapT = 1; }
  update(dt: number) {
    this.t += dt;
    const busy = this.tapT > 0; this.show += ((this.want || busy ? 1 : 0) - this.show) * (1 - Math.exp(-dt * 16));
    this.group.visible = this.show > 0.05 && this.tool !== 'move'; this.press += ((this.down ? 1 : 0) - this.press) * (1 - Math.exp(-dt * 14));
    const T = this.tool, s = clamp(this.show, 0.01, 1);
    this.hand.visible = T === 'hand'; this.left.visible = this.hammer.visible = T === 'percuss'; this.steth.visible = T === 'diaphragm' || T === 'bell'; this.dia.visible = T === 'diaphragm'; this.bell.visible = T === 'bell'; this.ring.visible = T === 'look';
    this.group.scale.setScalar(s);
    this.hand.position.z = 0.03 * (1 - this.press); this.steth.position.z = 0.022 * (1 - this.press);
    this.tapT = Math.max(0, this.tapT - dt * 2.7);
    const q = this.tapT, k = q > 0 ? Math.abs(Math.sin((1 - q) * Math.PI * 2)) : 0.55; this.hammer.rotation.x = -k * 0.35; this.hammer.position.z = 0.03 + k * 0.03;
    this.ring.scale.setScalar(1 + 0.05 * Math.sin(this.t * 4) + this.press * 0.25);
  }
}

const label = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return { c: c.getContext('2d')!, t }; };

/** Four screen-space arrows and the live backrest angle; a child of the camera. */
export class MoveGuide {
  readonly group = new Group();
  private arrows: { s: Sprite; dx: number; dy: number }[] = []; private read: Sprite; private r = label(256, 112); private last = ''; private a = 0; private readA = 0; private t = 0;
  constructor() {
    for (const [dx, dy, rot] of [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]] as const) {
      const { c, t } = label(128, 128); c.translate(64, 64); c.rotate(rot); c.fillStyle = 'rgba(11,31,36,.62)'; c.beginPath(); c.arc(0, 0, 58, 0, 7); c.fill();
      c.strokeStyle = '#F4C542'; c.lineWidth = 13; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 28); c.lineTo(0, -26); c.moveTo(-24, -4); c.lineTo(0, -28); c.lineTo(24, -4); c.stroke(); t.needsUpdate = true;
      const s = new Sprite(new SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, toneMapped: false })); s.renderOrder = 20; this.arrows.push({ s, dx, dy }); this.group.add(s);
    }
    this.read = new Sprite(new SpriteMaterial({ map: this.r.t, depthTest: false, transparent: true, fog: false, toneMapped: false })); this.read.renderOrder = 21; this.group.add(this.read);
  }
  /** w/h: size of the view plane at distance 1; pxh: canvas height in px. hint = the one arrow easy mode wants. */
  update(dt: number, on: boolean, dir: { x: number; y: number } | null, hint: { x: number; y: number } | null, text: string, w: number, h: number, pxh: number, still: boolean) {
    this.t += dt; const k = 1 - Math.exp(-dt * 12); this.a += ((on || hint ? 1 : 0) - this.a) * k; this.readA += ((text ? 1 : 0) - this.readA) * k; this.group.visible = this.a > 0.02;
    const px = h / pxh, cy = h * 0.065, rx = Math.min(w * 0.38, h * 0.3), ry = h * 0.255;
    for (const { s, dx, dy } of this.arrows) {
      const hot = dir ? Math.max(0, dir.x * dx + dir.y * dy) : 0, tip = hint ? Math.max(0, hint.x * dx + hint.y * dy) : 0;
      const wave = still ? 0.5 : (Math.sin(this.t * 4) + 1) / 2, push = (hot * 8 + tip * (4 + wave * 16) + (still ? 0 : Math.sin(this.t * 3) * 3)) * px;
      s.position.set(dx * (rx + push), cy + dy * (ry + push), -1); s.scale.setScalar((46 + hot * 16 + tip * 38) * px);
      s.material.opacity = this.a * (dir ? 0.35 + hot * 0.65 : hint ? Math.max(tip * (0.75 + wave * 0.25), on ? 0.3 : 0) : 0.9);
    }
    this.read.position.set(0, cy + ry - 66 * px, -1); this.read.scale.set(120 * px, 52 * px, 1); this.read.material.opacity = this.readA * this.a;
    if (text && text !== this.last) { this.last = text; const c = this.r.c; c.clearRect(0, 0, 256, 112); c.fillStyle = 'rgba(11,31,36,.8)'; c.beginPath(); c.roundRect(20, 6, 216, 100, 50); c.fill(); c.fillStyle = '#F1F3EC'; c.font = '700 66px "Bricolage Grotesque", system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(text, 134, 79); this.r.t.needsUpdate = true; }
  }
}

/** Easy mode: a pulsing ring and glow lying on the skin at each suggested place. */
export class GuideRings {
  readonly group = new Group(); private pool: { g: Group; ring: Mesh; wave: Mesh; glow: Mesh; a: number; at: Vector3; n: Vector3; r: number; on: boolean }[] = []; private t = 0; private tex: CanvasTexture;
  constructor() { const { c, t } = label(128, 128); const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,214,90,.75)'); g.addColorStop(0.6, 'rgba(255,200,60,.35)'); g.addColorStop(1, 'rgba(255,190,40,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); t.needsUpdate = true; this.tex = t; }
  private make() {
    const m = (color: string) => new MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: 2 });
    const g = new Group(), ring = new Mesh(new RingGeometry(0.8, 1, 48), m('#FFD34A')), wave = new Mesh(new RingGeometry(0.9, 1, 48), m('#FFF0B8')), gm = m('#ffffff'); gm.map = this.tex; const glow = new Mesh(new CircleGeometryLite(1.35), gm);
    const edge = new Mesh(new RingGeometry(0.76, 1.05, 48), m('#5A3A00')); (edge.material as MeshBasicMaterial).opacity = 0.45; edge.renderOrder = 8; ring.add(edge); edge.position.z = -0.001; glow.renderOrder = 7; wave.renderOrder = 8; ring.renderOrder = 9; g.add(glow, wave, ring); this.group.add(g); g.visible = false;
    const p = { g, ring, wave, glow, a: 0, at: new Vector3(), n: new Vector3(0, 1, 0), r: 0.03, on: false }; this.pool.push(p); return p;
  }
  /** r is in metres; pass one entry per visible target, in a stable order. */
  set(list: { at: Vector3; n: Vector3; r: number }[]) { for (const p of this.pool) p.on = false; list.forEach((l, i) => { const p = this.pool[i] ?? this.make(); if (p.at.distanceTo(l.at) > 0.12) p.a = 0; p.at.copy(l.at); p.n.copy(l.n); p.r = l.r; p.on = true; }); }
  update(dt: number, still: boolean) {
    this.t += dt; const k = 1 - Math.exp(-dt * 7), q = still ? 0.4 : (this.t * 0.75) % 1, b = still ? 0.5 : (Math.sin(this.t * 4.7) + 1) / 2;
    for (const p of this.pool) {
      p.a += ((p.on ? 1 : 0) - p.a) * k; p.g.visible = p.a > 0.02; if (!p.g.visible) continue;
      p.g.position.copy(p.at).addScaledVector(p.n, 0.006); p.g.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), p.n); p.g.scale.setScalar(p.r);
      p.ring.scale.setScalar(0.92 + b * 0.12); (p.ring.material as MeshBasicMaterial).opacity = p.a * (0.75 + b * 0.25); ((p.ring.children[0] as Mesh).material as MeshBasicMaterial).opacity = p.a * 0.42; p.wave.scale.setScalar(1 + q * 0.75); (p.wave.material as MeshBasicMaterial).opacity = p.a * (1 - q) * 0.8; (p.glow.material as MeshBasicMaterial).opacity = p.a * (0.55 + b * 0.4);
    }
  }
}
class CircleGeometryLite extends BufferGeometry { constructor(r: number) { super(); const g = new RingGeometry(0.0001, r, 32, 1); const p = g.getAttribute('position'), uv = g.getAttribute('uv'); for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / r / 2 + 0.5, p.getY(i) / r / 2 + 0.5); this.copy(g); } }

/** The small soul that floats up. Polite about it. */
export class Soul {
  readonly group = new Group(); private t = -1; private from = new Vector3(); private dir = 1; private mats: (MeshStandardMaterial | MeshBasicMaterial)[] = [];
  constructor() {
    const body = new MeshStandardMaterial({ color: '#EAF7FF', roughness: 0.4, transparent: true, opacity: 0.82, emissive: new Color('#7FC4E8'), emissiveIntensity: 0.55 }), ink = new MeshBasicMaterial({ color: '#28414F', transparent: true }), gold = new MeshBasicMaterial({ color: '#FFD75E', transparent: true });
    this.mats = [body, ink, gold];
    const f = (x: number, y: number, z: number) => { const tail = cap(x, y, z, 0, -0.02, 0, 0.03, -0.17, 0, 0.075, 0.012); return smin(smin(ell(x, y, z, 0, 0.04, 0, 0.085, 0.09, 0.075), tail, 0.05), ell(Math.abs(x), y, z, 0.092, -0.03, 0.02, 0.028, 0.018, 0.018), 0.03); };
    this.group.add(new Mesh(mesh(f, [-0.14, -0.2, -0.1], [0.14, 0.15, 0.1], 0.011), body));
    for (const s of [-1, 1]) { const e = new Mesh(new CapsuleGeometry(0.0065, 0.012, 4, 8), ink); e.position.set(s * 0.029, 0.052, 0.072); this.group.add(e); }
    const m = new Mesh(new TorusGeometry(0.014, 0.0034, 6, 14, Math.PI), ink); m.rotation.z = Math.PI; m.position.set(0, 0.03, 0.076); this.group.add(m);
    const h = new Mesh(new TorusGeometry(0.052, 0.0065, 8, 28), gold); h.rotation.x = Math.PI / 2 - 0.25; h.position.y = 0.17; this.group.add(h);
    this.group.visible = false;
  }
  rise(at: Vector3) { this.from.copy(at); this.t = 0; this.dir = 1; this.group.visible = true; }
  fall() { this.dir = -1; }
  update(dt: number, cam: Vector3, still: boolean) {
    if (!this.group.visible) return;
    this.t = clamp(this.t + dt * this.dir * (this.dir < 0 ? 3 : 0.55), 0, 1); const e = 1 - (1 - this.t) ** 2;
    this.group.position.copy(this.from); this.group.position.y += 0.1 + e * 0.42; if (!still) this.group.position.x += Math.sin(this.t * 9) * 0.03;
    this.group.scale.setScalar(clamp(this.t * 5, 0.01, 1)); this.group.lookAt(cam); for (const m of this.mats) m.opacity = clamp(this.t * 6, 0, 1) * (m === this.mats[0] ? 0.82 : 1);
    if (this.dir < 0 && this.t <= 0) this.group.visible = false;
  }
  hide() { this.group.visible = false; }
}
