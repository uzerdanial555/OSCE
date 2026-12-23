/** What the student can pick up and say, station by station. Nothing here depends on the next step. */
import { PHRASES } from '../content';
import type { Act, PatientCase, Phrase, Pose, Station, Step, Tool } from '../types';

export const TOOL_NAME: Record<Tool, string> = {
  look: 'Look', hand: 'Hand', percuss: 'Percuss', diaphragm: 'Diaphragm', bell: 'Bell', move: 'Move',
  hammer: 'Hammer', torch: 'Torch', cotton: 'Cotton', pin: 'Pin', fork: 'Fork', tape: 'Tape', cuff: 'BP cuff', tourniquet: 'Tourniquet',
};

/** The phrase drawer. It depends on the group alone, so it never gives the station away. */
export const drawerFor = (group: Station['group']): Phrase[] =>
  PHRASES.filter((p) => p.category !== 'Offer' && (!p.stations || p.stations.includes(group)));

/** Two plain phrases mean the same as a staged one, so they start the same movement. */
const SAME_ACT: Partial<Record<string, Act>> = { swallow: 'swallow', cough: 'cough' };
export const actOf = (p: Phrase): Act | undefined => p.act ?? SAME_ACT[p.id];

/** The line that starts a movement: the one this step names if there is one, otherwise the first in the drawer. */
export function phraseFor(act: Act, station: Station, step?: Step): string | undefined {
  const drawer = drawerFor(station.group);
  const named = [step?.need ?? [], ...(step?.alt ?? [])].flat().flatMap((m) => m.phrase ?? []);
  return (drawer.find((p) => p.act === act && named.includes(p.id)) ?? drawer.find((p) => p.act === act))?.id;
}

/** He cannot do these from where he is, so asking also moves him. */
export const ACT_POSE: Partial<Record<Act, Pose>> = {
  romberg: 'standing', walk: 'standing', tandem: 'standing', bendForward: 'standing', bendSide: 'standing', wall: 'standing', tiptoe: 'standing',
  legsUp: 'supine', heelShin: 'supine', legsDown: 'sitEdge',
};

/** Which side the movement should fail on. Only when this case's own words for the movement name a side. */
export function weakSide(c: PatientCase, act: Act): 'R' | 'L' | undefined {
  const side = (s: 'R' | 'L') => Object.entries(c.weak ?? {}).filter(([t]) => t.endsWith(s)).reduce((n, [, mrc]) => n + 5 - mrc!, 0);
  const [r, l] = [side('R'), side('L')];
  const known = r > l || c.look?.ptosisR || c.look?.facialR || c.look?.tongueR ? 'R' : l > r ? 'L' : undefined;
  if (act === 'resist') return r === l ? undefined : known;
  const named = /\b(right|left)\b(?! angle)/i.exec(c.moves?.[act] ?? '')?.[1].toLowerCase();
  return named ? known ?? (named === 'right' ? 'R' : 'L') : undefined;
}

/** On the skills-lab manikin the answers stay neutral. */
export const plainReply = (p: Phrase): string => p.plain ?? (p.category === 'Instruct' || p.id === 'reduceIt' ? 'All right.' : p.reply);
