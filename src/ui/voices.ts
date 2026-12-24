/** Recorded voices for the patients and the professors. A line without a recording simply stays as text. */
import type { CharacterId, ProfId } from '../types';
export type Speaker = CharacterId | ProfId | 'student';

/** What is actually said: no stage directions. Empty means there is nothing to say aloud. */
export const spoken = (text: string): string =>
  /^\s*Examiner:/.test(text) ? '' : text.replace(/\([^)]*\)|\*[^*]*\*/g, ' ').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
/** Short stable file name for a line (FNV-1a). */
export function clipId(who: Speaker, text: string): string {
  let n = 0x811c9dc5;
  for (const ch of spoken(text)) { n ^= ch.codePointAt(0)!; n = Math.imul(n, 0x01000193) >>> 0; }
  return `${who}-${n.toString(16).padStart(8, '0')}`;
}

const have = new Set<string>();
const loaded = new Map<string, Promise<AudioBuffer | null>>();
let ctx: AudioContext | null = null, playing: AudioBufferSourceNode | null = null, turn = 0, waiting = 0, tail = Promise.resolve();
export const hasVoices = () => have.size > 0;
export async function loadVoices(): Promise<void> {
  try { for (const id of (await (await fetch('/voices/manifest.json')).json()) as string[]) have.add(id); } catch { /* text only */ }
}
/** Phones only allow sound that starts from a touch, so wake the player on the first one. */
export function unlockVoices() { if (have.size) { ctx ??= new AudioContext(); void ctx.resume(); } }
export function hushVoice() { turn++; waiting = 0; tail = Promise.resolve(); try { playing?.stop(); } catch { /* already over */ } playing = null; }
/** Lines take turns: the student asks, then he answers. `fresh` cuts off whatever is being said. */
export function sayAloud(who: Speaker, text: string, fresh = false): Promise<void> {
  const id = clipId(who, text);
  if (!ctx || !have.has(id)) return Promise.resolve();
  if (fresh) hushVoice();
  else if (waiting >= 3) return Promise.resolve(); // better silent than far behind
  const mine = turn, c = ctx;
  if (!loaded.has(id)) loaded.set(id, fetch(`/voices/${id}.m4a`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).catch(() => null));
  waiting++;
  return (tail = tail.then(async () => {
    const clip = await loaded.get(id)!;
    if (clip && mine === turn) {
      await new Promise<void>((over) => {
        playing = new AudioBufferSourceNode(c, { buffer: clip });
        playing.connect(new GainNode(c, { gain: 0.9 })).connect(c.destination);
        playing.onended = () => over();
        playing.start();
      });
    }
    if (mine === turn) waiting--;
  }));
}
