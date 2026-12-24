/** Every line that can be said aloud, for tools/voices. Best lines first, so a part-finished recording run is still useful. */
import { PHRASES, STATIONS, TALKS } from '../content';
import { speak } from '../engine/talk';
import { CAST, reply, setCast, voice } from './cast';
import { linesFor } from './flirt';
import { allProfLines } from './profs';
import { STUDENT_SAYS } from './student';
import { clipId, spoken, type Speaker } from './voices';

export interface Spoken { id: string; who: Speaker; text: string }
export function allSpoken(): Spoken[] {
  const out = new Map<string, Spoken>();
  const add = (who: Speaker, text: string) => { const s = spoken(text); if (/[a-z]/i.test(s)) out.set(clipId(who, text), { id: clipId(who, text), who, text: s }); };
  for (const [who, line] of allProfLines()) add(who, line);
  for (const p of PHRASES) add('student', STUDENT_SAYS[p.id] ?? '');
  for (const t of TALKS) for (const q of [...t.cards, ...t.decoys]) for (const she of [false, true]) add('student', speak(q.ask, she));
  const cast = [...CAST.filter((c) => c.id !== 'regular'), CAST[0]];
  for (const c of cast) { setCast(c.id); for (const l of linesFor(c.id).own) add(c.id, voice(l)); }
  for (const c of cast) {
    setCast(c.id);
    for (const p of PHRASES) add(c.id, voice(reply(p)));
    for (const s of STATIONS) if (!s.manikin) for (const k of s.cases) for (const r of Object.values(k.replies ?? {})) add(c.id, voice(r));
  }
  for (const c of cast) { setCast(c.id); for (const l of linesFor(c.id).shared) add(c.id, voice(l)); }
  for (const c of cast) {
    setCast(c.id);
    for (const t of TALKS) {
      const answers = [...t.cards.flatMap((q) => Object.values(q.answer)), ...t.decoys.map((d) => d.reply)];
      for (const a of answers) add(c.id, voice(speak(a, !!c.she)));
    }
  }
  setCast('regular');
  return [...out.values()];
}
