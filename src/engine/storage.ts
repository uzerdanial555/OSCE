/** Progress kept on this device. Every access is guarded: private mode and full quotas must not break the game. */
import type { Mode, Pose, Report, Station, Step, View } from '../types';
import { START_POSE } from '.';
import { isOffer } from './offers';

const KEY = 'three-hearts-v1';
const MAX_BOX = 5;
const DRILL_SIZE = 3;

export interface Best { score: number; grade: Report['grade']; stars: Report['stars']; ms: number }
export interface Drill {
  stationId: Station['id'];
  weak: string[];       // steps to practise, weakest first
  startAt: string[];    // every other step, to pass to createEngine
  pose: Pose; view?: View; exposed: boolean; // scene preset for the first weak step
}
interface Save {
  best: Record<string, Best>;
  boxes: Record<string, Record<string, number>>; // Leitner box 1..5 per station per step
  streak: { day: number; count: number };
}

const empty = (): Save => ({ best: {}, boxes: {}, streak: { day: 0, count: 0 } });

function load(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return { ...empty(), ...(raw && typeof raw === 'object' ? raw : {}) };
  } catch {
    return empty();
  }
}
function store(s: Save): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* progress is optional */ }
}

/** Local calendar day as a whole number, so consecutive days differ by 1. */
function dayNumber(at: number): number {
  const d = new Date(at);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

export function saveReport(r: Report, at: number = Date.now()): void {
  const s = load();
  const boxes = (s.boxes[r.stationId] ??= {});
  const shaky = new Set([...r.missed, ...r.outOfFlow]);
  for (const id of r.done) if (!shaky.has(id)) boxes[id] = Math.min(MAX_BOX, (boxes[id] ?? 1) + 1);
  for (const id of shaky) boxes[id] = 1;
  const key = `${r.stationId}:${r.mode}`;
  const best = s.best[key];
  if (r.mode !== 'drill' && (!best || r.score > best.score)) {
    s.best[key] = { score: r.score, grade: r.grade, stars: r.stars, ms: r.ms };
  }
  const today = dayNumber(at);
  if (s.streak.day !== today) s.streak = { day: today, count: s.streak.day === today - 1 ? s.streak.count + 1 : 1 };
  store(s);
}

/** Best run for this station at one difficulty; with no mode, the highest score at any. */
export function getBest(stationId: string, mode?: Mode): Best | null {
  const { best } = load();
  const modes: Mode[] = mode ? [mode] : ['practice', 'ward', 'exam'];
  return modes.flatMap((m) => best[`${stationId}:${m}`] ?? []).sort((a, b) => b.score - a.score)[0] ?? null;
}
export function getBoxes(stationId: string): Record<string, number> { return load().boxes[stationId] ?? {}; }

/** Consecutive days played, counting today or yesterday as still alive. */
export function getStreak(at: number = Date.now()): number {
  const { day, count } = load().streak;
  return dayNumber(at) - day <= 1 ? count : 0;
}

export function resetProgress(): void {
  try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}

const first = <T>(v: T | T[] | undefined): T | undefined => (Array.isArray(v) ? v[0] : v);

/** Up to three weak steps (box 1 or 2), or null. Offers are left to the swipe round of full runs. */
export function pickDrill(station: Station): Drill | null {
  const boxes = getBoxes(station.id);
  const weakSteps: Step[] = station.steps
    .filter((s) => !isOffer(s) && boxes[s.id] !== undefined && boxes[s.id] <= 2)
    .sort((a, b) => boxes[a.id] - boxes[b.id])
    .slice(0, DRILL_SIZE);
  if (!weakSteps.length) return null;
  const weak = weakSteps.map((s) => s.id);
  const startAt = station.steps.filter((s) => !weak.includes(s.id)).map((s) => s.id);

  const at = Math.min(...weakSteps.map((s) => station.steps.indexOf(s)));
  const step = station.steps[at];
  const before = station.steps.slice(0, at).flatMap((s) => s.need);
  const pose = first(step.need.find((m) => m.pose)?.pose) ?? [...before].reverse().find((m) => m.becomes)?.becomes ?? START_POSE[station.id];
  const view = first(step.need.find((m) => m.view)?.view);
  const exposed = before.some((m) => first(m.target) === 'gown');
  return { stationId: station.id, weak, startAt, exposed, pose, ...(view ? { view } : {}) };
}
