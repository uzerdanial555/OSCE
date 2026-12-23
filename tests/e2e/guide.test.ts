import { describe, expect, it } from 'vitest';
import { PHRASES, STATIONS } from '../../src/content';
import { createEngine } from '../../src/engine';
import type { BodyAction, Context, Station, Target, View } from '../../src/types';
import { flirt, resetFlirt } from '../../src/ui/flirt';
import { nextPart, spotName, todo, type Todo } from '../../src/ui/guide';
import { ACT_POSE, actOf, drawerFor, phraseFor, plainReply, weakSide } from '../../src/ui/kit';
import { partName } from '../../src/ui/names';
import { bestView } from '../../src/ui/fakes/scene';

/** Plays a station by doing only what the Easy guide says. Returns what it was told. */
function follow(station: Station, patient = station.cases[0]): Todo[] {
  let t = 0;
  const engine = createEngine({ station, patient, mode: 'practice', now: () => (t += 500) });
  const ctx: Context = { view: 'side', pose: station.startPose, breath: 'normal', exposed: false, armsOut: false };
  const told: Todo[] = [];
  const see = { visible: (x: Target) => bestView(x, ctx.pose) === ctx.view, bestView };
  for (let n = 0; n < 400; n++) {
    const g = engine.guide();
    if (!g) return told;
    const m = nextPart(g, ctx);
    const d = todo(m, ctx, 'look', see, { station, step: g.step });
    told.push(d);
    if (d.view) { ctx.view = d.view; continue; }
    if (d.speak) {
      const p = PHRASES.find((x) => x.id === d.speak)!;
      expect(drawerFor(station.group)).toContain(p);
      const r = engine.act({ kind: 'speech', phrase: p.id, ctx: { ...ctx } });
      expect(r.kind, `${station.id} ${g.step.id} ${p.id}`).not.toBe('unsafe');
      const act = actOf(p), pose = p.pose ?? (act && ACT_POSE[act]);
      if (pose && pose !== ctx.pose) { ctx.pose = pose; engine.act({ kind: 'pose', pose, ctx: { ...ctx } }); }
      if (act) ctx.act = act;
      if (p.effect === 'armsOut') ctx.armsOut = true; else if (p.effect) ctx.breath = p.effect;
      continue;
    }
    if (d.move) { ctx.pose = d.move; engine.act({ kind: 'pose', pose: d.move, ctx: { ...ctx } }); continue; }
    if (d.tool) expect(station.kit, `${station.id} ${g.step.id}`).toContain(d.tool);
    const gesture = m.through ? 'drag' : m.to ? 'link' : [m.gesture ?? 'tap'].flat()[0];
    const a: BodyAction = {
      kind: 'body', tool: (d.tool ?? 'hand') as BodyAction['tool'], target: d.targets![0], gesture, ms: (m.minMs ?? 0) + 100, ctx: { ...ctx },
      ...(m.to ? { to: [m.to].flat()[0] } : {}), ...(m.dir ? { dir: m.dir } : {}), ...(m.through ? { path: m.through } : {}),
    };
    const r = engine.act(a);
    if (a.target === 'gown') ctx.exposed = !ctx.exposed;
    expect(['unsafe', 'notYet', 'stray'], `${station.id} ${g.step.id}: ${d.text}`).not.toContain(r.kind);
  }
  throw new Error(`${station.id} never ended: ${told.slice(-3).map((x) => x.text).join(' / ')}`);
}

describe('the Easy guide', () => {
  for (const s of STATIONS) it(`gets through ${s.id} on its own words`, () => {
    for (const c of s.cases) follow(s, c);
    const texts = follow(s).map((x) => x.text).join('\n');
    expect(texts).not.toMatch(/undefined|\[object|the the/);
  });
  it('names every target, and the tag above the finger never names a landmark', () => {
    for (const s of STATIONS) for (const x of s.steps) for (const m of [x.need, ...(x.alt ?? [])].flat()) for (const t of [m.target ?? []].flat()) {
      expect(spotName(t), t).not.toMatch(/[A-Z]$|undefined/);
      expect(partName(t), t).not.toMatch(/undefined|[a-z][A-Z]|tendon|vein|junction|tubercle|pulse|\d/);
      expect(partName(t)).not.toBe(t);
    }
  });
});

describe('the bedside', () => {
  it('starts every movement a step asks for from a line in the drawer', () => {
    for (const s of STATIONS) for (const x of s.steps) for (const m of [x.need, ...(x.alt ?? [])].flat()) for (const a of [m.act ?? []].flat()) expect(phraseFor(a, s, x), `${s.id} ${x.id} ${a}`).toBeTruthy();
  });
  it('only shows a weak side the case describes', () => {
    const at = (id: string) => STATIONS.flatMap((s) => s.cases).find((c) => c.id === id)!;
    expect(weakSide(at('ulneuro-stroke'), 'armsForward')).toBe('R');
    expect(weakSide(at('ulneuro-c7'), 'armsForward')).toBeUndefined(); // no drift in a root lesion
    expect(weakSide(at('ulneuro-c7'), 'resist')).toBe('R');
    expect(weakSide(at('cranial-iii'), 'farNear')).toBe('R');
    expect(weakSide(at('cranial-normal'), 'faceMoves')).toBeUndefined();
    expect(weakSide(at('hernia-direct'), 'cough')).toBe('L');
    expect(weakSide(at('hand-normal'), 'prayer')).toBeUndefined();
    expect(weakSide(at('llneuro-cord'), 'resist')).toBeUndefined();
  });
  it('keeps the manikin neutral', () => {
    for (const p of drawerFor('surgical')) expect(plainReply(p), p.id).not.toMatch(/weee|superhero|calf day|casual|if i must|flexing|in\. ?$/i);
  });
  it('never jokes about pulses or symptoms where that could pass for a sign', () => {
    for (const s of ['thyroid', 'posturalbp', 'ulneuro', 'history', 'amt']) for (const who of ['regular', 'vivian', 'marcus', 'mochi'] as const) {
      resetFlirt();
      for (let t = 10_000; t < 3_000_000; t += 10_000) expect(flirt(who, `${s}.nothing`, t, () => 0.1) ?? '').not.toMatch(/sped up|resting heart|symptom|complaint/);
    }
  });
});
