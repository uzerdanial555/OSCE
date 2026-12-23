/** What he does when asked. Each act writes goals for the rig every frame; the rig eases towards them.
 *  Arm goals are in the chest's rest frame (metres, +y head, +z front, +x his left); leg goals are relative to the hips. */
import { Vector3 } from 'three';
import type { Act, PatientCase, Pose } from '../types';
import { clamp, lerp, smooth } from './sdf';
import type { Look } from './look';

/** along: 1 = the hand simply continues the forearm. h: finger pose weights, see HAND_POSES. */
export interface ArmGoal { w: Vector3; f: Vector3; p: Vector3; e: Vector3; along: number; h: number[] }
/** a: ankle, pole: which way the knee points, pitch: toes down, yaw: toes out. */
export interface LegGoal { a: Vector3; pole: Vector3; pitch: number; yaw: number }
export interface Trunk { bend: number; curl: number; side: number; twist: number; nod: number; turn: number; tilt: number; shrug: number; rise: number; walk: number; yaw: number; sway: number }
export const STILL: Trunk = { bend: 0, curl: 0, side: 0, twist: 0, nod: 0, turn: 0, tilt: 0, shrug: 0, rise: 0, walk: 0, yaw: 0, sway: 0 };
/** Extra things on the face, on top of the expression. */
export interface FaceExtra { shut: number; ah: number; tongue: number; teeth: number; puff: number; converge: number; far: number; cover: number; talk: number; cough: number; gulp: number }
export const PLAIN: FaceExtra = { shut: 0, ah: 0, tongue: 0, teeth: 0, puff: 0, converge: 0, far: 0, cover: 0, talk: 0, cough: 0, gulp: 0 };
export interface Goals { arms: ArmGoal[]; legs: LegGoal[]; trunk: Trunk; face: FaceExtra; prop: 'cup' | 'cap' | 'coin' | null; quick: number; lumpIn: boolean; /** a movement that plays once has finished */ over: boolean }
export interface Scene { t: number; dt: number; pose: Pose; look: Look; text: string; weak: 'R' | 'L' | null; reach: Vector3 | null; coverSide: number; lumpSide: number; flexArm: number; blank: boolean }

/** He has to be on his feet, flat, or on the edge of the bed for these. */
export const NEEDS: Partial<Record<Act, Pose>> = { romberg: 'standing', walk: 'standing', tandem: 'standing', bendForward: 'standing', bendSide: 'standing', wall: 'standing', tiptoe: 'standing', legsUp: 'supine', legsDown: 'sitEdge', heelShin: 'supine' };
export const allowed = (a: Act, p: Pose) => !NEEDS[a] || NEEDS[a] === p || (a === 'heelShin' && p === 'semi');
/** Arms are busy, so they must not go back to a resting place for the current view. */
export const ARM_ACTS = new Set<Act>(['armsForward', 'fingerNose', 'flipHands', 'fist', 'prayer', 'reversePrayer', 'elbows', 'wristsUp', 'grip', 'armsUp', 'handsOnHips', 'finelyTremor', 'fixate', 'swallow', 'twist', 'reduce', 'walk', 'tandem', 'romberg', 'bendForward', 'bendSide', 'wall', 'tiptoe']);

const tri = (x: number) => { const f = x - Math.floor(x); return f < 0.5 ? f * 2 : 2 - f * 2; };
const ease = (x: number) => smooth(0, 1, x);
/** 0 → 1 → hold → 0 inside one part of a loop. */
const pulse = (u: number, a: number, b: number, r = 0.05) => smooth(a, a + r, u) * smooth(b, b - r, u);
const DOWN = new Vector3(0, -1, 0);

