/** Flat stand-in for the 3D scene: a schematic patient with every target as a spot. window.__did lists what he was asked to do. */
import { TARGETS } from '../../types';
import type { Act, BodyAction, Context, PatientCase, Pose, SceneAPI, SceneEvents, Target, Tool, View } from '../../types';

/** Rough, but close enough to exercise the guide's view changes. */
export const bestView = (t: Target, p: Pose): View =>
  /^(eye|mouth|face|neck|carotid|thyroid|field|forehead|cheek|jaw|ear|nodes|trachea)/.test(t) ? 'head'
  : /^(sole|toes|bigToe|heel|dorsalis|feet)/.test(t) ? 'feet'
  : /^(post|back|spine|si[RL]|para)/.test(t) ? (p === 'standing' || p === 'sitEdge' ? 'behind' : 'back') : 'side';

const COLS = 10, HOLD = 350, ACT_MS = 20_000;

export function createScene(canvas: HTMLCanvasElement): SceneAPI {
  const g = canvas.getContext('2d')!;
  const handlers: { [K in keyof SceneEvents]?: SceneEvents[K][] } = {};
  const ctx: Context = { view: 'side', pose: 'supine', breath: 'normal', exposed: false, armsOut: false };
  const did: string[] = [];
  Object.assign(window, { __did: did });
  let tool: Tool = 'look';
  let enabled = true;
  let glowing: Target[] = [];
  let actEnds = 0;
  let down: { t: Target; x: number; y: number; at: number; far: number; back: boolean; path: Target[]; ctx: Context } | null = null;

  const emit = <K extends keyof SceneEvents>(k: K, ...a: Parameters<SceneEvents[K]>) =>
    handlers[k]?.forEach((f) => (f as (...x: unknown[]) => void)(...a));

  function spot(t: Target) {
    const i = TARGETS.indexOf(t), rows = Math.ceil(TARGETS.length / COLS);
    return { x: ((i % COLS) + 0.5) * (canvas.clientWidth / COLS), y: (Math.floor(i / COLS) + 0.5) * (canvas.clientHeight / rows) };
  }
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w; canvas.height = h;
    g.fillStyle = '#17453F'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8DB9D8';
    g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.2, h * 0.36, 0, 0, 7); g.fill();
    g.font = '7px sans-serif'; g.textAlign = 'center';
    for (const t of TARGETS) {
      const p = spot(t);
      g.fillStyle = glowing.includes(t) ? '#F4C542' : '#e8b48f';
      g.beginPath(); g.arc(p.x, p.y, 5, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.fillText(t, p.x, p.y + 12);
    }
    g.font = '12px sans-serif';
    g.fillText(`${ctx.pose}, ${ctx.view}, ${ctx.act ?? 'no act'}`, w / 2, h - 4);
  }
  const at = (e: PointerEvent, reach = 24): Target | null => {
    const r = canvas.getBoundingClientRect();
    let best: Target | null = null, d = reach;
    for (const t of TARGETS) {
      const p = spot(t), n = Math.hypot(e.clientX - r.left - p.x, e.clientY - r.top - p.y);
      if (n < d) { d = n; best = t; }
    }
    return best;
  };
  const now = (): Context => ({ ...ctx });
  setInterval(() => { if (ctx.act && !down && performance.now() > actEnds) { delete ctx.act; draw(); } }, 200);

  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled) return;
    const t = at(e) ?? (tool === 'move' ? 'chest' : null); // the bed is everywhere
    if (!t) return;
    down = { t, x: e.clientX, y: e.clientY, at: performance.now(), far: 0, back: false, path: [t], ctx: now() };
    emit('hover', t, { x: e.clientX, y: e.clientY });
    if (tool !== 'move' && t !== 'handrub' && t !== 'gown') emit('pressStart', { tool, target: t, ctx: down.ctx, screen: { x: e.clientX, y: e.clientY } });
  });
  addEventListener('pointermove', (e) => {
    if (!down) return;
    const d = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (d > 10 && down.far <= 10) emit('pressEnd');
    if (down.far > 24 && d < down.far - 16) down.back = true; // it turned round
    down.far = Math.max(down.far, d);
    const t = at(e);
    if (t && down.path[down.path.length - 1] !== t) down.path.push(t);
  });
  addEventListener('pointerup', (e) => {
    if (!down) return;
    const { t, x, y, far, back, path, ctx: then } = down;
    const ms = performance.now() - down.at;
    down = null;
    emit('pressEnd'); emit('hover', null, { x: 0, y: 0 });
    const dx = e.clientX - x, dy = e.clientY - y, to = at(e, 5); // a link has to end right on a spot
    if (tool === 'move') {
      if (Math.hypot(dx, dy) < 20) return;
      const deg = ({ semi: 45, sitForward: 74 } as Partial<Record<Pose, number>>)[ctx.pose] ?? 0, up = deg - (dy * 190) / canvas.clientHeight;
      setPose(Math.abs(dy) > Math.abs(dx) ? (up < 19 ? 'supine' : up > 60 ? 'sitForward' : 'semi') : dx > 0 ? 'leftLateral' : 'rightLateral');
      emit('action', { kind: 'pose', pose: ctx.pose, ctx: now() });
      return;
    }
    if (t === 'gown' && far < 20) return;
    if (t === 'gown') ctx.exposed = !ctx.exposed;
    const gesture: BodyAction['gesture'] = t === 'handrub' ? 'tap' : t === 'gown' ? 'drag' : back ? 'wiggle' : far > 20 ? (to && to !== t ? 'link' : 'drag') : ms >= HOLD ? 'hold' : 'tap';
    emit('action', {
      kind: 'body', tool: t === 'handrub' ? 'hand' : tool, target: t, gesture, ms, ctx: then,
      ...(gesture === 'link' ? { to: to! } : {}),
      ...(gesture === 'drag' || gesture === 'link' ? { dir: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' as const : 'left' as const) : dy < 0 ? 'up' as const : 'down' as const } : {}),
      ...(far > 20 ? { path } : {}),
    });
  });
  const setPose = (p: Pose) => { ctx.pose = p; draw(); };
  new ResizeObserver(draw).observe(canvas);

  return {
    ctx,
    on(k, fn) {
      ((handlers[k] ??= []) as (typeof fn)[]).push(fn);
      return () => {};
    },
    setStation(s) { did.push(`station ${s.exposure}${s.manikin ? ' manikin' : ''}`); },
    setAct(a: Act | null, note) {
      if (a) { ctx.act = a; actEnds = performance.now() + ACT_MS; did.push(`act ${a}${note?.weakSide ? ` weak ${note.weakSide}` : ''}`); } else delete ctx.act;
      draw();
    },
    jerk(t, level) { did.push(`jerk ${t} ${level}`); },
    showLump(t) { if (t) did.push(`lump ${t}`); },
    cheer() {}, profPos: () => ({ x: 0, y: 0, visible: false }),
    load(c: PatientCase, who) {
      did.push(`load ${c.id} ${who ?? 'regular'}`);
      delete ctx.act;
      Object.assign(ctx, { view: 'side', pose: 'supine', breath: 'normal', exposed: false, armsOut: false });
      emit('view', 'side'); draw();
    },
    setTool(t) { tool = t; },
    setView(v) { ctx.view = v; emit('view', v); draw(); },
    setPose,
    setExposed(b) { ctx.exposed = b; },
    applyEffect(e) { if (e === 'armsOut') ctx.armsOut = true; else ctx.breath = e; },
    react() {},
    setGuide(t) { glowing = t ?? []; draw(); },
    setEnabled(b) { enabled = b; },
    die: async () => {}, revive: async () => {},
    screenPos(t) {
      const r = canvas.getBoundingClientRect(), p = spot(t);
      return { x: r.left + p.x, y: r.top + p.y, visible: true };
    },
    start: draw, stop() {}, dispose() {},
  };
}
