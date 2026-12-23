import type { PatientCase, Station, Target } from '../types';
import { baseNotes, baseSigns, baseSounds, glide, listen, look, offer, press, PULSE_MS, say, tapOn } from './common';

const c = (p: Omit<PatientCase, 'signs' | 'sounds' | 'notes'> & Partial<PatientCase>): PatientCase => ({
  ...p, signs: { ...baseSigns, ...p.signs }, sounds: { ...baseSounds, ...p.sounds }, notes: { ...baseNotes, ...p.notes },
});
const front: [Target, Target][] = [['antUpperR', 'antUpperL'], ['antLowerR', 'antLowerL'], ['axillaR', 'axillaL']];
const rear: [Target, Target][] = [['postUpperR', 'postUpperL'], ['postMidR', 'postMidL'], ['postBaseR', 'postBaseL']];
const quiet = { breath: ['normal', 'deep', 'in', 'out'] as ('normal' | 'deep' | 'in' | 'out')[] };
const voice = { breath: 'ninetyNine' as const };
const sit = { pose: 'sitForward' as const };
const zones = (p: [Target, Target][]) => p.flat();

export const resp: Station = {
  id: 'resp', group: 'medical', short: 'Resp', kit: ['look', 'hand', 'percuss', 'diaphragm', 'bell', 'move', 'torch', 'tape'], startPose: 'supine', exposure: 'gown',
  swipe: { prompt: 'To complete my examination, I would like to...' },
  title: 'Respiratory', tagline: '30 steps. Compare left with right, or it does not count.', parMs: 6 * 60_000,
  sections: ['Set up', 'Hands and pulse', 'Face and neck', 'Front of the chest', 'Back of the chest', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Washes hands', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduces self and explains what he/she is going to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Ensures adequate exposure and positions patient at 45 degrees', need: [{ target: 'gown', tool: 'hand' }, { becomes: 'semi' }], after: ['intro'], nudge: 'Look at the gown and the bed.', tip: 'Shirt off, backrest at 45 degrees.' },
    { id: 'foot', no: '4', section: 0, label: 'Inspects chest wall from the foot of the bed, asking patient to take 1-2 deep breaths', need: [look('chest', { view: ['foot', 'footLow'], breath: 'deep' })], after: ['expose'], nudge: 'Step back and give him something to do.', tip: 'Ask for deep breaths, then watch from the foot of the bed: scars, deformity, breathing pattern.' },

    { id: 'hands', no: '5', section: 1, label: 'Examines hands: clubbing, cyanosis, nicotine stains', need: [look('hands')], nudge: 'Start at the edges of the patient.', tip: 'Clubbing, cyanosis, nicotine stains.' },
    { id: 'asterixis', no: '6', section: 1, label: 'Examines for asterixis', need: [look('hands', { armsOut: true })], nudge: 'Carbon dioxide can make hands do something.', tip: 'Ask for arms out with wrists cocked back, then watch the hands.' },
    { id: 'pulse', no: '7', section: 1, label: 'Measures the pulse rate over 30 seconds', need: [press(['wristR', 'wristL'], PULSE_MS)], nudge: 'Something at the wrist needs time.', tip: 'Hold until the clock reads 30 seconds.' },
    { id: 'rr', no: '8', section: 1, label: 'Measures respiratory rate over 30 seconds', need: [look('chest', { minMs: PULSE_MS })], after: ['expose'], nudge: 'Count something else.', tip: 'Watch the chest until the clock reads 30 seconds. Do it while he thinks you are on the pulse.' },

    { id: 'eyes', no: '9', section: 2, label: 'Examines eyes: pallor', need: [look('eyes')], nudge: 'Move up to the face.', tip: 'Conjunctival pallor.' },
    { id: 'mouth', no: '10', section: 2, label: 'Examines mouth: pallor, central cyanosis', need: [look('mouth')], nudge: 'You are not finished with the face.', tip: 'Central cyanosis shows under the tongue.' },
    { id: 'jvp', no: '11', section: 2, label: 'Examines neck for raised JVP', need: [look('neck', { pose: 'semi' })], nudge: 'Look between the jaw and the clavicle.', tip: 'At 45 degrees. Raised in cor pulmonale.' },
    { id: 'trachea', no: '12', section: 2, critical: true, label: 'Palpates for the position of the trachea', need: [press('trachea')], nudge: 'Is everything in the middle?', tip: 'Warn him it is uncomfortable, then feel at the sternal notch.' },

    { id: 'apex', no: '13', section: 3, label: 'Palpates for apex beat', need: [press('mitral')], after: ['expose'], nudge: 'A cardiac landmark tells you about the mediastinum.', tip: 'With the trachea, it shows mediastinal shift.' },
    { id: 'expandF', no: '14', section: 3, label: 'Assesses chest expansion anteriorly', need: [glide(['antLowerR', 'antUpperR'], ['antLowerL', 'antUpperL'])], after: ['expose'], nudge: 'Both hands on the chest.', tip: 'Hands on both sides: drag from one side of the lower chest to the other.' },
    { id: 'percussF', no: '15', section: 3, critical: true, label: 'Percusses the chest anteriorly and over the axilla, comparing both sides', need: zones(front).map((t) => tapOn(t)), pairs: front, after: ['expose'], nudge: 'Your fingers can make a sound.', tip: 'Right then left at each level: upper, lower, axilla.' },
    { id: 'listenF', no: '16', section: 3, critical: true, label: 'Auscultates the chest anteriorly and over the axilla, comparing both sides', need: zones(front).map((t) => listen(t, quiet)), pairs: front, after: ['expose'], nudge: 'Time for the stethoscope.', tip: 'Same places, side to side, with deep breaths through the mouth.' },
    { id: 'voiceF', no: '17', section: 3, label: 'Examines for vocal resonance anteriorly and over the axilla, comparing both sides', need: zones(front).map((t) => listen(t, voice)), pairs: front, after: ['expose'], nudge: 'Give him something to say.', tip: 'Ask for "ninety-nine" and listen in the same places again.' },

    { id: 'sit', no: '18', section: 4, critical: true, label: 'Asks the patient to sit forward, hugging a pillow', need: [{ becomes: 'sitForward' }], after: ['intro'], nudge: 'You have only seen half of him.', tip: 'Raise the backrest past 60 degrees. The pillow moves the scapulae out of your way.' },
    { id: 'lookB', no: '19', section: 4, label: 'Inspects posterior chest wall', need: [look('back', sit)], after: ['expose'], nudge: 'New side, same routine: start with your eyes.', tip: 'Scars hide at the back.' },
    { id: 'expandB', no: '20', section: 4, label: 'Assesses chest expansion posteriorly', need: [glide(['postMidR', 'postBaseR', 'postUpperR'], ['postMidL', 'postBaseL', 'postUpperL'], sit)], after: ['expose'], nudge: 'Both hands on the back.', tip: 'Drag from one side of the back to the other.' },
    { id: 'percussB', no: '21', section: 4, critical: true, label: 'Percusses the chest posteriorly, comparing both sides', need: zones(rear).map((t) => tapOn(t, sit)), pairs: rear, after: ['expose'], nudge: 'Repeat what you did in front.', tip: 'Upper, mid, base. Side to side at each level.' },
    { id: 'listenB', no: '22', section: 4, critical: true, label: 'Auscultates the chest posteriorly, comparing both sides', need: zones(rear).map((t) => listen(t, { ...quiet, ...sit })), pairs: rear, after: ['expose'], nudge: 'Repeat what you did in front.', tip: 'Same levels, side to side.' },
    { id: 'voiceB', no: '23', section: 4, label: 'Examines for vocal resonance posteriorly, comparing both sides', need: zones(rear).map((t) => listen(t, { ...voice, ...sit })), pairs: rear, after: ['expose'], nudge: 'Repeat what you did in front.', tip: '"Ninety-nine" again, at each level.' },

    { id: 'oedema', no: '24', section: 5, label: 'Examines for pedal oedema (gentle compression over lower shin for at least 5 seconds)', need: [press(['shinR', 'shinL'], 5000)], nudge: 'The right heart shows up low down.', tip: 'Press the lower shin for at least five full seconds.' },
    offer('nodes', '25', 5, 'offerCervicalNodes', 'Offers to examine the cervical lymph nodes'),
    offer('vitals', '26', 5, 'offerVitals', 'Offers to review vital signs: temperature, BP, HR, respiratory rate, O2 saturation'),
    offer('sputum', '27', 5, 'offerSputum', "Offers to review the patient's sputum mug"),
    offer('peak', '28', 5, 'offerPeakFlow', 'Offers to do a peak flow measurement'),
    { id: 'wash2', no: '29', section: 5, label: 'Washes hands after examination', need: [{ target: 'handrub' }], after: ['expose'], nudge: 'Finish the way you started.', tip: 'Hand rub again before you present.' },
    { id: 'comfort', no: '30', section: 5, label: 'Ensures patient comfort throughout examination', need: [{ phrase: 'comfortable' }], nudge: 'How is he doing?', tip: 'Ask him. Any point in the station counts.' },
  ],
  findingPool: ['Trachea central', 'Trachea deviated', 'Chest expansion equal', 'Reduced expansion on the right', 'Reduced expansion on the left', 'Stony dull at the right base', 'Dull at the left base', 'Hyper-resonant on both sides', 'Reduced breath sounds at the right base', 'Bronchial breathing at the left base', 'Wheeze on both sides', 'Vesicular breath sounds throughout', 'Vocal resonance reduced at the right base', 'Vocal resonance increased at the left base', 'Nicotine-stained fingers', 'Clubbing'],
  diagnosisPool: ['Right pleural effusion', 'Left lower lobe consolidation', 'COPD', 'Right pneumothorax', 'Left lung collapse', 'Normal respiratory examination'],
  cases: [
    c({ id: 'resp-eff', name: 'Mr Chua', age: 66, stem: 'Mr Chua, 66, has had two weeks of worsening breathlessness. Please examine his respiratory system.', heartRate: 90, respRate: 22, diagnosis: 'Right pleural effusion',
      signs: { 'look:chest': 'Breathing at 22 a minute. The right side moves less.', 'look:back': 'The right side moves less.', 'hand:antLowerR!link': 'Expansion is reduced on the right.', 'hand:antUpperR!link': 'Expansion is reduced on the right.', 'hand:antUpperL!link': 'Expansion is reduced on the right.', 'hand:postUpperR!link': 'Expansion is reduced on the right.', 'hand:postUpperL!link': 'Expansion is reduced on the right.', 'hand:antLowerL!link': 'Expansion is reduced on the right.', 'hand:postMidR!link': 'Expansion is reduced on the right.', 'hand:postMidL!link': 'Expansion is reduced on the right.', 'hand:postBaseR!link': 'Expansion is reduced on the right.', 'hand:postBaseL!link': 'Expansion is reduced on the right.' },
      notes: { postBaseR: 'stonyDull', antLowerR: 'dull', axillaR: 'stonyDull' },
      sounds: { postBaseR: 'breathReduced', axillaR: 'breathReduced', antLowerR: 'breathReduced', 'postBaseR#ninetyNine': 'voiceReduced', 'axillaR#ninetyNine': 'voiceReduced', 'antLowerR#ninetyNine': 'voiceReduced' },
      findings: ['Trachea central', 'Reduced expansion on the right', 'Stony dull at the right base', 'Reduced breath sounds at the right base', 'Vocal resonance reduced at the right base'] }),
    c({ id: 'resp-cons', name: 'Mr Kumar', age: 39, stem: 'Mr Kumar, 39, has had three days of fever and rusty sputum. Please examine his respiratory system.', heartRate: 102, respRate: 24, diagnosis: 'Left lower lobe consolidation',
      signs: { 'hand:wristR': 'Regular, 102.', 'hand:wristL': 'Regular, 102.', 'look:chest': 'Breathing at 24 a minute. The left side moves less.', 'look:back': 'The left side moves less.', 'hand:antLowerR!link': 'Expansion is reduced on the left.', 'hand:antUpperR!link': 'Expansion is reduced on the left.', 'hand:antUpperL!link': 'Expansion is reduced on the left.', 'hand:postUpperR!link': 'Expansion is reduced on the left.', 'hand:postUpperL!link': 'Expansion is reduced on the left.', 'hand:antLowerL!link': 'Expansion is reduced on the left.', 'hand:postMidR!link': 'Expansion is reduced on the left.', 'hand:postMidL!link': 'Expansion is reduced on the left.', 'hand:postBaseR!link': 'Expansion is reduced on the left.', 'hand:postBaseL!link': 'Expansion is reduced on the left.' },
      notes: { postBaseL: 'dull', axillaL: 'dull' },
      sounds: { postBaseL: 'breathBronchial', axillaL: 'breathCrackles', 'postBaseL#ninetyNine': 'voiceIncreased', 'axillaL#ninetyNine': 'voiceIncreased' },
      findings: ['Trachea central', 'Reduced expansion on the left', 'Dull at the left base', 'Bronchial breathing at the left base', 'Vocal resonance increased at the left base'] }),
    c({ id: 'resp-copd', name: 'Mr Hashim', age: 69, stem: 'Mr Hashim, 69, has smoked for forty years and wheezes on hills. Please examine his respiratory system.', heartRate: 88, respRate: 20, diagnosis: 'COPD', look: { barrel: true },
      signs: { 'look:hands': 'Yellow-brown stains on two fingers. No clubbing.', 'look:hands!hold': 'Yellow-brown stains on two fingers. No clubbing.', 'look:chest': 'Barrel-shaped chest. Breathes out through pursed lips, 20 a minute.', 'hand:mitral': 'Apex beat is hard to feel.' },
      notes: Object.fromEntries(['antUpperR', 'antUpperL', 'antLowerR', 'antLowerL', 'axillaR', 'axillaL', 'postUpperR', 'postUpperL', 'postMidR', 'postMidL', 'postBaseR', 'postBaseL'].map((z) => [z, 'hyper' as const])),
      sounds: Object.fromEntries(['antUpperR', 'antUpperL', 'antLowerR', 'antLowerL', 'axillaR', 'axillaL', 'postUpperR', 'postUpperL', 'postMidR', 'postMidL', 'postBaseR', 'postBaseL'].map((z) => [z, 'breathWheeze' as const])),
      findings: ['Nicotine-stained fingers', 'Trachea central', 'Chest expansion equal', 'Hyper-resonant on both sides', 'Wheeze on both sides'] }),
    c({ id: 'resp-normal', name: 'Mr Lee', age: 28, stem: 'Mr Lee, 28, had a cough last month that has now gone. Please examine his respiratory system.', heartRate: 70, respRate: 14, diagnosis: 'Normal respiratory examination',
      signs: {}, findings: ['Trachea central', 'Chest expansion equal', 'Vesicular breath sounds throughout'] }),
  ],
};
