/** Flat stand-in for the 3D scene: a schematic patient with every target as a spot. */
import { TARGETS } from '../../types';
import type { Context, PatientCase, Pose, SceneAPI, SceneEvents, Target, Tool, View } from '../../types';

export const bestView = (_t: Target, _p: Pose): View => 'side';

export function createScene(canvas: HTMLCanvasElement): SceneAPI {
  const g = canvas.getContext('2d')!;
  const handlers: { [K in keyof SceneEvents]?: SceneEvents[K][] } = {};
  const ctx: Context = { view: 'side', pose: 'supine', breath: 'normal', exposed: false, armsOut: false };
  let tool: Tool = 'look';
  let enabled = true;
  let down: { t: Target; x: number; y: number; at: number } | null = null;

  const emit = <K extends keyof SceneEvents>(k: K, ...a: Parameters<SceneEvents[K]>) =>
    handlers[k]?.forEach((f) => (f as (...x: unknown[]) => void)(...a));

  function spot(t: Target) {
    const i = TARGETS.indexOf(t);
    const cols = 7, rows = Math.ceil(TARGETS.length / cols);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    return { x: ((i % cols) + 0.5) * (w / cols), y: (Math.floor(i / cols) + 0.5) * (h / rows) };
  }
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w; canvas.height = h;
    g.fillStyle = '#17453F'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8DB9D8';
    g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.2, h * 0.36, 0, 0, 7); g.fill();
    g.font = '10px sans-serif'; g.textAlign = 'center';
    for (const t of TARGETS) {
      const p = spot(t);
      g.fillStyle = '#e8b48f';
      g.beginPath(); g.arc(p.x, p.y, 9, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.fillText(t, p.x, p.y + 20);
    }
  }
  const at = (e: PointerEvent): Target | null => {
    const r = canvas.getBoundingClientRect();
    let best: Target | null = null, d = 24;
    for (const t of TARGETS) {
      const p = spot(t), n = Math.hypot(e.clientX - r.left - p.x, e.clientY - r.top - p.y);
      if (n < d) { d = n; best = t; }
    }
    return best;
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled) return;
    const t = at(e);
    if (!t) return;
    down = { t, x: e.clientX, y: e.clientY, at: performance.now() };
    const use = tool === 'move' || t === 'handrub' ? 'hand' : tool;
    emit('hover', t, { x: e.clientX, y: e.clientY });
    emit('pressStart', { tool: use, target: t, ctx: { ...ctx }, screen: { x: e.clientX, y: e.clientY } });
  });
  addEventListener('pointerup', (e) => {
    if (!down) return;
    const { t, x, y } = down;
    const ms = performance.now() - down.at;
    down = null;
    emit('pressEnd'); emit('hover', null, { x: 0, y: 0 });
    const dy = e.clientY - y, moved = Math.hypot(e.clientX - x, dy);
    const to = at(e);
    if (tool === 'move') {
      if (moved < 20) return;
      const pose: Pose = Math.abs(dy) > Math.abs(e.clientX - x) ? (dy < 0 ? 'semi' : 'supine') : 'leftLateral';
      setPose(pose);
      emit('action', { kind: 'pose', pose, ctx: { ...ctx } });
      return;
    }
    const gesture = moved > 20 ? (to && to !== t ? 'link' : 'drag') : ms >= 300 ? 'hold' : 'tap';
    if (t === 'gown' && gesture === 'drag') ctx.exposed = true;
    emit('action', {
      kind: 'body', tool: t === 'handrub' ? 'hand' : tool, target: t, gesture, ms, ctx: { ...ctx },
      ...(gesture === 'link' ? { to: to! } : {}),
      ...(gesture === 'drag' ? { dir: dy < 0 ? 'up' as const : 'down' as const } : {}),
    });
  });
  const setPose = (p: Pose) => { ctx.pose = p; };
  new ResizeObserver(draw).observe(canvas);

  return {
    ctx,
    on(k, fn) {
      ((handlers[k] ??= []) as (typeof fn)[]).push(fn);
      return () => {};
    },
    cheer() {}, profPos: () => ({ x: 0, y: 0, visible: false }),
    load(_c: PatientCase) { Object.assign(ctx, { view: 'side', pose: 'supine', breath: 'normal', exposed: false, armsOut: false }); draw(); },
    setTool(t) { tool = t; },
    setView(v) { ctx.view = v; emit('view', v); },
    setPose,
    setExposed(b) { ctx.exposed = b; },
    applyEffect(e) { if (e === 'armsOut') ctx.armsOut = true; else ctx.breath = e; },
    react() {},
    setGuide() {},
    setEnabled(b) { enabled = b; },
    die: async () => {}, revive: async () => {},
    screenPos(t) {
      const r = canvas.getBoundingClientRect(), p = spot(t);
      return { x: r.left + p.x, y: r.top + p.y, visible: true };
    },
    start: draw, stop() {}, dispose() {},
  };
}
