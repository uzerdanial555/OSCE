import type { PatientCase, Phrase, Station, Target } from '../types';
import { baseNotes, baseSigns, baseSounds, listen, look, offer, press, say } from './common';

const on = (keys: string[], text: string): Record<string, string> => Object.fromEntries(keys.map((k) => [k, text]));
const GROIN: Target[] = ['groinR', 'groinL'];
const up = { pose: 'standing' as const };
const flat = { pose: 'supine' as const };

const signs: Record<string, string> = {
  ...baseSigns,
  'look:face': 'The patient looks comfortable.',
  ...on(GROIN.map((t) => `look:${t}`), 'No swelling, scar or skin change on this side.'),
  ...on(GROIN.map((t) => `hand:${t}`), 'No swelling and no cough impulse on this side.'),
  'look:scrotum': 'No swelling or skin change.',
  'hand:scrotum': 'Both testes feel normal. The groin swelling does not reach the scrotum.',
  'hand:asis': 'The anterior superior iliac spine: the lateral end of the inguinal ligament.',
  'hand:deepRing': 'Your finger covers the deep ring, 2 cm above the midpoint of the inguinal ligament.',
};
const c = (p: Omit<PatientCase, 'signs' | 'sounds' | 'notes'> & Partial<PatientCase>): PatientCase => ({
  ...p, signs: { ...signs, ...p.signs }, sounds: { ...baseSounds, groinR: 'silence', groinL: 'silence', scrotum: 'silence', ...p.sounds }, notes: { ...baseNotes, ...p.notes },
  moves: { reduce: 'The swelling goes back completely.', ...p.moves },
});

export const HERNIA_PHRASES: Phrase[] = [
  { id: 'describeHernia', category: 'Talk', text: 'Describe the hernia: site, size, shape, surface, edges, consistency, fluctuance, pulsatility, skin', reply: 'Examiner: "Noted. Carry on."', stations: ['surgical'] },
  { id: 'offerHerniaCause', category: 'Offer', text: 'Do respiratory, abdominal and per rectal examinations to look for a cause of straining', reply: 'Examiner: "Noted. Carry on."' },
];

