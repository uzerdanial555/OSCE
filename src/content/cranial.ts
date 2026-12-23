import type { Act, Match, PatientCase, Phrase, Station, Target, Tool } from '../types';
import { baseNotes, baseSigns, baseSounds, look, offer, press, say } from './common';

/** ---- small helpers shared by the neuro and joint stations ---- */

/** One text on several sign keys. */
export const same = (keys: string[], text: string): Record<string, string> => Object.fromEntries(keys.map((k) => [k, text]));
/** One text on the right and left of a target, e.g. lr('hand:elbow', '...'). A suffix such as '!drag' goes last. */
export const lr = (stem: string, text: string, suffix = ''): Record<string, string> => same([`${stem}R${suffix}`, `${stem}L${suffix}`], text);
/** The hands are looked at with a hold, which has its own key in baseSigns. */
export const handsLook = (text: string): Record<string, string> => same(['look:hands', 'look:hands!hold'], text);
/** Press a joint and move it back and forth while he does `act`. */
export const wiggle = (target: Target | Target[], act?: Act, more: Match = {}): Match => ({ tool: 'hand', target, gesture: 'wiggle', ...(act ? { act } : {}), ...more });
export const touch = (tool: Tool, target: Target, more: Match = {}): Match => ({ tool, target, gesture: ['tap', 'hold'], ...more });

export type CaseInput = Omit<PatientCase, 'signs' | 'sounds' | 'notes'> & Partial<PatientCase>;
/** Builds a case on top of what a healthy patient shows in this station. */
export const caseFrom = (signs: Record<string, string>, moves: Partial<Record<Act, string>>) => (p: CaseInput): PatientCase => ({
  ...p, signs: { ...baseSigns, ...signs, ...p.signs }, sounds: { ...baseSounds, ...p.sounds }, notes: { ...baseNotes, ...p.notes }, moves: { ...moves, ...p.moves },
});

export const fields: Target[] = ['fieldUR', 'fieldUL', 'fieldLR', 'fieldLL'];
/** Your finger moves while he touches it: finger-nose test with a moving target. */
export const moveTarget: Match = { tool: 'hand', target: fields, gesture: ['drag', 'link', 'wiggle'], act: 'fingerNose' };

export const CRANIAL_PHRASES: Phrase[] = [
  { id: 'otherEye', category: 'Instruct', text: 'Now cover the other eye and do the same', reply: 'Switching eyes.', act: 'fixate', stations: ['neuro'] },
  { id: 'offerSmell', category: 'Offer', text: 'Assess the 1st nerve: sense of smell', reply: 'Examiner: "He can smell the canteen. Carry on."' },
  { id: 'offerJawJerk', category: 'Offer', text: 'Test the jaw jerk', reply: 'Examiner: "Noted. Carry on."' },
];

const tracking = [...fields, 'face', 'eyes'].flatMap((t) => [`hand:${t}!drag`, `hand:${t}!link`]);
const signs: Record<string, string> = {
  'look:face': 'The face is symmetrical. No ptosis, frontal balding or vesicles.',
  'look:eyes': 'Both eyes are open and straight. The pupils are equal.',
  ...lr('look:ear', 'No vesicles in or around the ear.'),
  ...lr('torch:eye', 'Both pupils constrict, whichever eye you light.'),
  ...lr('torch:eye', 'Both pupils stay small as the light swings across. No relative afferent pupillary defect.', '!link'),
  ...same(fields.map((f) => `hand:${f}`), 'He sees your finger as soon as you do.'),
  ...same(tracking, 'Both eyes follow all the way. No nystagmus.'),
  ...lr('hand:jaw', 'The masseter is firm and bulky.'), ...lr('hand:cheek', 'He turns his head firmly against your hand.'),
  ...lr('cotton:forehead', 'He feels it, the same on both sides.'), ...lr('cotton:cheek', 'He feels it, the same on both sides.'), ...lr('cotton:jaw', 'He feels it, the same on both sides.'),
  ...lr('fork:ear', 'He hears it, the same on both sides.'),
  ...lr('hand:shoulder', 'He shrugs firmly against you.'),
  ...handsLook('No tremor at rest.'),
};
const moves: Partial<Record<Act, string>> = {
  farNear: 'Both pupils constrict and the eyes turn in as he looks at your finger.',
  followFinger: 'Both eyes follow all the way. No nystagmus.',
  faceMoves: 'Eyes shut tight, cheeks hold air, and the smile is even.',
  bite: 'The jaw clenches evenly and opens in the midline.',
  ah: 'The palate lifts evenly. The uvula is central.',
  tongue: 'The tongue comes out in the midline. No wasting or fasciculations.',
  shrug: 'Both shoulders rise and the head turns fully each way.',
  speech: 'Clear, with a normal rhythm.',
  fingerNose: 'Smooth and accurate on both sides.',
  flipHands: 'Fast and regular on both sides.',
};
const c = caseFrom(signs, moves);

