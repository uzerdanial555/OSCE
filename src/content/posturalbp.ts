import type { PatientCase, Phrase, Station, Target } from '../types';
import { baseNotes, baseSigns, baseSounds, press, PULSE_MS, say } from './common';

/** Every card says the left arm has a cannula. That fixes the right arm, so 'same arm' (row 8) can be checked. */
const ARM: Target[] = ['upperArmR', 'bicepsR'];
const WRISTS: Target[] = ['wristR', 'wristL'];
const HEART: Target[] = ['chest', 'sternum', 'parasternal', 'aortic', 'pulmonary', 'tricuspid', 'mitral', 'antUpperR', 'antUpperL', 'antLowerR', 'antLowerL', 'axillaR'];
const up = { pose: 'standing' as const };
const cuff = (pose: 'supine' | 'standing') => ({ tool: 'cuff' as const, target: ARM, gesture: 'hold' as const, minMs: 1000, pose });

type Reading = [number, number, number];
const read = ([s, d]: Reading, how: string) => `${s}/${d} mmHg ${how}.`;
const c = (p: Omit<PatientCase, 'signs' | 'sounds' | 'notes' | 'bp'> & { bp: { supine: Reading; standing: Reading }; signs?: Record<string, string> }): PatientCase => {
  const signs: Record<string, string> = { ...baseSigns, 'cuff:upperArmL': 'There is a cannula in this arm. Use the other one.', 'cuff:bicepsL': 'There is a cannula in this arm. Use the other one.' };
  for (const t of ARM) { signs[`cuff:${t}@supine`] = read(p.bp.supine, 'lying'); signs[`cuff:${t}@standing`] = read(p.bp.standing, 'standing'); }
  for (const t of WRISTS) { signs[`hand:${t}@supine`] = `Regular at ${p.bp.supine[2]}.`; signs[`hand:${t}@standing`] = `Regular at ${p.bp.standing[2]}.`; }
  for (const t of HEART) signs[`cuff:${t}@standing`] = 'The BP set is level with his heart.';
  return { ...p, heartRate: p.bp.supine[2], signs: { ...signs, ...p.signs }, sounds: { ...baseSounds }, notes: { ...baseNotes } };
};

export const POSTURALBP_PHRASES: Phrase[] = [
  { id: 'explainPosturalBp', category: 'Talk', text: 'Explain: blood pressure lying down, then again after standing for three minutes', reply: 'Lie down, stand up. I can do that.', stations: ['medical'] },
];

