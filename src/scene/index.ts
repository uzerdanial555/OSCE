/** The 3D bedside: implements SceneAPI. Owns rendering, posing and turning touches into BodyActions. */
import { Fog, Mesh, MeshBasicMaterial, NeutralToneMapping, Object3D, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Raycaster, Scene, SphereGeometry, Color, BackSide, Vector2, Vector3, WebGLRenderer } from 'three';
import type { Act, BodyAction, CharacterId, Context, PatientCase, Pose, Reaction, SceneAPI, SceneEvents, Station, Target, Tool } from '../types';
import { allowed, ARM_ACTS, NEEDS } from './acts';
import { canWiggle, linked } from './anatomy';
import { clamp } from './sdf';
import { Patient, type Part } from './patient';
import { Professors, type ProfId } from './profs';
import { GuideRings, MoveGuide, Props, Soul } from './props';
import { framing, Rig, setup } from './views';
import { Ward } from './ward';
export { bestView } from './views';

type PressTool = Exclude<Tool, 'move'>;
interface Hit { target: Target; point: Vector3; normal: Vector3 }
interface Press { id: number; x: number; y: number; cx: number; cy: number; t0: number; tool: Tool; hit: Hit | null; ctx: Context; started: boolean; moved: boolean; timer: number; axis: 'x' | 'y' | null; back0: number; roll0: number; path: Target[]; lx: number; ly: number; len: number; ends: { x: [number, number, number]; y: [number, number, number] }; turns: number }

const TRAVEL = 11, HOLD = 350, SETTLE = 110;
/** Things in the room rather than on him. */
const inRoom = (t: Target | undefined) => t === 'handrub' || t === 'clock';
const upright = (p: Pose) => p === 'sitEdge' || p === 'standing';

