/** Every line that can be said aloud, for tools/voices. Best lines first, so a part-finished recording run is still useful. */
import { PHRASES, STATIONS } from '../content';
import { CAST, reply, setCast, voice } from './cast';
import { linesFor } from './flirt';
import { allProfLines } from './profs';
import { clipId, spoken, type Speaker } from './voices';

export interface Spoken { id: string; who: Speaker; text: string }
export function allSpoken(): Spoken[] {
  const out = new Map<string, Spoken>();
  const add = (who: Speaker, text: string) => { const s = spoken(text); if (/[a-z]/i.test(s)) out.set(clipId(who, text), { id: clipId(who, text), who, text: s }); };
  for (const [who, line] of allProfLines()) add(who, line);
  const cast = [...CAST.filter((c) => c.id !== 'regular'), CAST[0]];
  for (const c of cast) { setCast(c.id); for (const l of linesFor(c.id).own) add(c.id, voice(l)); }
  for (const c of cast) {
    setCast(c.id);
    for (const p of PHRASES) add(c.id, voice(reply(p)));
    for (const s of STATIONS) if (!s.manikin) for (const k of s.cases) for (const r of Object.values(k.replies ?? {})) add(c.id, voice(r));
  }
  for (const c of cast) { setCast(c.id); for (const l of linesFor(c.id).shared) add(c.id, voice(l)); }
  setCast('regular');
  return [...out.values()];
}