export const hernia: Station & { fairOffers: string[] } = {
  id: 'hernia', group: 'surgical', short: 'Hernia', kit: ['look', 'hand', 'percuss', 'diaphragm', 'bell', 'move', 'hammer', 'cotton'], startPose: 'supine', exposure: 'legs', manikin: true,
  swipe: { prompt: 'To complete my examination, I would like to...' }, fairOffers: ['offerPR', 'offerGenitalia', 'offerHernia', 'offerPeakFlow', 'offerSputum', 'offerAbdoMass', 'offerNodeRegions', 'offerVitals'],
  title: 'Inguinal hernia', tagline: '13 steps, practised on the skills-lab manikin.', parMs: 5 * 60_000,
  sections: ['Set up', 'Inspect', 'Palpate', 'Reduce and control', 'Listen', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Wash your hands (water and soap/alcohol rub)', need: [{ target: 'handrub' }], nudge: 'Something comes before any contact.', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduce yourself to the patient and explain what you are about to do', need: [say('introduce')], nudge: 'The patient needs to know who you are and why.', tip: 'Give your name, explain the examination, get consent and offer a chaperone.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Expose the patient to include both groins and the lower limbs and position him/her standing', need: [{ target: 'gown', tool: 'hand' }, { becomes: 'standing' }], alt: [[{ target: 'gown', tool: 'hand' }, say('standUp')]], after: ['intro'], nudge: 'A hernia is easiest to see in one position.', tip: 'Begin with the patient standing. On this manikin the shorts stay on.' },

    { id: 'inspect', no: '4', section: 1, critical: true, label: 'Inspect: any obvious swelling of the groin and the scrotum (if not apparent, ask patient to cough), overlying skin changes and erythema, surgical scars (recurrent hernia), and the contralateral side', need: [look('groinR', up), look('groinL', up), look(GROIN, { ...up, act: 'cough' })], after: ['expose'], nudge: 'Compare both sides, and raise the pressure inside.', tip: 'Look at both groins for swelling, redness and scars, then ask for a cough and look again.' },

    { id: 'landmarks', no: '5', section: 2, critical: true, label: 'Define the anatomy by palpating the pubic tubercle and anterior superior iliac spine, with the inguinal ligament running between the two', need: [press('pubicTubercle'), press('asis')], after: ['expose'], nudge: 'Find two bony points first.', tip: 'Pubic tubercle medially, anterior superior iliac spine laterally. The ligament runs between them.' },
    { id: 'askPain', no: '6', section: 2, critical: true, label: 'Check with the patient if there is any pain', need: [say('askPain')], after: ['intro'], nudge: 'Ask before you press.', tip: 'Ask about pain before you palpate the swelling.' },
    { id: 'coughImpulse', no: '6', section: 2, critical: true, label: 'Palpate the swelling and confirm that it is a hernia by examining for a palpable cough impulse', need: [press(GROIN, 600, { ...up, act: 'cough' })], after: ['askPain', 'expose'], nudge: 'What makes a groin swelling a hernia?', tip: 'Ask for a cough and keep your fingers on the swelling. An expansile impulse supports a hernia.' },
    { id: 'neck', no: '7', section: 2, critical: true, label: 'Define if the neck of the hernia is above or below the inguinal ligament (inguinal versus femoral)', need: [press('pubicTubercle'), press(GROIN)], after: ['landmarks', 'coughImpulse'], nudge: 'Relate the swelling to a landmark.', tip: 'Go back to the pubic tubercle, then the neck. Above and medial: inguinal. Below and lateral: femoral.' },
    { id: 'describe', no: '8', section: 2, label: 'Describe the hernia: Site, size, shape, surface, edges, consistency, fluctuance, pulsatility, overlying skin', need: [say('describeHernia')], after: ['coughImpulse'], nudge: 'The examiner cannot feel what you feel.', tip: 'Say it aloud: site, size, shape, surface, edges, consistency, fluctuance, pulsatility, skin.' },
    { id: 'scrotum', no: '9', section: 2, label: 'Examine the scrotum: whether the hernia descends into the scrotum (inguinoscrotal) and ensuring that is separate from the testis. If there are any discrete scrotal lesions, this should be described separately', need: [look('scrotum'), press('scrotum')], after: ['askPain', 'expose'], nudge: 'How far down does the swelling extend?', tip: 'Look, then palpate. Is the testis separate from the swelling, and can you get above it?' },

    { id: 'reduce', no: '10', section: 3, critical: true, label: 'Lie the patient down on a couch. The hernia may reduce spontaneously on its own. If not, ask the patient if he is able to reduce it on his/her own. Failing which, you may attempt reduction by pushing the hernia upwards, outwards and backwards (towards the inguinal canal)', need: [{ becomes: 'supine' }, say('reduceIt'), look(GROIN, flat)], alt: [[{ becomes: 'supine' }, { tool: 'hand', target: GROIN, gesture: 'drag', dir: 'up', ...flat }, look(GROIN, flat)]], after: ['coughImpulse'], nudge: 'Use gravity, then the patient, then your hand.', tip: 'Lie the patient flat and ask them to push the swelling back. If that fails, ease it upwards, outwards and backwards. Look again to confirm it has gone.' },
    { id: 'deepRing', no: '11', section: 3, critical: true, label: 'After reduction, palpate and press over the deep inguinal ring (2cm above the midpoint of inguinal ligament). Ask the patient to stand up and cough. Examine for re-appearance of the hernia to define if this is direct or indirect', need: [press('deepRing', 600, flat), press('deepRing', 600, { ...up, act: 'cough' })], after: ['reduce'], nudge: 'Block one route and see whether the swelling returns.', tip: 'Press on the deep ring while the patient is flat, keep pressing as they stand, then ask for a cough. Controlled suggests indirect; reappearing suggests direct.' },

    { id: 'listen', no: '12', section: 4, label: 'Auscultate over the hernia for bowel sounds', need: [listen([...GROIN, 'scrotum'], { tool: ['diaphragm', 'bell'] })], after: ['expose'], nudge: 'The swelling may contain bowel.', tip: 'Stethoscope over the swelling. Bowel sounds mean it contains bowel.' },
    { ...offer('cause', '13', 5, 'offerHerniaCause', 'Offers to do respiratory, abdominal and per rectal examination to look for underlying cause'), tip: 'Chronic cough, an abdominal mass or ascites, constipation and prostate enlargement all raise abdominal pressure.' },
  ],
  findingPool: ['Swelling in the right groin', 'Swelling in the left groin', 'Palpable cough impulse', 'Neck above and medial to the pubic tubercle', 'Neck below and lateral to the pubic tubercle', 'Swelling extends into the scrotum', 'Reducible', 'Irreducible', 'Controlled by pressure over the deep ring', 'Reappears with the deep ring covered', 'Bowel sounds over the swelling', 'Scar of a previous repair', 'Red, tender overlying skin'],
  diagnosisPool: ['Right indirect inguinal hernia', 'Left direct inguinal hernia', 'Right femoral hernia', 'Recurrent right direct inguinal hernia', 'Hydrocele', 'Strangulated inguinal hernia'],
  cases: [
    c({ id: 'hernia-indirect', name: 'Mr Das', age: 27, stem: 'The manikin represents Mr Das, 27, who has a right groin swelling that appears when he lifts boxes. Please examine his groins for a hernia.', heartRate: 70, respRate: 14, diagnosis: 'Right indirect inguinal hernia', look: { lump: 'groinR' },
      signs: { 'look:groinR': 'A swelling running down from the right groin towards the scrotum. Normal skin, no scars.', 'look:groinR@supine': 'The swelling has gone.', 'hand:groinR': 'Soft, smooth, about 5 cm, not tender. It expands against your fingers on coughing.', 'hand:groinR@supine': 'The swelling has gone back. Nothing to feel now.',
        'hand:pubicTubercle': 'The pubic tubercle. The neck of the swelling is above and medial to it.', 'look:scrotum': 'The right side is fuller than the left.', 'hand:scrotum': 'The swelling extends into the right scrotum. You cannot get above it. The testis is separate.',
        'hand:deepRing@standing': 'With the deep ring covered, a cough does not bring the swelling back. Let go, and it returns.' },
      sounds: { groinR: 'bowelNormal', scrotum: 'bowelNormal' }, moves: { cough: 'The right groin swelling enlarges on coughing. The left side does not change.' },
      findings: ['Swelling in the right groin', 'Palpable cough impulse', 'Neck above and medial to the pubic tubercle', 'Swelling extends into the scrotum', 'Reducible', 'Controlled by pressure over the deep ring', 'Bowel sounds over the swelling'] }),
    c({ id: 'hernia-direct', name: 'Mr Koh', age: 71, stem: 'The manikin represents Mr Koh, 71, who has a chronic cough and a left groin swelling. Please examine his groins for a hernia.', heartRate: 76, respRate: 18, diagnosis: 'Left direct inguinal hernia', look: { lump: 'groinL' },
      signs: { 'look:groinL': 'A round bulge in the left groin. Normal skin, no scars.', 'look:groinL@supine': 'The bulge has gone.', 'hand:groinL': 'Soft, smooth, about 4 cm, not tender. It expands against your fingers on coughing.', 'hand:groinL@supine': 'The bulge has gone back. Nothing to feel now.',
        'hand:pubicTubercle': 'The pubic tubercle. The neck of the swelling is above and medial to it.', 'hand:deepRing@standing': 'With the deep ring covered, a cough still brings the bulge back.' },
      moves: { cough: 'The left groin bulge pushes straight forward on coughing. The right side does not change.', reduce: 'The bulge flattened as soon as he lay down.' },
      findings: ['Swelling in the left groin', 'Palpable cough impulse', 'Neck above and medial to the pubic tubercle', 'Reducible', 'Reappears with the deep ring covered'] }),
    c({ id: 'hernia-femoral', name: 'Mr Toh', age: 66, stem: 'The manikin represents Mr Toh, 66, who has a small lump at the top of his right thigh. Please examine his groins for a hernia.', heartRate: 72, respRate: 14, diagnosis: 'Right femoral hernia', look: { lump: 'groinR' },
      signs: { 'look:groinR': 'A small round swelling below the right groin crease. Normal skin, no scars.', 'look:groinR@supine': 'The swelling has gone.', 'hand:groinR': 'Firm, smooth, about 2 cm, not tender, not pulsatile. A small impulse on coughing.', 'hand:groinR@supine': 'The swelling has gone back. Nothing to feel now.',
        'hand:pubicTubercle': 'The pubic tubercle. The neck of the swelling is below and lateral to it.', 'hand:deepRing@standing': 'With the deep ring covered, a cough still brings the swelling back, below the ligament.' },
      moves: { cough: 'The small swelling below the right groin crease enlarges slightly on coughing. The left side does not change.', reduce: 'The swelling goes back slowly, with steady pressure.' },
      findings: ['Swelling in the right groin', 'Palpable cough impulse', 'Neck below and lateral to the pubic tubercle', 'Reducible', 'Reappears with the deep ring covered'] }),
    c({ id: 'hernia-recurrent', name: 'Mr Pang', age: 64, stem: 'The manikin represents Mr Pang, 64, who had a right groin operation eight years ago. The swelling has come back. Please examine his groins for a hernia.', heartRate: 74, respRate: 14, diagnosis: 'Recurrent right direct inguinal hernia', look: { lump: 'groinR' },
      signs: { 'look:groinR': 'A round bulge in the right groin, under a healed oblique scar.', 'look:groinR@supine': 'The bulge has gone. The scar remains.', 'hand:groinR': 'Soft, smooth, about 4 cm, not tender. It expands against your fingers on coughing.', 'hand:groinR@supine': 'The bulge has gone back. Nothing to feel now.',
        'hand:pubicTubercle': 'The pubic tubercle. The neck of the swelling is above and medial to it.', 'hand:deepRing@standing': 'With the deep ring covered, a cough still brings the bulge back.' },
      sounds: { groinR: 'bowelNormal' }, moves: { cough: 'The right groin bulge pushes straight forward on coughing. The left side does not change.' },
      findings: ['Swelling in the right groin', 'Scar of a previous repair', 'Palpable cough impulse', 'Neck above and medial to the pubic tubercle', 'Reducible', 'Reappears with the deep ring covered', 'Bowel sounds over the swelling'] }),
  ],
};
