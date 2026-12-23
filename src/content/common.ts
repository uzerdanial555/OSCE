import type { Match, PercussNote, SoundId, Step } from '../types';

export const PULSE_MS = 3000; // the clock runs x10 on the wrist and when watching the chest: 30 s
export const say = (phrase: string): Match => ({ phrase });
export const look = (target: Match['target'], more: Match = {}): Match => ({ tool: 'look', target, gesture: 'hold', minMs: 500, ...more });
export const press = (target: Match['target'], minMs = 600, more: Match = {}): Match => ({ tool: 'hand', target, gesture: 'hold', minMs, ...more });
export const listen = (target: Match['target'], more: Match = {}): Match => ({ tool: 'diaphragm', target, gesture: 'hold', minMs: 1200, ...more });
export const tapOn = (target: Match['target'], more: Match = {}): Match => ({ tool: 'percuss', target, gesture: ['tap', 'hold'], ...more });
export const glide = (target: Match['target'], to: Match['to'], more: Match = {}): Match => ({ tool: 'hand', target, gesture: 'link', to, ...more });

export const offer = (id: string, no: string, section: number, phrase: string, label: string): Step => ({
  id, no, label, section, need: [say(phrase)],
  tip: 'Say it to the examiner near the end. An offer costs you five seconds and earns the tick.',
  nudge: 'There is still something to say to the examiner.',
});

export const lungZones = ['antUpperR', 'antUpperL', 'antLowerR', 'antLowerL', 'axillaR', 'axillaL', 'postUpperR', 'postUpperL', 'postMidR', 'postMidL', 'postBaseR', 'postBaseL'] as const;
export const nine = ['rhc', 'epigastric', 'lhc', 'lumbarR', 'umbilical', 'lumbarL', 'rif', 'suprapubic', 'lif'] as const;

const sounds: Partial<Record<string, SoundId>> = {
  aortic: 'heartNormal', pulmonary: 'heartNormal', tricuspid: 'heartNormal', mitral: 'heartNormal', parasternal: 'heartNormal',
  carotidR: 'carotidNormal', carotidL: 'carotidNormal',
  umbilical: 'bowelNormal', epigastric: 'bowelNormal', lumbarR: 'bowelNormal', lumbarL: 'bowelNormal', rif: 'bowelNormal', lif: 'bowelNormal', suprapubic: 'bowelNormal', lhc: 'bowelNormal',
  rhc: 'silence', renalR: 'silence', renalL: 'silence',
};
const notes: Partial<Record<string, PercussNote>> = { rhc: 'dull', lhc: 'tympanic', flankR: 'tympanic', flankL: 'tympanic', mitral: 'dull', parasternal: 'dull', tricuspid: 'dull', aortic: 'resonant', pulmonary: 'resonant' };
for (const z of lungZones) { sounds[z] = 'breathNormal'; sounds[`${z}#ninetyNine`] = 'voiceNormal'; notes[z] = 'resonant'; }
for (const r of nine) notes[r] ??= 'tympanic';
export const baseSounds = sounds;
export const baseNotes = notes;

/** What a healthy patient shows. Cases override the keys that differ. */
export const baseSigns: Record<string, string> = {
  'look:chest': 'No scars or deformity. Both sides move equally.',
  'look:hands': 'Hands are pink and warm. No clubbing.',
  'look:hands!hold': 'Hands are pink and warm. No clubbing.',
  'look:hands^armsOut': 'The hands stay still. No flap.',
  'look:eyes': 'No pallor or icterus.',
  'look:mouth': 'Moist and pink. No central cyanosis.',
  'look:neck': 'JVP is not raised.',
  'look:face': 'He looks relaxed.',
  'look:back': 'No scars. The spine is straight.',
  'look:abdomen': 'Flat, moves with breathing. No scars.',
  'look:parotidR': 'No parotid swelling.', 'look:parotidL': 'No parotid swelling.',
  'hand:parotidR': 'No parotid swelling.', 'hand:parotidL': 'No parotid swelling.',
  'hand:wristR': 'Regular, normal volume.', 'hand:wristL': 'Regular, normal volume.',
  'hand:wristR!drag': 'Not collapsing.', 'hand:wristL!drag': 'Not collapsing.',
  'hand:wristR!link': 'No radio-radial delay.', 'hand:wristL!link': 'No radio-radial delay.',
  'hand:trachea': 'Trachea is central.',
  'hand:mitral': 'Apex beat in the 5th intercostal space, mid-clavicular line.',
  'hand:parasternal': 'No parasternal heave.',
  'hand:pulmonary': 'P2 is not palpable. No thrill.', 'hand:aortic': 'No thrill.',
  'hand:carotidR': 'Normal character.', 'hand:carotidL': 'Normal character.',
  'hand:shinR': 'No pitting.', 'hand:shinL': 'No pitting.', 'hand:sacrum': 'No sacral oedema.',
  'hand:antLowerR!link': 'Expansion is equal.', 'hand:antLowerL!link': 'Expansion is equal.',
  'hand:antUpperR!link': 'Expansion is equal.', 'hand:antUpperL!link': 'Expansion is equal.',
  'hand:postUpperR!link': 'Expansion is equal.', 'hand:postUpperL!link': 'Expansion is equal.',
  'hand:postMidR!link': 'Expansion is equal.', 'hand:postMidL!link': 'Expansion is equal.',
  'hand:postBaseR!link': 'Expansion is equal.', 'hand:postBaseL!link': 'Expansion is equal.',
  'hand:rif!link': 'No organ edge meets your hand.', 'hand:lhc@rightLateral': 'Spleen is not palpable.',
  'hand:flankR!link': 'Kidney is not ballotable.', 'hand:flankL!link': 'Kidney is not ballotable.',
};
for (const r of nine) baseSigns[`hand:${r}`] = 'Soft, not tender.';