export function createScene(canvas: HTMLCanvasElement): SceneAPI & { /** test helpers: advance the simulation without drawing; what a press at this client point would report */ settle(seconds: number): void; probe(x: number, y: number, tool: PressTool): Target | null; cheer(level: 1 | 2 | 3, who?: ProfId): void; profPos(who: ProfId): { x: number; y: number; visible: boolean }; stats(): { calls: number; triangles: number; ratio: number } } {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  let ratio = Math.min(window.devicePixelRatio || 1, 2); renderer.setPixelRatio(ratio);
  canvas.style.touchAction = 'none'; canvas.style.userSelect = 'none';
  const scene = new Scene(); scene.background = new Color('#33231F'); scene.fog = new Fog('#4A3026', 4.6, 10);
  const camera = new PerspectiveCamera(32, 1, 0.05, 20); scene.add(camera);
  const rig = new Rig(camera), ward = new Ward(), props = new Props(), arrows = new MoveGuide(), rings = new GuideRings(), soul = new Soul(), profs = new Professors();
  scene.add(props.tapeStrip); scene.add(ward.group, props.group, rings.group, soul.group, profs.group); camera.add(arrows.group);

  // A tiny softbox room gives the vinyl its highlights.
  {
    const env = new Scene(), pm = new PMREMGenerator(renderer), room = new Mesh(new SphereGeometry(8, 16, 12), new MeshBasicMaterial({ color: '#5A4638', side: BackSide })); env.add(room);
    const lamp = (c: string, k: number, x: number, y: number, z: number, r: number) => { const m = new Mesh(new SphereGeometry(r, 16, 12), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) })); m.position.set(x, y, z); env.add(m); };
    lamp('#FFE9C8', 7, -1.5, 5, 1.5, 1.5); lamp('#FFC48A', 3.5, 5, 1.6, -2, 1.1); lamp('#FFD2B0', 2, -4, 1, 4, 1.1);
    const rt = pm.fromScene(env, 0.05); scene.environment = rt.texture; scene.environmentIntensity = 0.55; pm.dispose();
    env.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); } });
  }

  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  let still = media.matches; const onMedia = () => { still = media.matches; if (patient) patient.reduced = still; }; media.addEventListener('change', onMedia);

  const ctx: Context = { view: 'side', pose: 'supine', breath: 'normal', exposed: false, armsOut: false };
  let patient: Patient | null = null, theCase: PatientCase | null = null, tool: Tool = 'look', enabled = true, press: Press | null = null;
  let exposure: Station['exposure'] = 'gown', manikin = false, actLeft = 0, foldLeft = 0;
  let breathLeft = 0, armsLeft = 0, talkLeft = 0, idle = 0, palms = 0, guide: Target[] | null = null, guideMove: Pose | null = null, guideTick = 0, flash = 0, cut = true;
  let raf = 0, last = 0, slow = 0, frames = 0, dead = false, W = 1, H = 1; const mouse = { x: 0, y: 0, over: false };
  const timers = new Set<number>(); const later = (fn: () => void, ms: number) => { const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };

  const listeners: { [K in keyof SceneEvents]: Set<SceneEvents[K]> } = { action: new Set(), pressStart: new Set(), pressEnd: new Set(), hover: new Set(), view: new Set() };
  const emit = <K extends keyof SceneEvents>(k: K, ...a: Parameters<SceneEvents[K]>) => { for (const f of [...listeners[k]]) (f as (...x: Parameters<SceneEvents[K]>) => void)(...a); };
  const snapCtx = (): Context => ({ ...ctx });

  // ---------- picking ----------
  const FIELDS: Target[] = ['fieldUR', 'fieldUL', 'fieldLR', 'fieldLL'], PIT: Target[] = ['axAnt', 'axPost', 'axMed', 'axLat', 'axApex'];
  /** Points in the air, or on the armpit's little dial, are judged on screen: whichever is nearest the finger. */
  function floating(px: number, py: number, t: PressTool): Hit | null {
    const air = t === 'hand' && !!ctx.act && ['followFinger', 'fixate', 'fingerNose'].includes(ctx.act) && (ctx.view === 'head' || ctx.view === 'front'), pit = manikin && exposure === 'gown' && ctx.exposed && ctx.view === 'arms' && (t === 'hand' || t === 'look'); if (!patient || !(air || pit)) return null;
    let best: Hit | null = null, bd = air ? Math.max(34, Math.min(W, H) * 0.085) : 40;
    for (const f of air ? FIELDS : PIT) { const at = patient.partToWorld(patient.anchors[f][0]), s = project(at), d = Math.hypot(s.x - px, s.y - py); if (d < bd) { bd = d; best = { target: f, point: at, normal: camera.position.clone().sub(at).normalize() }; } }
    return best;
  }
  /** Where a finger held up in front of his face is, for a point on the screen. */
  function inAir(px: number, py: number): Vector3 {
    const at = patient!.partToWorld({ part: 'chest', p: new Vector3(0, 0.785, 0.33), r: 1 }), n = camera.getWorldDirection(new Vector3()); ndc.set((px / W) * 2 - 1, 1 - (py / H) * 2); ray.setFromCamera(ndc, camera);
    return ray.ray.at(at.sub(ray.ray.origin).dot(n) / ray.ray.direction.dot(n), new Vector3());
  }
  const ray = new Raycaster(), ndc = new Vector2();
  const bedParts: Object3D[] = ward.occluders;
  function cast(px: number, py: number, t: PressTool): Hit | 'blocked' | null {
    if (!patient) return null; const f = floating(px, py, t); if (f) return f;
    ndc.set((px / W) * 2 - 1, 1 - (py / H) * 2); ray.setFromCamera(ndc, camera);
    const list: Object3D[] = [...patient.proxies, ward.dispenserProxy, ward.clockProxy, ...bedParts]; if (ward.folded.visible) list.push(ward.foldedProxy);
    for (const h of ray.intersectObjects(list, false)) {
      const o = h.object as Mesh, u = o.userData as { part?: Part; restY?: number; fixed?: string };
      if ((u.part === 'pillow' || u.part === 'lap') && !o.parent!.visible) continue;
      if (u.fixed === 'clock') return { target: 'clock', point: h.point, normal: ray.ray.direction.clone().negate() };
      const normal = (h.face?.normal.clone() ?? new Vector3(0, 0, 1)).transformDirection(o.matrixWorld); if (normal.dot(ray.ray.direction) > 0) normal.negate();
      if (u.fixed === 'handrub') { if (!ward.dispenser.visible) continue; return { target: 'handrub', point: h.point, normal }; }
      if (u.fixed === 'gown') return t === 'hand' ? { target: 'gown', point: h.point, normal } : 'blocked';
      if (!u.part) return 'blocked';
      const local = o.parent!.worldToLocal(h.point.clone()); local.y += u.restY ?? 0;
      const target = patient.classify(u.part, local, t, !ctx.exposed, h.point);
      return target ? { target, point: h.point, normal } : 'blocked';
    }
    return null;
  }
  /** A finger is wider than a ray: when it lands just beside him, take the nearest thing within a few pixels. */
  function pick(px: number, py: number, t: PressTool): Hit | null {
    const h = cast(px, py, t); if (h && h !== 'blocked') return h;
    for (const r of [7, 14]) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, q = cast(px + Math.cos(a) * r, py + Math.sin(a) * r, t); if (q && q !== 'blocked') return q; }
    return null;
  }
  const local = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };

  const project = (p: Vector3) => { const q = p.clone().project(camera); return { x: (q.x * 0.5 + 0.5) * W, y: (0.5 - q.y * 0.5) * H, ok: q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 }; };
  function spots(t: Target): Vector3[] {
    if (!patient) return [];
    if (t === 'handrub') return [ward.dispenser.localToWorld(new Vector3(0, 0.99, 0))];
    if (t === 'clock') return [ward.clock.localToWorld(new Vector3(0, 0, 0.03))];
    if (t === 'gown' && ctx.exposed) return exposure === 'sleeves' ? [] : [ward.folded.localToWorld(new Vector3(0, 0.055, 0))];
    return patient.anchors[t].map((a) => patient!.partToWorld(a));
  }
  function reach(t: Target, at: Vector3): Hit | null {
    const s = project(at); if (!s.ok) return null;
    const order: PressTool[] = [...(tool === 'move' ? [] : [tool]), 'look', 'hand', 'percuss', 'hammer', 'torch', 'fork', 'cotton', 'pin', 'tape', 'tourniquet'];
    for (const k of order) { const h = cast(s.x, s.y, k); if (h && h !== 'blocked' && h.target === t) return h; }
    return null;
  }
  function screenPos(t: Target) {
    const r = canvas.getBoundingClientRect(), all = spots(t); let first: { x: number; y: number } | null = null;
    for (const w of all) { const s = project(w), out = { x: r.left + (s.x / W) * r.width, y: r.top + (s.y / H) * r.height }; if (reach(t, w)) return { ...out, visible: true }; first ??= out; }
    return { ...(first ?? { x: 0, y: 0 }), visible: false };
  }

  // ---------- pose ----------
  function refreshArms() {
    if (!patient) return; sync();
    const p = ctx.pose, lat = Math.abs(patient.goalRoll) > 0.45, v = ctx.view;
    const up = upright(p), sharp = tool === 'cotton' || tool === 'pin' || tool === 'fork';
    if (up || v === 'arms') patient.setArm(v === 'arms' ? (manikin ? 'armpit' : sharp ? 'bare' : 'show') : ctx.armsOut ? 'out' : patient.dress.lap.visible && patient.onPillow ? 'pillow' : v === 'hands' ? 'offer' : v === 'chest' ? 'clear' : p === 'standing' ? 'hang' : 'lap');
    else patient.setArm(lat ? 'lateral' : ctx.armsOut ? 'out' : v === 'hands' ? 'offer' : p === 'sitForward' && patient.goalSit > 0.4 ? 'hug' : v === 'chest' || v === 'abdomen' || v === 'kneel' ? 'clear' : 'rest');
    patient.setLegs();
  }
  /** Tells the patient and the camera presets what the student is doing. */
  function sync() {
    if (!patient) return; const v = ctx.view, joints = exposure === 'sleeves' && ctx.pose === 'sitEdge';
    patient.env = { view: v, pose: ctx.pose, act: ctx.act, exposed: ctx.exposed, exposure, manikin, joints, goitre: patient.look.goitre > 0, pulses: !!theCase?.signs['hand:femoralR'], wounds: !!theCase?.signs['cotton:shinR'] }; patient.tool = tool;
    patient.goalEdge = ctx.pose === 'sitEdge' ? 1 : 0; patient.goalStand = ctx.pose === 'standing' ? 1 : 0;
    patient.dress.lap.visible = joints && patient.edge > 0.8; patient.head.pinUp(upright(ctx.pose) || v === 'back' || v === 'behind');
  }
  function applyPose(p: Pose, instant = false) {
    if (p !== ctx.pose && patient) { patient.figure4 = null; patient.onPillow = false; }
    ctx.pose = p; if (!patient) return; if (ctx.act && !allowed(ctx.act, p)) endAct(); ward.arrange(p, instant);
    patient.stiff = 5; patient.goalSit = p === 'sitForward' ? 1 : 0; patient.goalRoll = p === 'leftLateral' ? 1 : p === 'rightLateral' ? -1 : 0;
    patient.goalBack = p === 'semi' ? 45 : p === 'sitForward' || p === 'supine' || upright(p) ? 0 : 8;
    refreshArms(); if (instant) { patient.snap(); cut = true; }
  }
  const rollSign = () => { const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0); return right.x >= 0 ? 1 : -1; };

  function dragBed(q: Press, final: boolean) {
    if (!patient) return;
    const dx = q.cx - q.x, dy = q.cy - q.y;
    if (!q.axis) { if (Math.hypot(dx, dy) < TRAVEL) return; q.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
    const before = ctx.pose; patient.stiff = 16;
    if (upright(before)) { // he swings his legs back up and lies against the bed, wherever you are pulling it to
      if (q.axis === 'x') { if (final) applyPose(before); return; }
      patient.goalEdge = patient.goalStand = 0;
    }
    if (q.axis === 'y') {
      const deg = clamp(q.back0 - (dy / H) * 190, 0, 84); patient.goalRoll = 0;
      if (!final) { patient.goalBack = Math.min(deg, 62); patient.goalSit = clamp((deg - 62) / 40, 0, 1); q.hit = null; readout = `${Math.round(deg)}°`; return; }
      if (deg > 58) applyPose('sitForward'); else if (deg >= 35) applyPose('semi'); else if (deg <= 18) applyPose('supine');
      // left half way: no position counts yet, and whichever he settles in next will be announced
      else { patient.goalSit = 0; patient.goalBack = deg; ctx.pose = 'supine'; halfway = true; patient.stiff = 5; refreshArms(); return; }
    } else {
      const span = Math.min(W * 0.3, 210), r = clamp(q.roll0 + (dx / span) * rollSign(), -1, 1);
      if (!final) { patient.goalRoll = r; patient.goalSit = 0; patient.goalBack = before === 'semi' ? 45 - Math.abs(r) * 37 : before === 'sitForward' ? 0 : patient.goalBack; refreshArms(); readout = ''; return; }
      applyPose(r > 0.45 ? 'leftLateral' : r < -0.45 ? 'rightLateral' : Math.abs(q.roll0) > 0.45 ? 'supine' : before);
    }
    if (ctx.pose !== before || halfway) emit('action', { kind: 'pose', pose: ctx.pose, ctx: snapCtx() });
    halfway = false;
  }
  let readout = '', halfway = false, lapSeen = false;

  function endAct() { if (!ctx.act) return; delete ctx.act; actLeft = 0; ward.wall.visible = false; if (patient) { patient.setAct(null, null); sync(); } }
  function setAct(a: Act | null, note?: { weakSide?: 'R' | 'L' }) {
    abort(); idle = 0; if (!a) { endAct(); refreshArms(); return; } if (!patient) return;
    if (ARM_ACTS.has(a)) { ctx.armsOut = false; armsLeft = 0; } patient.figure4 = null; ctx.act = a; actLeft = ['followFinger', 'fixate', 'fingerNose'].includes(a) ? 60 : 20; // tracking a finger takes several goes
    if (!allowed(a, ctx.pose)) applyPose(NEEDS[a]!); patient.setAct(a, note?.weakSide ?? null); refreshArms(); ward.wall.visible = a === 'wall';
    if (a === 'wall') { const at = patient.still(0, 0, -0.165); ward.wall.position.set(at.x, 0, at.z); }
  }
  /** What stays on him, or changes, after something has been done. */
  function aftermath(a: BodyAction) {
    if (!patient) return; const t = a.target, side = t.endsWith('L') ? 'L' as const : 'R' as const, leg = /^(hip|knee|ankle|heel|sole|bigToe|toes|shin)/.test(t);
    if (a.tool === 'hand' && /^ankle/.test(t) && a.to?.startsWith('knee')) { patient.figure4 = side; foldLeft = 20; } else if (leg && a.tool === 'hand' && !(a.gesture === 'hold' && t === `knee${patient.figure4}`)) patient.figure4 = null;
    if (t.startsWith('sole') && (a.gesture === 'drag' || a.gesture === 'link' || a.gesture === 'wiggle')) patient.plantar(side, /goes up|upgoing|fans/i.test(theCase?.signs[`${a.tool}:${t}`] ?? ''));
    if (a.tool === 'cuff' && /^(upperArm|biceps|c5)/.test(t)) patient.dress.wearCuff(side === 'L' ? 1 : 0); if (a.tool === 'tourniquet' && /^(sfj|gsv|knee)/.test(t)) patient.dress.tie(t);
    if (t === 'pillowHands' && a.tool === 'hand') { patient.onPillow = true; refreshArms(); }
    if (a.tool === 'tape' && (t === 'dimples' || t === 'tenAbove')) { const m = patient.dress.marks[t === 'dimples' ? 0 : 1], q = patient.anchors[t][0], b = t === 'dimples' ? patient.hips : patient.waist; b.add(m); m.position.copy(b.worldToLocal(patient.partToWorld(q))); m.visible = true; }
    if (/^lump/.test(t) && a.tool === 'torch' && patient.lump && /glows/i.test(theCase?.signs['torch:lump'] ?? '')) glowLeft = 1.6;
  }
  let glowLeft = 0;

  function setExposed(b: boolean) { ctx.exposed = b; sync(); if (patient) patient.goalGown = b ? 1 : 0; if (!b) ward.popFolded(false); }

  // ---------- pointer ----------
  function begin(e: PointerEvent) {
    if (!enabled || dead || press || !patient || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); if (patient.roaming) { patient.goBack(); patient.snap(); cut = true; step(0.001); } // hands on: he stands still, back on his spot
    const p = local(e); idle = 0; mouse.x = p.x; mouse.y = p.y; mouse.over = true;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    const hit = pick(p.x, p.y, tool === 'move' ? 'look' : tool);
    const q: Press = { id: e.pointerId, x: p.x, y: p.y, cx: p.x, cy: p.y, t0: performance.now(), tool, hit, path: hit ? [hit.target] : [], lx: p.x, ly: p.y, len: 0, ends: { x: [p.x, p.x, 0], y: [p.y, p.y, 0] }, turns: 0, ctx: snapCtx(), started: false, moved: false, timer: 0, axis: null, back0: ctx.pose === 'sitForward' ? 74 : upright(ctx.pose) ? 0 : patient.goalBack, roll0: patient.goalRoll };
    press = q;
    if (tool === 'move' && !inRoom(hit?.target)) return;
    if (!hit) return;
    emit('hover', hit.target, { x: e.clientX, y: e.clientY });
    props.setDown(true); if (!inRoom(hit.target)) props.place(hit.point, hit.normal, new Vector3().setFromMatrixColumn(camera.matrixWorld, 1));
    if (hit.target !== 'handrub' && hit.target !== 'gown') q.timer = window.setTimeout(() => {
      if (press !== q || q.moved) return; q.started = true; if (hit.target === 'clock') ward.racing = true;
      emit('pressStart', { tool: (q.tool === 'move' ? 'hand' : q.tool) as PressTool, target: hit.target, ctx: q.ctx, screen: { x: e.clientX, y: e.clientY } });
      if (q.tool === 'hand') {
        if (theCase?.tender === hit.target && patient) patient.setReaction('wince', 1.3);
        if (theCase?.look?.oedema && patient && (hit.target === 'shinR' || hit.target === 'shinL')) patient.pit(hit.target === 'shinR' ? 'R' : 'L', hit.point);
      }
    }, SETTLE);
  }
  function move(e: PointerEvent) {
    const p = local(e); mouse.x = p.x; mouse.y = p.y; mouse.over = true; idle = Math.min(idle, 5);
    const q = press;
    if (!q) { if (e.pointerType === 'mouse' && enabled) hoverMouse(); return; }
    if (e.pointerId !== q.id || !patient) return;
    q.cx = p.x; q.cy = p.y; const dist = Math.hypot(p.x - q.x, p.y - q.y);
    if (q.tool === 'move' && inRoom(q.hit?.target) && dist > TRAVEL && q.hit!.target === 'handrub') q.hit = null; // it was a pull on the bed after all
    if (q.tool === 'move' && !inRoom(q.hit?.target)) { dragBed(q, false); return; }
    if (!q.moved && dist > TRAVEL) { q.moved = true; clearTimeout(q.timer); ward.racing = false; if (q.started) { q.started = false; emit('pressEnd'); } }
    if (!q.moved || !q.hit) return;
    const t = q.hit.target;
    trace(q, p.x, p.y); if (inRoom(t)) return;
    if (t === 'gown') { if (!q.ctx.exposed && q.tool === 'hand') patient.goalGown = clamp(dist / 220, 0, 0.55); return; }
    if (q.tool === 'hand' && canWiggle(t) && !(/^wrist/.test(t) && ctx.act !== 'relax' && ctx.act !== 'resist')) patient.grab = { t, x: clamp((p.x - q.x) / 90, -1, 1), y: clamp((q.y - p.y) / (/^(ankle|heel|knee)/.test(t) ? 130 : 80), -1, 1) };
    else if (q.tool === 'hand' && (t === 'wristR' || t === 'wristL')) { patient.lift.side = t === 'wristL' ? 1 : -1; patient.lift.amount = clamp((q.y - p.y) / H * 0.9, -0.03, 0.26); }
    const now = pick(p.x, p.y, q.tool as PressTool); if (q.tool === 'tape') props.measure(q.hit.point, now && !inRoom(now.target) ? now.point : undefined);
    if (!now && airborne()) { const at = inAir(p.x, p.y); props.place(at, camera.position.clone().sub(at).normalize(), new Vector3().setFromMatrixColumn(camera.matrixWorld, 1)); }
    if (now && !inRoom(now.target)) { props.place(now.point, now.normal, new Vector3().setFromMatrixColumn(camera.matrixWorld, 1)); emit('hover', now.target, { x: e.clientX, y: e.clientY }); } else emit('hover', null, { x: e.clientX, y: e.clientY });
  }
  const airborne = () => tool === 'hand' && !!ctx.act && ['followFinger', 'fixate', 'fingerNose'].includes(ctx.act) && (ctx.view === 'head' || ctx.view === 'front');
  /** Notes every place the finger passes, and each time it turns back. */
  function trace(q: Press, x: number, y: number) {
    const d = Math.hypot(x - q.lx, y - q.ly), n = Math.min(40, Math.max(1, Math.ceil(d / 12))); q.len += d;
    for (let i = 1; i <= n; i++) { const h = pick(q.lx + ((x - q.lx) * i) / n, q.ly + ((y - q.ly) * i) / n, (q.tool === 'move' ? 'look' : q.tool) as PressTool); if (h && q.path[q.path.length - 1] !== h.target) q.path.push(h.target); }
    for (const [k, c] of [['x', x], ['y', y]] as const) { const r = q.ends[k]; r[0] = Math.min(r[0], c); r[1] = Math.max(r[1], c); if (r[2] >= 0 && r[1] - c > 13) { if (r[2] > 0 || r[1] - (k === 'x' ? q.x : q.y) > 13) q.turns++; r[2] = -1; r[0] = c; } else if (r[2] <= 0 && c - r[0] > 13) { if (r[2] < 0 || (k === 'x' ? q.x : q.y) - r[0] > 13) q.turns++; r[2] = 1; r[1] = c; } }
    q.lx = x; q.ly = y;
  }
  function end(e: PointerEvent, cancelled = false) {
    const q = press; if (!q || e.pointerId !== q.id) return;
    if (!cancelled) { const p = local(e); q.cx = p.x; q.cy = p.y; }
    press = null; clearTimeout(q.timer); ward.racing = false; props.measure(null); if (patient) patient.grab = null; props.setDown(false); if (e.pointerType !== 'mouse') { props.hide(); mouse.over = false; }
    if (patient) { patient.lift.side = 0; patient.lift.amount = 0; }
    if (q.started) emit('pressEnd');
    readout = ''; idle = 0;
    emit('hover', null, { x: e.clientX, y: e.clientY });
    if (q.tool === 'move' && !inRoom(q.hit?.target)) { if (cancelled) applyPose(q.ctx.pose); else dragBed(q, true); return; }
    if (cancelled || !q.hit) { if (patient) patient.goalGown = ctx.exposed ? 1 : 0; return; }
    const ms = performance.now() - q.t0, target = q.hit.target, dx = q.cx - q.x, dy = q.cy - q.y, t = (q.tool === 'move' ? 'hand' : q.tool) as PressTool;
    if (target === 'handrub') { ward.squirt(); emit('action', { kind: 'body', tool: 'hand', target, gesture: 'tap', ms, ctx: q.ctx }); return; }
    const a: BodyAction = { kind: 'body', tool: t, target, gesture: ms < HOLD ? 'tap' : 'hold', ms, ctx: q.ctx };
    if (q.moved || Math.hypot(dx, dy) > TRAVEL) {
      a.gesture = 'drag'; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      const to = target === 'gown' ? null : pick(q.cx, q.cy, t);
      if (q.moved) trace(q, q.cx, q.cy);
      // Sliding to the rim of a lump feels its surface; pulling well past the rim, upwards, lifts the skin.
      const rim = target === 'lump' && a.dir === 'up' ? Math.max(...spots('lumpEdge').map((w) => { const e = project(w), c = project(spots('lump')[0]); return Math.hypot(e.x - c.x, e.y - c.y); })) : 0;
      if (to && linked(target, to.target) && !(rim && Math.hypot(dx, dy) > rim * 1.2)) { a.gesture = 'link'; a.to = to.target; }
      const net = Math.hypot(dx, dy), fields = new Set(q.path.filter((x) => x.startsWith('field'))).size;
      if (canWiggle(target) && q.turns > 0 && net < q.len * 0.6 && fields < 2) { a.gesture = 'wiggle'; delete a.to; }
      a.path = q.path.slice();
    }
    // Poking the gown does nothing but ruffle it: it has to be drawn aside.
    if (target === 'gown' && !q.ctx.exposed && a.gesture !== 'drag') { if (patient) patient.gownOff = Math.max(patient.gownOff, 0.1); return; }
    aftermath(a);
    if (target === 'gown' && (a.gesture === 'drag' || q.ctx.exposed)) setExposed(!q.ctx.exposed); 
    if ((t === 'percuss' || t === 'hammer') && !q.moved && !inRoom(target)) { props.place(q.hit.point, q.hit.normal, new Vector3().setFromMatrixColumn(camera.matrixWorld, 1)); props.tap(); if (e.pointerType !== 'mouse') props.hide(); }
    emit('action', a);
  }
  function hoverMouse() {
    if (tool === 'move') { canvas.style.cursor = 'grab'; props.hide(); return; }
    const h = pick(mouse.x, mouse.y, tool); canvas.style.cursor = h ? 'pointer' : 'default';
    if (!h && airborne()) { const at = inAir(mouse.x, mouse.y); props.place(at, camera.position.clone().sub(at).normalize(), new Vector3().setFromMatrixColumn(camera.matrixWorld, 1)); return; }
    if (h && !inRoom(h.target)) props.place(h.point, h.normal, new Vector3().setFromMatrixColumn(camera.matrixWorld, 1)); else props.hide();
  }
  const cancel = (e: PointerEvent) => end(e, true), leave = () => { if (!press) { mouse.over = false; props.hide(); } }, noMenu = (e: Event) => e.preventDefault();
  canvas.addEventListener('pointerdown', begin); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', cancel); canvas.addEventListener('pointerleave', leave); canvas.addEventListener('contextmenu', noMenu);
  function abort() { const q = press; if (!q) return; press = null; ward.racing = false; props.measure(null); if (patient) patient.grab = null; clearTimeout(q.timer); if (q.started) emit('pressEnd'); emit('hover', null, { x: 0, y: 0 }); props.setDown(false); props.hide(); readout = ''; if (patient) { patient.lift.side = 0; patient.goalGown = ctx.exposed ? 1 : 0; if (q.axis) applyPose(q.ctx.pose); } }

  // ---------- size ----------
  function resize() {
    W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight); camera.aspect = W / H; camera.fov = W < H ? 34 : 29; camera.updateProjectionMatrix(); renderer.setSize(W, H, false); cut = true;
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  // ---------- frame ----------
  const seg = new Vector3(), rel = new Vector3();
  function hideClutter() {
    seg.copy(rig.goalFocus).sub(rig.goalPos); const len = seg.length(); seg.divideScalar(len);
    const blocked = (p: Vector3, r: number) => { rel.copy(p).sub(rig.goalPos); const t = rel.dot(seg); return t < len * 0.96 && rel.addScaledVector(seg, -t).length() < r + Math.max(0, -t) * 2; };
    for (const c of ward.clutter) c.o.visible = !blocked(c.p, c.r) && !(c.p.x > 0.5 && rig.goalPos.x > 0.7);
    ward.window.visible = rig.goalPos.x < 1.2; ward.near[0].visible = camera.position.x > -2.2; ward.near[1].visible = camera.position.z < 2.5;
    profs.group.visible = !manikin && ['side', 'foot', 'footLow'].includes(ctx.view) && rig.goalPos.z > -0.4 && rig.goalPos.x < 0.7;
    profs.gather(ctx.view, W < H);
    const away = rig.goalPos.z < -0.6 || rig.goalPos.x > 0.6; ward.fill.intensity += ((away ? 2.8 : 1) - ward.fill.intensity) * 0.15;
    const close = manikin && exposure === 'legs' && ctx.view === 'abdomen'; if (close) ward.fill.intensity += (1.5 - ward.fill.intensity) * 0.2;
    ward.fill.position.copy(camera.position); ward.fill.position.y += close ? 1.0 : 1.2; if (close) ward.fill.position.addScaledVector(new Vector3().setFromMatrixColumn(camera.matrixWorld, 0), -1.1); // from the side, so a swelling casts a clear edge
    ward.fill.target = ward.spot.target;
    const d = ward.dispenser.position.clone().setY(0.95), far = Math.max(4.6, rig.goalPos.distanceTo(rig.goalFocus) + 1); (scene.fog as Fog).near = far; (scene.fog as Fog).far = far + 5.4; if (ward.bear && (ctx.view === 'legs' || ctx.view === 'feet')) ward.bear.visible = false; if (upright(ctx.pose) && (ctx.view === 'behind' || ctx.view === 'back')) for (const c of ward.clutter) if (c.p.x < -0.5) c.o.visible = false;
    ward.wall.visible = ctx.act === 'wall' && ctx.view !== 'behind' && ctx.view !== 'back'; ward.dispenser.visible = ctx.view === 'side' || ctx.view === 'foot' || !blocked(d, 0.4);
  }
  function hintDir(): { x: number; y: number } | null {
    if (!guideMove || !patient || guideMove === ctx.pose) return null;
    if (upright(guideMove)) return null; if (upright(ctx.pose)) return { x: 0, y: guideMove === 'supine' ? -1 : 1 };
    const lat = ctx.pose === 'leftLateral' ? 1 : ctx.pose === 'rightLateral' ? -1 : 0, s = rollSign();
    if (guideMove === 'leftLateral') return { x: s, y: 0 }; if (guideMove === 'rightLateral') return { x: -s, y: 0 };
    if (guideMove === 'supine') return lat ? { x: -lat * s, y: 0 } : { x: 0, y: -1 };
    if (guideMove === 'semi') return { x: 0, y: ctx.pose === 'sitForward' ? -1 : 1 };
    return { x: 0, y: 1 };
  }
  function placeRings() {
    if (!guide || !patient || dead) { rings.set([]); return; }
    const out: { at: Vector3; n: Vector3; r: number }[] = [];
    for (const t of guide) for (const [i, w] of spots(t).entries()) {
      if (!reach(t, w)) continue;
      const toCam = camera.position.clone().sub(w).normalize(), big = ['chest', 'abdomen', 'back', 'gown', 'legs', 'feet'].includes(t);
      const a = inRoom(t) || (t === 'gown' && ctx.exposed) ? null : patient.anchors[t][i];
      const n = a && a.part === 'torso' ? patient.anchorNormal(a).lerp(toCam, 0.35).normalize() : toCam;
      const perPx = (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(w)) / H;
      const base = big ? 0.085 : t === 'handrub' ? 0.12 : t === 'clock' ? 0.2 : t === 'face' ? 0.09 : a && a.r < 1 ? Math.min(a.r * 0.62, 0.036) : 0.055;
      out.push({ at: w, n, r: Math.max(base, 13 * perPx) });
    }
    rings.set(out);
  }
  const eyeAt = new Vector3();
  function step(dt: number) {
    if (!patient) return;
    const p = patient; idle += dt;
    if (breathLeft > 0 && !press?.started && (breathLeft -= dt) <= 0) { ctx.breath = 'normal'; }
    if (armsLeft > 0 && !press?.started && (armsLeft -= dt) <= 0) { ctx.armsOut = false; refreshArms(); }
    if (actLeft > 0 && !press && (actLeft -= dt) <= 0) { endAct(); refreshArms(); }
    if (foldLeft > 0 && !press && (foldLeft -= dt) <= 0) p.figure4 = null;
    if (press?.started && press.tool === 'torch' && /^eye/.test(press.hit?.target ?? '')) p.torch = 1; else if (press?.moved && press.tool === 'torch' && press.hit?.target.startsWith('eye')) p.torch = 1;
    glowLeft = Math.max(0, glowLeft - dt); if (p.lump) { const lit = press?.started && press.tool === 'torch' && /^lump/.test(press.hit?.target ?? '') && /glows/i.test(theCase?.signs['torch:lump'] ?? '') ? 1 : Math.min(1, glowLeft); p.lump.mat.emissive.set('#FF3A1C'); p.lump.mat.emissiveIntensity = lit * 0.95; }
    if (ctx.act === 'fingerNose') { const at = press?.hit?.target.startsWith('field') ? inAir(press.cx, press.cy) : null; if (at) { const l = p.chest.worldToLocal(at); p.reach = l.setY(l.y + 0.3); } }
    if (exposure === 'sleeves' && ctx.pose === 'sitEdge' && p.dress.lap.visible !== lapSeen) { lapSeen = p.dress.lap.visible; if (!ctx.act) refreshArms(); }
    talkLeft = Math.max(0, talkLeft - dt); p.breathMode = ctx.breath;
    // While someone looks at his offered hands he turns them over, slowly.
    if ((ctx.view === 'hands' || p.arm === 'pillow') && !ctx.act && (p.arm === 'offer' || p.arm === 'pillow')) { palms += dt; const down = setup.lump?.startsWith('wrist') && p.lump?.live ? true : p.arm === 'pillow' && ctx.view !== 'hands' ? true : tool === 'look' ? palms % 6.4 < 3.4 : p.env.joints; if (down !== p.palmsDown) { p.palmsDown = down; p.setArm(p.arm); } } else palms = 0;
    if (mouse.over || press) { ndc.set((mouse.x / W) * 2 - 1, 1 - (mouse.y / H) * 2); ray.setFromCamera(ndc, camera); eyeAt.copy(ray.ray.origin).addScaledVector(ray.ray.direction, camera.position.distanceTo(p.headWorld) * 0.72); } else eyeAt.copy(camera.position);
    if (ctx.act === 'followFinger' && !(mouse.over || press)) eyeAt.copy(p.partToWorld({ part: 'chest', p: new Vector3(0, 0.8, 0.5), r: 1 }));
    p.reduced = still; p.dead = dead;
    p.update(dt, ctx.breath === 'ninetyNine' ? 1 : talkLeft, dead ? null : eyeAt, idle);
    const lean = p.sit; ward.update(dt, p.back * (1 - lean), p.roll);
    if (ctx.exposed && p.gownOff > 0.93 && (exposure === 'gown' || exposure === 'legs') && !ward.folded.visible) ward.popFolded(true);
    const shot = framing(ctx.view, ctx.pose, p, W < H, ctx.exposed); if (dead) shot.pts.push(p.headWorld.add(new Vector3(0, 0.62, 0)));
    rig.aim(shot, dt, cut || still); cut = false; hideClutter();
    flash = Math.max(0, flash - dt * 2.2); const gloom = dead ? 0.5 : 1; ward.spot.intensity += (42 * gloom - ward.spot.intensity) * (1 - Math.exp(-dt * 4)); ward.hemi.intensity = 1.0 * (dead ? 0.8 : 1) + (still ? 0 : flash * 2.5);
    profs.update(dt, camera.position, still); props.update(dt); rings.update(dt, still);
    if (--guideTick <= 0) { guideTick = 4; placeRings(); }
    const hh = 2 * Math.tan((camera.fov * Math.PI) / 360), q = press;
    let dir: { x: number; y: number } | null = null; if (q?.axis === 'x') dir = { x: Math.sign(q.cx - q.x), y: 0 }; else if (q?.axis === 'y') dir = { x: 0, y: -Math.sign(q.cy - q.y) };
    arrows.update(dt, tool === 'move' && enabled && !dead, dir, dead ? null : hintDir(), readout, hh * camera.aspect, hh, H, still);
    soul.update(dt, camera.getWorldPosition(new Vector3()), still);
    scene.updateMatrixWorld(true);
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0.001, 0.1);
    step(dt); renderer.render(scene, camera);
    // Phones that cannot keep up get fewer pixels, never fewer frames.
    if (raw < 0.5) { slow += raw; if (++frames >= 90) { const avg = slow / frames; if (avg > 0.021 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); } slow = frames = 0; } }
  }

  const api: ReturnType<typeof createScene> = {
    ctx,
    on(k, fn) { listeners[k].add(fn); return () => { listeners[k].delete(fn); }; },
    load(c, who: CharacterId = 'regular') {
      abort(); for (const t of timers) clearTimeout(t); timers.clear();
      if (patient) { scene.remove(patient.group); patient.dispose(); }
      theCase = c; setup.manikin = manikin; setup.exposure = exposure; setup.lump = c.look?.lump ?? null; delete ctx.act; actLeft = foldLeft = glowLeft = 0; ward.wall.visible = false; lapSeen = false;
      patient = new Patient(c, who, manikin ? (exposure === 'legs' ? 'groin' : 'breast') : null); patient.reduced = still; scene.add(patient.group);
      Object.assign(ctx, { view: 'side', pose: 'supine', breath: 'normal', exposed: false, armsOut: false } satisfies Context);
      dead = false; breathLeft = armsLeft = talkLeft = idle = 0; guide = null; guideMove = null; soul.hide(); ward.popFolded(false); ward.hr = c.heartRate; ward.irregular = !!c.irregular; ward.flat = false;
      applyPose('supine', true); step(0.016); emit('view', 'side');
    },
    setTool(t) { if (t === tool) return; abort(); idle = 0; tool = t; props.set(t); palms = t === 'look' ? 0 : 4; props.hide(); refreshArms(); if (mouse.over) hoverMouse(); },
    setView(v) { abort(); idle = Math.min(idle, 2); ctx.view = v; refreshArms(); props.hide(); emit('view', v); },
    setPose(p) { abort(); idle = 0; applyPose(p); },
    setExposed,
    setStation(s) { exposure = s.exposure; manikin = !!s.manikin; setup.exposure = exposure; setup.manikin = manikin; refreshArms(); },
    setAct,
    jerk(t, level) { patient?.jerk(t, level); if (level === 'absent') idle = 0; },
    showLump(t) { setup.lump = t; patient?.showLump(t); },
    applyEffect(e) { if (e === 'armsOut') { endAct(); ctx.armsOut = true; armsLeft = 20; refreshArms(); } else { ctx.breath = e; breathLeft = e === 'normal' ? 0 : 12; } idle = 0; },
    react(r: Reaction) { idle = 0; if (manikin) return; if (r === 'talk') { talkLeft = 1.5; if (Math.random() < 0.3) later(() => patient?.wink(), 700); } else patient?.setReaction(r, r === 'sigh' ? 1.8 : 1.4); },
    setGuide(t, m) { guide = t && t.length ? [...t] : null; guideMove = m ?? null; guideTick = 0; },
    setEnabled(b) { enabled = b; if (!b) abort(); },
    die() { abort(); dead = true; ward.flat = true; if (patient) soul.rise(patient.headWorld); return new Promise((res) => later(res, 2600)); },
    revive() {
      soul.fall(); flash = 1; patient?.jolt();
      return new Promise((res) => { later(() => { dead = false; ward.flat = false; flash = 0.6; patient?.setReaction('shock', 0.9); patient?.jolt(); }, 420); later(() => patient?.setReaction('relief', 1.4), 1350); later(res, 1700); });
    },
    screenPos,
    cheer(level, who) { if (!manikin) profs.cheer(level, who); },
    profPos(who) { const p = profs.all.find((q) => q.id === who)!, r = canvas.getBoundingClientRect(), s = project(p.mouthWorld); return { x: r.left + (s.x / W) * r.width, y: r.top + (s.y / H) * r.height, visible: !manikin && s.ok && profs.group.visible }; },
    start() { if (raf) return; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio }),
    probe(x, y, t) { const r = canvas.getBoundingClientRect(); return pick(((x - r.left) / r.width) * W, ((y - r.top) / r.height) * H, t)?.target ?? null; },
    settle(s) { for (let i = 0; i < s * 20; i++) step(0.05); },
    dispose() {
      api.stop(); abort(); for (const t of timers) clearTimeout(t); ro.disconnect(); media.removeEventListener('change', onMedia);
      canvas.removeEventListener('pointerdown', begin); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', end); canvas.removeEventListener('pointercancel', cancel); canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('contextmenu', noMenu);
      patient?.dispose(); scene.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); for (const x of Array.isArray(m.material) ? m.material : [m.material]) x.dispose(); } }); scene.environment?.dispose(); renderer.dispose();
    },
  };
  return api;
}