export const cranial: Station = {
  id: 'cranial', group: 'neuro', short: 'Cranial nerves', title: 'Cranial nerves & cerebellar', tagline: '27 steps. Twelve nerves, one very patient face.', parMs: 7 * 60_000,
  kit: ['look', 'hand', 'diaphragm', 'hammer', 'torch', 'cotton', 'pin', 'fork'],
  startPose: 'sitEdge', exposure: 'none', swipe: { prompt: 'To complete my examination, I would like to…' },
  sections: ['Set up', 'Eyes', 'Face and ears', 'Mouth and neck', 'Cerebellar', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Washes hands', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduces himself/herself and explains what he/she is going to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'sit', no: '3', section: 0, label: 'Sits facing the patient (eyes should be at the same height)', need: [look('eyes', { view: 'front' })], nudge: 'Where should you be sitting?', tip: 'Go face to face and look him in the eyes, level with yours.' },
    { id: 'inspect', no: '4', section: 0, label: 'Inspects face: asymmetry, ptosis, frontal balding, vesicles (VZV)', need: [look('face'), look('earR'), look('earL')], after: ['intro'], nudge: 'Look before you test anything. Vesicles like to hide.', tip: 'Look at the whole face, then at each ear for the vesicles of Ramsay Hunt syndrome.' },

    { id: 'acuity', no: '5', section: 1, label: 'Tests visual acuity (finger counting adequate, Snellen chart optional)', need: [say('countFingers')], after: ['intro'], nudge: 'Can he see you at all?', tip: 'Ask him to count your fingers, one eye at a time.' },
    { id: 'light', no: '6', section: 1, critical: true, label: 'Assesses pupils for direct and consensual light reflex', need: [touch('torch', 'eyeR', { gesture: 'hold', minMs: 500 }), touch('torch', 'eyeL', { gesture: 'hold', minMs: 500 })], after: ['intro'], nudge: 'You brought a torch.', tip: 'Hold the torch on each eye. Watch that pupil, then the other one.' },
    { id: 'rapd', no: '7', section: 1, label: 'Assesses pupils for relative afferent pupillary defect (swinging torch test)', need: [{ tool: 'torch', target: 'eyeR', gesture: 'link', to: 'eyeL' }], after: ['intro'], nudge: 'You are not finished with the torch.', tip: 'Swing the light from one eye to the other. A pupil that dilates when lit has the defect.' },
    { id: 'accommodation', no: '8', section: 1, label: 'Assesses eyes for accommodation reflex', need: [say('farNear'), look('eyes', { act: 'farNear' })], after: ['intro'], nudge: 'Pupils react to more than light.', tip: 'Far wall, then your finger. Watch the eyes converge and the pupils constrict.' },
    { id: 'fields', no: '9', section: 1, label: 'Assesses visual fields by confrontation (both eyes)', need: [say('fixate'), ...fields.map((t): Match => ({ tool: 'hand', target: t, gesture: ['tap', 'hold', 'wiggle'], act: 'fixate' })), say('otherEye')], after: ['intro'], nudge: 'How wide is his world?', tip: 'He covers one eye and looks at your nose. Wiggle a finger in all four corners, then swap eyes. At a real bedside, do all four corners for each eye.' },
    { id: 'eom', no: '10', section: 1, critical: true, label: 'Tests 3rd, 4th and 6th n. (eyes to follow H-movement, asks for diplopia)', need: [say('followFinger'), { tool: 'hand', target: [...fields, 'face', 'eyes'], gesture: ['drag', 'link', 'wiggle'], through: fields }, say('askDiplopia')], after: ['intro'], nudge: 'Three nerves share one letter of the alphabet.', tip: 'Ask him to follow your finger, draw a big H through all four corners in one drag, and ask about double vision.' },

    { id: 'vMotor', no: '11', section: 2, label: 'Tests 5th n. (motor) (feels masseter bulk and resists mouth closing)', need: [say('biteDown'), press('jawR', 400, { act: 'bite' }), press('jawL', 400, { act: 'bite' })], after: ['intro'], nudge: 'What does he chew with?', tip: 'Feel both masseters while he clenches, then test the jaw against your hand.' },
    { id: 'vSensory', no: '12', section: 2, label: 'Tests 5th n. (sensory) (tests over the three divisions of the trigeminal nerve using cotton wool)', need: (['foreheadR', 'foreheadL', 'cheekR', 'cheekL', 'jawR', 'jawL'] as const).map((t) => touch('cotton', t)), pairs: [['foreheadR', 'foreheadL'], ['cheekR', 'cheekL'], ['jawR', 'jawL']], after: ['intro'], nudge: 'Three divisions, two sides, something soft.', tip: 'Cotton wool on the forehead, cheek and jaw. Right then left at each level, with his eyes closed.' },
    { id: 'vii', no: '13', section: 2, critical: true, label: 'Tests 7th n. (asks patient to shut eyes tightly/puff out cheeks/smile showing their teeth)', need: [say('facialMoves'), look('face', { act: 'faceMoves' })], after: ['intro'], nudge: 'Ask him to make some faces.', tip: 'Eyes shut tight, cheeks puffed, teeth showing. Watch both sides. If one side is weak, check whether the forehead is spared.' },
    { id: 'viii', no: '14', section: 2, label: 'Tests 8th n. (uses 512Hz tuning fork to assess hearing bilaterally)', need: [touch('fork', 'earR', { gesture: 'hold', minMs: 500 }), touch('fork', 'earL', { gesture: 'hold', minMs: 500 })], pairs: [['earR', 'earL']], after: ['intro'], nudge: 'He has two ears. Give them something to do.', tip: 'Hold the 512 Hz fork by one ear, then the other, and ask if they sound the same.' },

    { id: 'ixx', no: '15', section: 3, label: 'Tests 9th & 10th n. (opens mouth and asks patient say "ah")', need: [say('sayAh'), look('mouth', { act: 'ah' })], after: ['intro'], nudge: 'Open wide.', tip: 'Watch the uvula as he says "ah". It pulls away from the weak side.' },
    { id: 'xii', no: '16', section: 3, label: 'Tests 12th n. (stick out tongue)', need: [say('stickTongue'), look('mouth', { act: 'tongue' })], after: ['intro'], nudge: 'He may be rude to you, once.', tip: 'The tongue points towards the weak side.' },
    { id: 'xi', no: '17', section: 3, label: 'Tests 11th n. (resists when patient shrugs shoulders/turns head to both sides)', need: [say('shrugTurn'), press('shoulderR', 400, { act: 'shrug' }), press('shoulderL', 400, { act: 'shrug' }), press(['cheekR', 'jawR'], 400, { act: 'shrug' }), press(['cheekL', 'jawL'], 400, { act: 'shrug' })], after: ['intro'], nudge: 'One nerve works below the jaw.', tip: 'Press down on each shoulder as he shrugs, then hold each side of the face as he turns into your hand.' },

    { id: 'speech', no: '18', section: 4, label: 'Tests speech for scanning dysarthria (e.g. "British Constitution", "Baby Hippopotamus")', need: [say('babyHippo')], after: ['intro'], nudge: 'Listen to how he talks.', tip: '"British Constitution" and "baby hippopotamus". Listen for words broken into separate syllables.' },
    { id: 'fingerNose', no: '19', section: 4, critical: true, label: 'Tests upper limbs for dysmetria (finger-nose test): elbows up horizontal, ensures full pronation and supination, moves target', need: [say('fingerNose'), look(['hands', 'fingersR', 'fingersL'], { act: 'fingerNose' }), moveTarget], after: ['intro'], nudge: 'Give him a target, and do not make it easy.', tip: 'Elbow up and level, palm turning fully each time. Watch his hands, and drag your finger to a new place as he goes. Test both arms.' },
    { id: 'ddk', no: '20', section: 4, label: 'Tests upper limbs for dysdiadochokinesia', need: [say('flipHands'), look(['hands', 'fingersR', 'fingersL'], { act: 'flipHands' })], after: ['intro'], nudge: 'Something fast, something alternating.', tip: 'He flips one hand on the other as fast as he can. Watch rate and rhythm, then swap hands.' },

    offer('rest', '21', 5, 'offerNeuro', 'Offers to examine the rest of the neurological system (rest of cerebellar/UL/LL)'),
    offer('smell', '22', 5, 'offerSmell', 'Offers to assess 1st n. (sense of smell)'),
    offer('corneal', '23', 5, 'offerCorneal', 'Offers to test corneal reflex'),
    offer('jawJerk', '24', 5, 'offerJawJerk', 'Offers to test jaw jerk'),
    offer('fundus', '25', 5, 'offerFundoscopy', 'Offers to do a fundoscopy'),
    { id: 'wash2', no: '26', section: 5, label: 'Washes hands', need: [{ target: 'handrub' }], after: ['inspect'], nudge: 'Finish the way you started.', tip: 'Hand rub again before you present.' },
    { id: 'comfort', no: '27', section: 5, label: 'Ensures patient comfort throughout the examination', need: [say('comfortable')], nudge: 'How is he doing?', tip: 'Ask him. Any point in the station counts.' },
  ],
  findingPool: ['Right facial weakness involving the forehead', 'Right facial weakness sparing the forehead', 'Normal facial power on both sides', 'Vesicles in the right ear', 'Right ptosis', 'Right eye rests down and out', 'Dilated right pupil that does not react to light', 'Pupils equal and reactive to light', 'Relative afferent pupillary defect in the right eye', 'Nystagmus', 'Full eye movements without nystagmus', 'Reduced sensation over the right side of the face', 'Tongue deviates to the right', 'Scanning dysarthria', 'Past-pointing with intention tremor', 'Dysdiadochokinesia', 'Normal coordination in both arms'],
  diagnosisPool: ['Right lower motor neurone facial palsy', 'Left hemisphere stroke', 'Right third nerve palsy', 'Right hypoglossal nerve palsy', 'Cerebellar syndrome', 'Normal cranial nerve and cerebellar examination'],
  cases: [
    c({ id: 'cranial-vii', name: 'Mr Lau', age: 38, stem: 'Mr Lau, 38, woke up yesterday and his coffee ran out of the side of his mouth. Please examine his cranial nerves and cerebellar function.', heartRate: 74, respRate: 14, diagnosis: 'Right lower motor neurone facial palsy',
      look: { facialR: true },
      signs: { 'look:face': 'The right side has dropped: a smooth forehead, a flat cheek fold and a low corner of the mouth. No ptosis or vesicles.' },
      moves: { faceMoves: 'On the right, the forehead stays smooth, the eye does not close, the cheek leaks air and the smile does not lift. The left side is normal.', speech: 'The Bs and Ps are a little slack. The rhythm is normal.' },
      findings: ['Right facial weakness involving the forehead', 'Pupils equal and reactive to light', 'Full eye movements without nystagmus', 'Normal coordination in both arms'] }),
    c({ id: 'cranial-cerebellar', name: 'Mr Pereira', age: 54, stem: 'Mr Pereira, 54, keeps knocking over his drinks and his friends say his speech has changed. Please examine his cranial nerves and cerebellar function.', heartRate: 78, respRate: 15, diagnosis: 'Cerebellar syndrome',
      signs: { 'look:eyes': 'Straight, with equal pupils. When he glances to either side, the eyes jerk: nystagmus.', ...same(tracking, 'Both eyes go all the way, but they jerk at each side: nystagmus, beating towards the side he looks.') },
      moves: { followFinger: 'Both eyes go all the way, but they jerk at each side: nystagmus, beating towards the side he looks.', speech: 'Slurred, and broken into separate syllables: "Bri-tish Con-sti-tu-tion". Scanning dysarthria.', fingerNose: 'Both hands shake more as they get close, and overshoot your finger.', flipHands: 'Slow, clumsy and irregular on both sides.' },
      findings: ['Normal facial power on both sides', 'Pupils equal and reactive to light', 'Nystagmus', 'Scanning dysarthria', 'Past-pointing with intention tremor', 'Dysdiadochokinesia'] }),
    c({ id: 'cranial-iii', name: 'Mr Haridas', age: 56, stem: 'Mr Haridas, 56, has a sudden severe headache and his right eyelid will not open. Please examine his cranial nerves and cerebellar function.', heartRate: 88, respRate: 16, diagnosis: 'Right third nerve palsy',
      look: { ptosisR: true }, replies: { askDiplopia: 'Not with the lid shut. When you lift it, I see two of you.' },
      signs: {
        'look:face': 'The right eyelid covers the eye completely. The rest of the face is symmetrical. No vesicles.',
        'look:eyes': 'When you lift the right lid, the eye rests down and out with a large pupil. The left eye is normal.',
        ...lr('torch:eye', 'The left pupil constricts whichever eye you light. The right pupil stays large.'),
        ...lr('torch:eye', 'The left pupil stays small as the light swings across. The right stays large and fixed. No relative afferent pupillary defect.', '!link'),
        ...same(tracking, 'With the lid lifted, the right eye moves out but not up, in or fully down. The left eye moves fully. No nystagmus.'),
      },
      moves: { farNear: 'The left eye turns in and its pupil constricts. The right does neither.', followFinger: 'With the lid lifted, the right eye moves out but not up, in or fully down. The left eye moves fully. No nystagmus.' },
      findings: ['Normal facial power on both sides', 'Right ptosis', 'Right eye rests down and out', 'Dilated right pupil that does not react to light', 'Normal coordination in both arms'] }),
    c({ id: 'cranial-normal', name: 'Mr Seah', age: 41, stem: 'Mr Seah, 41, had a tension headache last week that has gone. Please examine his cranial nerves and cerebellar function.', heartRate: 70, respRate: 14, diagnosis: 'Normal cranial nerve and cerebellar examination',
      findings: ['Normal facial power on both sides', 'Pupils equal and reactive to light', 'Full eye movements without nystagmus', 'Normal coordination in both arms'] }),
  ],
};