export function perform(act: Act, g: Goals, s: Scene) {
  const { t, look: L } = s, A = g.arms, T = g.trunk, F = g.face;
  const each = (fn: (a: ArmGoal, side: number) => void) => A.forEach((a, i) => fn(a, i ? 1 : -1));
  const weakAt = (side: number) => (s.weak === 'R' ? side < 0 : s.weak === 'L' ? side > 0 : false);
  const stiff = /barely|hardly|stiff in every|stays flat|plank/i.test(s.text), sore = /hurt|sore|stops|pain/i.test(s.text), clumsy = /overshoot|clumsy|irregular/i.test(s.text);
  /** Arms hang straight down whatever the trunk does: pitch forward and lean to the side are undone. */
  const hang = (pitch: number, lean: number, out = 0.05) => each((a, side) => {
    const d = DOWN.clone().applyAxisAngle(new Vector3(0, 0, 1), -lean).applyAxisAngle(new Vector3(1, 0, 0), -pitch);
    a.w.set((0.186 + L.shoulder) * side, 0.477, 0).addScaledVector(d, 0.482); a.w.x += side * out; a.f.copy(d); a.p.set(-side, 0, 0.1); a.e.set(side * 0.35, 0, -1); a.along = 0.6;
  });
  switch (act) {
    case 'relax': case 'headTurn': if (act === 'headTurn') T.turn = Math.sin(t * 1.4) * 0.75; break;
    case 'resist': if (s.flexArm) each((a, side) => { if (side !== s.flexArm) return; a.w.set(side * 0.27, 0.42, 0.27); a.f.set(0, 0.8, 0.3); a.p.set(-side * 0.2, 0.3, -1); a.e.set(side * 0.5, -1, 0.1); a.along = 1; a.h = [0, 1, 0, 0, 0]; }); break;
    case 'clench': break;
    case 'eyesShut': F.shut = 1; break;
    case 'farNear': { const near = smooth(0.42, 0.55, (t / 4.2) % 1) * smooth(1, 0.94, (t / 4.2) % 1); F.converge = near; F.far = 1 - near; break; }
    case 'followFinger': break;
    case 'fixate': F.cover = s.coverSide; each((a, side) => { if (side !== s.coverSide) return; a.w.set(side * 0.118, 0.688, 0.185); a.f.set(-side * 0.5, 0.88, 0.02); a.p.set(-side * 0.1, 0.05, -1); a.e.set(side, -0.75, 0.1); a.along = 0; }); break;
    case 'faceMoves': { const u = (t / 6) % 1; F.shut = pulse(u, 0.02, 0.32) * 1.3; F.puff = pulse(u, 0.36, 0.64); F.teeth = pulse(u, 0.68, 0.98); break; }
    case 'bite': break;
    case 'ah': F.ah = 1; T.nod = -0.12; break;
    case 'tongue': F.tongue = smooth(0, 0.4, t); break;
    case 'shrug': T.shrug = 1; T.turn = Math.sin(t * 1.1) * 0.6; break;
    case 'speech': F.talk = 0.35 + 0.35 * Math.sin(t * (clumsy || /Scanning/.test(s.text) ? 7 : 19)) * Math.sin(t * 5.3); break;
    case 'armsForward': case 'finelyTremor': {
      const up = act === 'armsForward', fall = clamp((t - 1) / 5, 0, 1); if (up) F.shut = 1;
      each((a, side) => { const w = up && weakAt(side) ? ease(fall) : 0; a.w.set(side * 0.15, 0.47 - w * 0.2, 0.45); a.f.set(-side * 0.02, -w * 0.35, 1); a.p.set(-side * w * 1.1, up ? 1 - w * 1.25 : -1, 0); a.e.set(side, -0.7, 0); a.along = 0; a.h = up ? [w * 0.4, 0, 0, 0, 0] : [0, 0, 0, 1, 0]; });
      break;
    }
    case 'fingerNose': {
      const side = Math.floor(t / 7) % 2 ? 1 : -1, slow = weakAt(side) ? 0.6 : 1, u = tri((t % 7) * 0.5 * slow), k = ease(u), tail = Math.max(0, Math.abs(u - 0.5) * 2 - 0.3), shake = clumsy ? tail * 0.03 : 0;
      each((a, d) => {
        if (d !== side) return; const nose = new Vector3(d * 0.135, 0.715, 0.245), out = s.reach ? s.reach.clone().add(new Vector3(0, -0.01, -0.165)) : new Vector3(d * 0.1, 0.6, 0.41);
        const from = new Vector3((0.186 + L.shoulder) * d, 0.477, 0), v = out.sub(from); if (v.length() > 0.485) v.setLength(0.485); out.copy(from).add(v);
        a.w.lerpVectors(out, nose, k); a.w.x += Math.sin(t * 24) * shake; a.w.y += Math.sin(t * 19 + 1) * shake;
        a.f.set(-d * 0.8 * k, 0.05 + 0.24 * k, lerp(1, -0.42, k)); a.p.set(-d * 0.25 * k, lerp(-1, 0.1, k), lerp(0, -1, k)); a.e.set(d, 0.35, -0.1); a.along = 0; a.h = [0, 0, 1, 0, 0];
      });
      g.quick = 16; break;
    }
    case 'flipHands': {
      const top = s.weak === 'R' ? (t % 10 < 6 ? -1 : 1) : Math.floor(t / 5) % 2 ? 1 : -1, bad = clumsy || weakAt(top), rate = bad ? 1.1 : 2.4, n = t * rate, flipped = Math.floor(n) % 2, u = n - Math.floor(n), turn = Math.PI * (flipped + (flipped ? -1 : 1) * ease(clamp(u * 1.6 - 0.3, 0, 1))), lift = Math.sin(Math.PI * clamp(u * 1.3, 0, 1)) * (0.07 + (bad ? Math.sin(t * 5) * 0.02 : 0));
      each((a, d) => {
        a.f.set(-d * 0.78, 0.02, 0.62); a.e.set(d, -0.6, -0.2); a.along = 0;
        if (d !== top) { a.w.set(d * 0.125, 0.285, 0.235); a.p.set(0, 1, 0.12); } else { a.w.set(d * 0.125, 0.33 + lift, 0.235); const ax = a.f.clone().normalize(); a.p.set(0, -1, 0).applyAxisAngle(ax, turn * d); }
      });
      g.quick = 22; break;
    }
    case 'fist': { const u = (t / 5) % 1, k = smooth(0.02, 0.16, u) * (1 - smooth(0.45, 0.95, u)), most = /do not reach/i.test(s.text) ? 0.55 : /stop just short/i.test(s.text) ? 0.8 : 1, c = k * most; each((a, d) => { a.w.set(d * 0.115, 0.27, 0.3); a.f.set(d * 0.05, 0.75, 0.75); a.p.set(0, 0.75, -0.75).multiplyScalar(-1); a.e.set(d, -0.8, -0.1); a.along = 0; a.h = [Math.max(0, 1 - Math.abs(c * 2 - 1)), clamp(c * 2 - 1, 0, 1), 0, 0, 0]; }); break; }
    case 'prayer': { const gap = /do not meet/i.test(s.text) ? 0.026 : 0; each((a, d) => { a.w.set(d * (0.0215 + gap + (L.cat ? 0.006 : 0)), gap ? 0.37 : 0.335, 0.25); a.f.set(-d * gap * 5, 1, 0.12); a.p.set(-d, 0, 0); a.e.set(d, -0.25, -0.1); a.along = 0; }); break; }
    case 'reversePrayer': { const early = /early/i.test(s.text); each((a, d) => { a.w.set(d * (early ? 0.055 : 0.024), early ? 0.4 : 0.43, 0.24); a.f.set(-d * (early ? 0.25 : 0), -1, 0.15); a.p.set(d, 0, 0); a.e.set(d, 0.1, -0.1); a.along = 0; }); break; }
    case 'elbows': { const k = ease(tri(t / 3.4)); each((a, d) => { a.w.set(d * lerp(0.27, 0.2, k), lerp(0.055, 0.45, k), lerp(0.2, 0.225, k)); a.f.set(0, 0, 1); a.p.set(-d * 0.15, lerp(0.5, 0.35, k), lerp(0.7, -1, k)); a.e.set(d * 0.45, -0.5, -0.8); a.along = 1; }); break; }
    case 'wristsUp': each((a, d) => { a.w.set(d * 0.13, 0.36, 0.36); a.f.set(d * 0.03, 1, 0.12); a.p.set(0, -0.12, 1); a.e.set(d, -0.8, -0.1); a.along = 0; a.h = [0, 0, 0, 0.4, 0]; }); break;
    case 'grip': {
      const u = (t / 7) % 1, cap = u < 0.58; g.prop = cap ? 'cap' : 'coin';
      each((a, d) => {
        a.along = 0; a.e.set(d, -0.7, -0.1);
        if (cap && d > 0) { a.w.set(0.095, 0.255, 0.27); a.f.set(-0.72, 0.1, 0.66); a.p.set(-0.6, 0.12, -0.66); a.h = [1, 0, 0, 0, 0]; }
        else if (cap) { const tw = Math.sin(t * 6) * 0.45; a.w.set(-0.075, 0.475, 0.235); a.f.set(0.5 + tw * 0.4, -0.72, 0.42); a.p.set(0.4, -0.4, -0.5 + tw); a.h = [0.9, 0, 0, 0, 0]; }
        else if (d > 0) { a.w.set(0.125, 0.24, 0.24); a.f.set(-0.6, 0, 0.8); a.p.set(0, 1, 0.05); }
        else { const q = ease(tri((u - 0.58) / 0.42)); a.w.set(-0.045, 0.34 + (1 - q) * 0.08, 0.255); a.f.set(0.62, -0.6, 0.55); a.p.set(0.3, -0.5, -0.8); a.h = [0.75, 0, 0, 0, 0]; }
      });
      g.quick = 10; break;
    }
    case 'armsUp': each((a, d) => { if (s.pose === 'semi' || s.pose === 'supine') { a.w.set(d * 0.13, 0.86, -0.02); a.f.set(-d * 0.85, 0.05, -0.42); a.p.set(-d * 0.2, -0.75, 0.5); a.e.set(d, 0.1, 0.15); a.along = 0; } else { a.w.set(d * 0.235, 0.95, 0.03); a.f.set(0, 1, 0); a.p.set(-d, 0, 0.35); a.e.set(d, 0, -0.35); a.along = 0.5; } }); break;
    case 'handsOnHips': each((a, d) => { a.w.set(d * 0.205, 0.085, 0.03); a.f.set(-d * 0.55, -0.5, 0.6); a.p.set(-d * 0.75, -0.15, -0.55); a.e.set(d, 0.05, -0.2); a.along = 0; }); break;
    case 'swallow': { const u = (t / 4.4) % 1, up = pulse(u, 0.0, 0.42, 0.14); F.gulp = pulse(u, 0.52, 0.74, 0.08); g.prop = 'cup'; T.nod = -0.16 * up; each((a, d) => { if (d < 0) return; a.w.set(lerp(0.17, 0.13, up), lerp(0.2, 0.665, up), lerp(0.24, 0.235, up)); a.f.set(-0.85, lerp(0.1, 0.25, up), lerp(0.55, 0.12, up)); a.p.set(-0.35, 0.05, -0.9); a.e.set(1, -0.6, 0); a.along = 0; a.h = [0.9, 0, 0, 0, 0]; }); break; }
    case 'cough': { const u = (t % 2.6) / 2.6; F.cough = pulse(u, 0.3, 0.42, 0.05) + pulse(u, 0.46, 0.56, 0.04) * 0.7; T.turn = 0.62; T.curl = F.cough * 0.1; g.quick = 14; break; }
    case 'reduce': { const u = clamp(t / 3.2, 0, 1), in2 = pulse(u, 0.08, 0.98, 0.25); g.lumpIn = t > 1.7; const k = s.lumpSide || -1; each((a, d) => { if (d !== k || t > 3.4) return; a.w.lerp(new Vector3(d * 0.125, 0.115, 0.17), in2); a.f.lerp(new Vector3(-d * 0.35, -1, -0.1), in2); a.p.lerp(new Vector3(0, -0.1, -1), in2); a.along = 0; }); break; }
    case 'heelShin': {
      const side = Math.floor(t / 6) % 2 ? 1 : -1, u = ((t % 6) / 3) % 1, down = smooth(0.1, 0.72, u), off = pulse(u, 0.74, 1.08, 0.12), wob = clumsy || /wobble/i.test(s.text) ? Math.sin(t * 15) * 0.02 : 0;
      g.legs.forEach((l, i) => {
        const d = i ? 1 : -1; if (d !== side) { l.a.set(d * 0.075, -0.752, -0.045); l.yaw = 0; l.pitch = 0.2; return; }
        const y = u < 0.74 ? lerp(-0.37, -0.68, down) : lerp(-0.68, -0.37, smooth(0.78, 1, u)); l.a.set(-d * 0.055 + wob, y + 0.03, lerp(0.112, 0.055, down) + off * 0.09); l.pole.set(d * 0.75, 0.1, 0.8); l.pitch = 0.1; l.yaw = 0.35;
      });
      g.quick = 11; break;
    }
    case 'romberg': { const unsteady = /sways/i.test(s.text), shut = t > 2; g.over = t > 6.5; F.shut = shut ? 1 : 0; T.sway = Math.sin(t * 1.3) * (unsteady && shut ? 0.075 : 0.012) + (unsteady && shut ? Math.sin(t * 3.1) * 0.025 : 0); g.legs.forEach((l, i) => { l.a.set((i ? 1 : -1) * 0.045, -0.754, 0); l.yaw = -0.16; }); each((a, d) => { if (unsteady && shut) { a.w.x += d * 0.09; a.w.y += 0.06; } }); break; }
    case 'walk': case 'tandem': {
      const tan = act === 'tandem', wide = /wide/i.test(s.text), scissor = /cross|scissor/i.test(s.text), limp = /limps/i.test(s.text), steppage = /lifts the right knee/i.test(s.text), shaky = tan && /arm after|holds your arm|too stiff/i.test(s.text);
      const speed = tan ? 0.17 : scissor ? 0.2 : /slow/i.test(s.text) ? 0.27 : 0.36, leg = 2.5, to = leg * speed, turn = /plank/i.test(s.text) ? 1.5 : 0.8, u = Math.min(t, 2 * (leg + turn)); g.over = t >= 2 * (leg + turn); // out, turn, back, turn: once
      const back = u >= leg + turn, v = back ? u - leg - turn : u, walking = v < leg, k = clamp(v / leg, 0, 1);
      T.walk = back ? lerp(to, 0, k) : lerp(0, to, k); T.yaw = (back ? Math.PI : 0) + (walking ? 0 : Math.PI * ease((v - leg) / turn));
      const stride = tan ? 0.15 : scissor ? 0.14 : 0.24, ph = (t * speed * Math.PI) / (stride * 1.0);
      g.legs.forEach((l, i) => {
        const d = i ? 1 : -1, right = d < 0, p = ph + (right ? Math.PI : 0) + (limp && right ? 0.35 : 0), go = walking ? 1 : 0.45, sw = Math.sin(p), lift = Math.max(0, Math.cos(p));
        const st = stride * (limp && right ? 0.6 : 1) * go, base = tan ? 0.012 : scissor ? -0.035 : wide ? 0.17 : 0.07, high = steppage && right ? 0.2 : scissor ? 0.035 : tan ? 0.06 : 0.075;
        l.a.set(d * base, -0.752 + lift * high, sw * st * 0.75); l.pole.set(d * (scissor ? -0.25 : 0.05), 0.12, 1); l.yaw = tan || scissor ? 0 : 0.12; l.pitch = (steppage && right ? lift * 0.75 : 0) + (sw < 0 ? -sw * 0.35 : sw * -0.12) * go;
      });
      T.rise = Math.abs(Math.cos(ph)) * 0.012 - 0.012; T.sway = Math.sin(ph) * (wide ? 0.05 : limp ? 0.045 : 0.018) + (shaky ? Math.sin(t * 2.7) * 0.07 : 0); T.twist = stiff ? 0 : Math.sin(ph) * 0.07; if (scissor) T.bend = 0.06;
      each((a, d) => { const w = Math.sin(ph + (d < 0 ? 0 : Math.PI)) * (tan ? 0 : stiff ? 0.05 : 0.17); a.w.set(d * (tan ? 0.4 : 0.25), tan ? 0.13 : 0.0 + Math.abs(w) * 0.12, w); a.f.set(d * (tan ? 0.5 : 0), -1, w * 1.5); a.p.set(-d, tan ? -1 : 0, 0.1); a.e.set(d * 0.4, 0, -1); a.along = 0.6; });
      g.quick = 18; break;
    }
    case 'legsUp': g.legs.forEach((l, i) => { const a = 1.12, d = i ? 1 : -1; l.a.set(d * 0.16, -Math.cos(a) * 0.752, Math.sin(a) * 0.752); l.pole.set(d * 0.15, Math.sin(a), Math.cos(a)); l.pitch = 0.05; l.yaw = 0.1; }); break;
    case 'legsDown': break;
    case 'tiptoe': { const k = ease(tri(t / 1.9)); T.rise = k * 0.066; g.legs.forEach((l) => { l.pitch = k * 0.56; }); g.quick = 14; break; }
    case 'bendForward': { const hip = stiff ? 0.85 : sore ? 0.55 : 1.05, sp = stiff ? 0.02 : sore ? 0.12 : 0.3; T.bend = hip; T.curl = sp; T.nod = 0.25; hang(hip + sp * 2, 0, 0); break; }
    case 'bendSide': { const u = (t / 6) % 1, k = pulse(u, 0.03, 0.47, 0.14) - pulse(u, 0.53, 0.97, 0.14), most = stiff ? 0.13 : sore ? 0.4 : 0.62; T.side = k * most; T.tilt = -k * most * 0.2; hang(0, k * most, 0.045); break; }
    case 'wall': break;
    case 'neckMoves': { const u = (t / 9) % 1, m = stiff ? 0.28 : 1, q = (i: number) => pulse(u, i / 6 + 0.01, (i + 1) / 6 - 0.01, 0.045); T.nod = (q(0) * 0.62 - q(1) * 0.62) * m; T.tilt = (q(2) * 0.55 - q(3) * 0.55) * m; T.turn = (q(4) * -0.95 + q(5) * 0.95) * m; break; }
    case 'twist': { const u = (t / 6) % 1, k = pulse(u, 0.03, 0.47, 0.14) - pulse(u, 0.53, 0.97, 0.14); T.twist = k * (stiff ? 0.16 : sore ? 0.32 : 0.75); each((a, d) => { a.w.set(-d * 0.075, 0.375 - (d > 0 ? 0.035 : 0), 0.175 + (d > 0 ? 0.045 : 0)); a.f.set(-d * 0.8, 0.62, -0.12); a.p.set(0, 0, -1); a.e.set(d * 0.75, -0.8, 0.3); a.along = 0; }); break; }
  }
}