export const posturalbp: Station = {
  id: 'posturalbp', group: 'medical', short: 'Postural BP', kit: ['look', 'hand', 'percuss', 'move', 'hammer', 'torch', 'tape', 'cuff'], startPose: 'semi', exposure: 'sleeves',
  title: 'Postural blood pressure', tagline: '13 steps. Three of the minutes are just waiting.', parMs: 3 * 60_000,
  sections: ['Set up', 'Lying down', 'Standing up', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Wash your hands (water and soap/alcohol rub)', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Greet patient and introduce yourself to the patient', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Greet him by name and say who you are.' },
    { id: 'explain', no: '3', section: 0, label: 'Communicate with the patient what you are going to do', need: [say('explainPosturalBp')], after: ['intro'], nudge: 'He should know why he will be up and down.', tip: 'Tell him you will take the pressure lying, then standing, and that he must speak up if he feels giddy.' },
    { id: 'comfort', no: '4', section: 3, label: "Attentive to patient's needs", need: [say('comfortable')], nudge: 'How is he doing?', tip: 'Ask him. Any point in the station counts.' },

    { id: 'supine', no: '5', section: 1, critical: true, label: 'Lie patient supine', need: [{ becomes: 'supine' }], after: ['intro'], nudge: 'Look at the bed.', tip: 'Lower the backrest until he is flat. On the ward, let him rest for five minutes before you measure.' },
    { id: 'bpLying', no: '6', section: 1, critical: true, label: 'Measure supine BP and HR', need: [cuff('supine'), press(WRISTS, PULSE_MS, { pose: 'supine' })], after: ['supine'], nudge: 'You need two numbers before he moves.', tip: 'Hold the cuff on the right upper arm to take the pressure, then time the radial pulse for 30 seconds. Here the cuff reads itself; on the ward, listen over the brachial artery.' },

    { id: 'stand', no: '7', section: 2, critical: true, label: 'Stand patient up', need: [{ becomes: 'standing' }], alt: [[say('standUp')]], after: ['bpLying'], nudge: 'The word is postural.', tip: 'Stand him up and stay within reach.' },
    { id: 'sameArm', no: '8', section: 2, critical: true, label: 'Apply BP cuff to same arm as supine measurement', need: [{ tool: 'cuff', target: ARM, gesture: ['tap', 'hold'], ...up }], after: ['stand'], nudge: 'Compare like with like.', tip: 'Same arm as before: his right.' },
    { id: 'level', no: '9', section: 2, label: 'BP set placed at appropriate level', need: [{ tool: 'cuff', target: HEART, ...up }], after: ['stand'], nudge: 'Height changes the number.', tip: 'Heart level. Put the BP set beside his chest, and support his arm at the same height.' },
    { id: 'wait', no: '10', section: 2, critical: true, label: 'Wait for 3 minutes', need: [{ target: 'clock', gesture: 'hold', minMs: 3000, ...up }], after: ['stand'], nudge: 'Do nothing, on purpose.', tip: 'Hold the wall clock until three minutes have passed. Keep an eye on him while you wait.' },
    { id: 'bpStanding', no: '11', section: 2, critical: true, label: 'Measure standing BP and HR', need: [cuff('standing'), press(WRISTS, PULSE_MS, up)], after: ['sameArm', 'level', 'wait'], nudge: 'Same two numbers, new position.', tip: 'Pressure in the right arm again, then the pulse. A fall of 20 systolic or 10 diastolic is a postural drop.' },
    { id: 'giddy', no: '12', section: 2, critical: true, label: 'Ask patient if symptomatic e.g. giddiness', need: [say('askGiddy')], after: ['stand'], nudge: 'The numbers are not the only thing that can drop.', tip: 'Ask about giddiness while he is standing. A drop still counts if he feels fine.' },

    { id: 'thank', no: '13', section: 3, label: 'Thank the patient, and leave patient comfortable', need: [say('thank')], after: ['stand'], nudge: 'Manners.', tip: 'Thank him, and see him safely back to bed or a chair.' },
  ],
  findingPool: ['Systolic falls by 20 mmHg or more', 'Diastolic falls by 10 mmHg or more', 'No significant postural drop', 'Supine systolic of 140 mmHg or more', 'Heart rate rises by 15 or more on standing', 'Heart rate rises by less than 5 on standing', 'Irregularly irregular pulse', 'Resting tachycardia'],
  diagnosisPool: ['Postural hypotension from volume depletion', 'Postural hypotension from autonomic neuropathy', 'Postural hypotension from a new blood pressure tablet', 'Normal postural blood pressure', 'Postural tachycardia syndrome'],
  cases: [
    c({ id: 'posturalbp-volume', name: 'Mr Gopal', age: 45, stem: 'Mr Gopal, 45, has had three days of diarrhoea and nearly fell getting out of bed. There is a cannula in his left arm, so use the right. Please measure his postural blood pressure.', heartRate: 88, respRate: 16, diagnosis: 'Postural hypotension from volume depletion',
      bp: { supine: [118, 74, 88], standing: [92, 60, 118] }, replies: { askGiddy: 'Whoa. Yes. The room is swimming a bit.' }, signs: { 'look:mouth': 'Dry lips, dry tongue.' },
      findings: ['Systolic falls by 20 mmHg or more', 'Diastolic falls by 10 mmHg or more', 'Heart rate rises by 15 or more on standing'] }),
    c({ id: 'posturalbp-autonomic', name: 'Mr Salleh', age: 66, stem: 'Mr Salleh, 66, has had diabetes for 25 years, with numb feet. He started no new medicines. There is a cannula in his left arm, so use the right. Please measure his postural blood pressure.', heartRate: 78, respRate: 14, diagnosis: 'Postural hypotension from autonomic neuropathy',
      bp: { supine: [148, 84, 78], standing: [112, 70, 81] }, replies: { askGiddy: 'A little light in the head, yes.' },
      findings: ['Systolic falls by 20 mmHg or more', 'Diastolic falls by 10 mmHg or more', 'Supine systolic of 140 mmHg or more', 'Heart rate rises by less than 5 on standing'] }),
    c({ id: 'posturalbp-tablet', name: 'Mr Chia', age: 72, stem: 'Mr Chia, 72, started prazosin last week and now holds the wall in the mornings. He is eating and drinking well. There is a cannula in his left arm, so use the right. Please measure his postural blood pressure.', heartRate: 70, respRate: 14, diagnosis: 'Postural hypotension from a new blood pressure tablet',
      bp: { supine: [136, 80, 70], standing: [110, 68, 88] }, replies: { askGiddy: 'Yes, same as in the mornings. Can I hold on to you?' },
      findings: ['Systolic falls by 20 mmHg or more', 'Diastolic falls by 10 mmHg or more', 'Heart rate rises by 15 or more on standing'] }),
    c({ id: 'posturalbp-normal', name: 'Mr Foo', age: 38, stem: 'Mr Foo, 38, felt faint once in a very long queue. There is a cannula in his left arm, so use the right. Please measure his postural blood pressure.', heartRate: 68, respRate: 14, diagnosis: 'Normal postural blood pressure',
      bp: { supine: [124, 78, 68], standing: [120, 82, 77] },
      findings: ['No significant postural drop'] }),
  ],
};
