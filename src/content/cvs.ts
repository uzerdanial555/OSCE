import type { PatientCase, Station } from '../types';
import { baseNotes, baseSigns, baseSounds, glide, listen, look, offer, press, PULSE_MS, say } from './common';

const c = (p: Omit<PatientCase, 'signs' | 'sounds' | 'notes'> & Partial<PatientCase>): PatientCase => ({
  ...p, signs: { ...baseSigns, ...p.signs }, sounds: { ...baseSounds, ...p.sounds }, notes: { ...baseNotes, ...p.notes },
});

export const cvs: Station = {
  id: 'cvs', group: 'medical', short: 'Cardio', kit: ['look', 'hand', 'percuss', 'diaphragm', 'bell', 'move', 'hammer', 'torch'], startPose: 'supine', exposure: 'gown',
  swipe: { prompt: 'To complete my examination, I would like to...' },
  title: 'Cardiovascular', tagline: '31 steps. One heart to listen to, three to lose.', parMs: 6 * 60_000,
  sections: ['Set up', 'Hands and pulse', 'Face and neck', 'Feel the chest', 'Listen', 'Sit him up', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Washes hands', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduces self and explains what he/she is going to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Ensures adequate exposure and positions patient at 45 degrees', need: [{ target: 'gown', tool: 'hand' }, { becomes: 'semi' }], after: ['intro'], nudge: 'Look at the gown and the bed.', tip: 'Shirt off, backrest at 45 degrees. The JVP is read at this angle.' },
    { id: 'foot', no: '4', section: 0, label: 'Inspects chest wall from the foot of the bed: scars, deformities, abnormal pulsations', need: [look('chest', { view: ['foot', 'footLow'] })], after: ['expose'], nudge: 'Step back for a moment.', tip: 'Go to the foot of the bed and look before you feel.' },

    { id: 'hands', no: '5', section: 1, label: 'Examines hands: stigmata of endocarditis, clubbing, pallor, cyanosis', need: [look('hands')], nudge: 'Start at the edges of the patient.', tip: 'Look for splinter haemorrhages, Osler nodes, Janeway lesions, clubbing, pallor and cyanosis.' },
    { id: 'pulse', no: '6', section: 1, label: 'Palpates radial pulse for 30 seconds', need: [press(['wristR', 'wristL'], PULSE_MS)], nudge: 'Something at the wrist needs time.', tip: 'Hold the wrist until the clock reads 30 seconds. Note rate and rhythm.' },
    { id: 'collapsing', no: '7', section: 1, label: 'Examines for collapsing pulse', need: [{ tool: 'hand', target: ['wristR', 'wristL'], gesture: 'drag', dir: 'up' }], nudge: 'The arm does not have to stay down.', tip: 'Hold the wrist and lift the arm: drag upwards.' },
    { id: 'rrDelay', no: '8', section: 1, label: 'Examines for radio-radial delay', need: [glide('wristR', 'wristL')], nudge: 'He has two arms.', tip: 'Feel both radials together: drag from one wrist to the other.' },
    offer('rfDelay', '9', 1, 'offerRadioFemoral', 'Offers to examine for radio-femoral delay'),

    { id: 'eyes', no: '10', section: 2, label: 'Inspects eyes: pallor, scleral icterus, corneal arcus, xanthelasma', need: [look('eyes')], nudge: 'Move up to the face.', tip: 'Pallor, icterus, corneal arcus, xanthelasma.' },
    { id: 'mouth', no: '11', section: 2, label: 'Inspects mouth and tongue: pallor, cyanosis, dental caries, high-arched palate', need: [look('mouth')], nudge: 'You are not finished with the face.', tip: 'Dental caries matter: they are a source for endocarditis.' },
    { id: 'jvp', no: '12', section: 2, label: 'Examines neck for JVP', need: [look('neck', { pose: 'semi' })], nudge: 'Look between the jaw and the clavicle.', tip: 'Look, do not feel, with him at 45 degrees.' },

    { id: 'apex', no: '13', section: 3, label: 'Palpates for apex beat', need: [press('mitral')], after: ['expose'], nudge: 'Hands on the chest, before the stethoscope.', tip: '5th intercostal space, mid-clavicular line, on his left.' },
    { id: 'heave', no: '14', section: 3, label: 'Palpates for thrills, palpable P2, parasternal heave', need: [press(['parasternal', 'tricuspid']), press('pulmonary'), press('aortic')], after: ['expose'], nudge: 'The apex is not the only thing to feel.', tip: 'Heel of the hand at the left sternal edge for heave, then the pulmonary and aortic areas for P2 and thrills.' },
    { id: 'carotidFeel', no: '15', section: 3, critical: true, label: 'Palpates carotid pulses (one side at a time)', need: [press('carotidR'), press('carotidL')], nudge: 'A pulse closer to the heart.', tip: 'One side, let go, then the other. Never both at once.' },

    { id: 'mitral', no: '16', section: 4, critical: true, label: 'Auscultates at mitral area with the diaphragm', need: [listen('mitral')], after: ['expose'], nudge: 'Time for the stethoscope.', tip: 'Diaphragm at the apex.' },
    { id: 'mitralBell', no: '17', section: 4, critical: true, label: 'Turns patient to left lateral position. Listens with the bell at the apex for mitral stenosis murmur', need: [{ tool: 'bell', target: 'mitral', gesture: 'hold', minMs: 1200, pose: 'leftLateral' }], after: ['expose'], nudge: 'One murmur hides unless you move him.', tip: 'Roll him to his left, switch to the bell, listen at the apex. The sheet lets you do this after step 21 too.' },
    { id: 'tricuspid', no: '18', section: 4, label: 'Auscultates at tricuspid area', need: [listen('tricuspid', { pose: ['semi', 'supine'] })], after: ['expose'], nudge: 'There are more valves than that.', tip: 'Lower left sternal edge.' },
    { id: 'pulmonary', no: '19', section: 4, label: 'Auscultates at pulmonary area', need: [listen('pulmonary', { pose: ['semi', 'supine'] })], after: ['expose'], nudge: 'There are more valves than that.', tip: 'Left 2nd intercostal space, at the sternal edge.' },
    { id: 'aortic', no: '20', section: 4, critical: true, label: 'Auscultates at aortic area', need: [listen('aortic', { pose: ['semi', 'supine'] })], after: ['expose'], nudge: 'There are more valves than that.', tip: 'Right 2nd intercostal space, at the sternal edge.' },
    { id: 'carotidListen', no: '21', section: 4, label: 'Auscultates over the carotid arteries', need: [{ ...listen('carotidR'), tool: ['diaphragm', 'bell'] }, { ...listen('carotidL'), tool: ['diaphragm', 'bell'] }], nudge: 'Some sounds travel.', tip: 'Both sides, for a bruit or a radiating murmur.' },

    { id: 'leanForward', no: '22', section: 5, critical: true, label: 'Sits patient up, leaning forward. Listens over the pulmonary area in full inspiration, and the LLSE or aortic area in full expiration', need: [listen('pulmonary', { pose: 'sitForward', breath: 'in' }), listen(['tricuspid', 'aortic'], { pose: 'sitForward', breath: 'out' })], after: ['expose'], nudge: 'Two murmurs need a new position and his breathing.', tip: 'Sit him forward. Breath in and hold: pulmonary area. Breath out and hold: lower left sternal edge or aortic area.' },
    { id: 'lungBases', no: '23', section: 5, label: 'Auscultates the lung bases posteriorly', need: [listen('postBaseR', { pose: 'sitForward' }), listen('postBaseL', { pose: 'sitForward' })], after: ['expose'], nudge: 'While he is sitting up…', tip: 'Both bases, listening for the crackles of pulmonary oedema.' },
    { id: 'oedema', no: '24', section: 5, label: 'Examines for pedal oedema (gentle compression over lower shin for at least 5 seconds)', need: [press(['shinR', 'shinL'], 5000)], nudge: 'Heart failure sinks.', tip: 'Press the lower shin for at least five full seconds.' },

    offer('vitals', '25', 6, 'offerVitals', 'Offers to review vital signs: temperature, BP, HR, respiratory rate, O2 saturation'),
    offer('pulses', '26', 6, 'offerPulses', 'Offers to palpate the remaining peripheral pulses'),
    offer('liver', '27', 6, 'offerHepatomegaly', 'Offers to examine for hepatomegaly'),
    offer('urine', '28', 6, 'offerUrine', 'Offers to perform urine dipstick test'),
    offer('fundus', '29', 6, 'offerFundoscopy', 'Offers to do a fundoscopy'),
    { id: 'wash2', no: '30', section: 6, label: 'Washes hands after examination', need: [{ target: 'handrub' }], after: ['expose'], nudge: 'Finish the way you started.', tip: 'Hand rub again before you present.' },
    { id: 'comfort', no: '31', section: 6, label: 'Ensures patient comfort throughout examination', need: [{ phrase: 'comfortable' }], nudge: 'How is he doing?', tip: 'Ask him. Any point in the station counts.' },
  ],
  findingPool: ['Regular pulse, normal volume', 'Irregularly irregular pulse', 'Slow-rising pulse', 'Collapsing pulse', 'Apex beat not displaced', 'Displaced apex beat', 'Tapping apex beat', 'Parasternal heave', 'Ejection systolic murmur, loudest at the aortic area', 'Early diastolic murmur at the LLSE in expiration', 'Mid-diastolic rumble at the apex, bell, left lateral', 'Murmur radiates to the carotids', 'Normal heart sounds, no murmurs', 'No pedal oedema', 'Bibasal crackles'],
  diagnosisPool: ['Aortic stenosis', 'Aortic regurgitation', 'Mitral stenosis', 'Mitral regurgitation', 'Pulmonary stenosis', 'Normal cardiovascular examination'],
  cases: [
    c({ id: 'cvs-as', name: 'Mr Goh', age: 71, stem: 'Mr Goh, 71, gets breathless and light-headed on the stairs. Please examine his cardiovascular system.', heartRate: 72, respRate: 16, diagnosis: 'Aortic stenosis',
      signs: { 'hand:wristR': 'Regular at 72. The pulse rises slowly and is low in volume.', 'hand:wristL': 'Regular at 72. The pulse rises slowly and is low in volume.', 'hand:mitral': 'Heaving apex beat in the 5th space, not displaced.', 'hand:aortic': 'A systolic thrill under your fingers.', 'hand:carotidR': 'Slow-rising.', 'hand:carotidL': 'Slow-rising.' },
      sounds: { aortic: 'heartAS', pulmonary: 'heartAS', 'aortic@sitForward#out': 'heartAS', carotidR: 'carotidBruit', carotidL: 'carotidBruit' },
      findings: ['Slow-rising pulse', 'Apex beat not displaced', 'Ejection systolic murmur, loudest at the aortic area', 'Murmur radiates to the carotids', 'No pedal oedema'] }),
    c({ id: 'cvs-ar', name: 'Mr Selvam', age: 58, stem: 'Mr Selvam, 58, notices his heart pounding when he lies down. Please examine his cardiovascular system.', heartRate: 84, respRate: 16, diagnosis: 'Aortic regurgitation',
      signs: { 'hand:wristR': 'Regular at 84, large volume.', 'hand:wristL': 'Regular at 84, large volume.', 'hand:wristR!drag': 'It taps hard against your fingers and falls away: a collapsing pulse.', 'hand:wristL!drag': 'It taps hard against your fingers and falls away: a collapsing pulse.', 'hand:mitral': 'Apex beat in the 6th space, towards the anterior axillary line.', 'look:neck': 'JVP is not raised. The carotids are bounding.' },
      sounds: { 'tricuspid@sitForward#out': 'heartAR', 'aortic@sitForward#out': 'heartAR', 'tricuspid@sitForward': 'heartAR' },
      findings: ['Collapsing pulse', 'Displaced apex beat', 'Early diastolic murmur at the LLSE in expiration', 'No pedal oedema'] }),
    c({ id: 'cvs-ms', name: 'Mr Yusof', age: 63, stem: 'Mr Yusof, 63, had rheumatic fever as a boy and now tires easily. Please examine his cardiovascular system.', heartRate: 88, irregular: true, respRate: 18, diagnosis: 'Mitral stenosis',
      signs: { 'hand:wristR': 'Irregularly irregular, about 88.', 'hand:wristL': 'Irregularly irregular, about 88.', 'hand:mitral': 'Tapping apex beat, not displaced.', 'hand:parasternal': 'A parasternal heave lifts your hand.', 'hand:pulmonary': 'P2 is palpable.', 'look:face': 'Flushed over both cheeks.' },
      sounds: { 'mitral@leftLateral': 'heartMS' },
      findings: ['Irregularly irregular pulse', 'Tapping apex beat', 'Apex beat not displaced', 'Parasternal heave', 'Mid-diastolic rumble at the apex, bell, left lateral', 'No pedal oedema'] }),
    c({ id: 'cvs-normal', name: 'Mr Ong', age: 45, stem: 'Mr Ong, 45, is here for a pre-employment check. Please examine his cardiovascular system.', heartRate: 68, respRate: 14, diagnosis: 'Normal cardiovascular examination',
      signs: {}, findings: ['Regular pulse, normal volume', 'Apex beat not displaced', 'Normal heart sounds, no murmurs', 'No pedal oedema'] }),
  ],
};
