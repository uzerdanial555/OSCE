import type { Act, Match, Phrase, Station, Step, Target } from '../types';
import { look, offer, press, say } from './common';
import { caseFrom, fields, handsLook, lr, moveTarget, same, touch, wiggle } from './cranial';

export const ULNEURO_PHRASES: Phrase[] = [
  { id: 'spreadFingers', category: 'Instruct', text: 'Spread your fingers and do not let me squash them together', reply: 'Jazz hands. Strong ones.', act: 'resist', stations: ['neuro'] },
];

type Side = [Target, Target];
/** The same action on his right and left, back to back. */
export const bothSides = (pair: Side, make: (t: Target) => Match): Pick<Step, 'need' | 'pairs'> => ({ need: pair.map(make), pairs: [pair] });
export const tone = (pair: Side) => bothSides(pair, (t) => wiggle(t, 'relax'));
export const power = (pair: Side) => bothSides(pair, (t) => wiggle(t, 'resist'));
export const reflex = (pair: Side) => bothSides(pair, (t) => touch('hammer', t));
/** Pin first, then the other two ways on the sheet: temperature (cold fork) or light touch. */
export const spinothalamic = (pairs: Side[]): Pick<Step, 'need' | 'alt' | 'pairs'> => ({
  need: pairs.flat().map((t) => touch('pin', t)),
  alt: (['fork', 'cotton'] as const).map((tool) => pairs.flat().map((t) => touch(tool, t))),
  pairs,
});
/** Vibration, or joint position sense with his eyes closed. */
export const dorsalColumn = (pair: Side): Pick<Step, 'need' | 'alt' | 'pairs'> => ({
  need: pair.map((t) => touch('fork', t, { gesture: 'hold', minMs: 500 })),
  alt: [pair.map((t) => wiggle(t, 'eyesShut'))],
  pairs: [pair],
});
/** All three spinothalamic tools give the same answer over these dermatomes. */
export const skin = (where: Target[], text: string) => same(where.flatMap((t) => [`pin:${t}`, `fork:${t}`, `cotton:${t}`]), text);

const armRegions: Target[] = ['hands', 'chest', 'shoulderR', 'shoulderL', 'upperArmR', 'upperArmL', 'foreArmR', 'foreArmL'];
const roots = ['c5', 'c6', 'c7', 'c8', 't1'];
const right = roots.map((r) => `${r}R` as Target);
const left = roots.map((r) => `${r}L` as Target);
const seen = (text: string) => ({ ...same(armRegions.map((t) => `look:${t}`), text), ...handsLook(text) });

const signs: Record<string, string> = {
  ...seen('Symmetrical arms. No wasting, fasciculations, odd posture, scars or extra movements.'),
  ...lr('hand:wrist', 'The wrist moves loosely. Normal tone.'), ...lr('hand:foreArm', 'The forearm turns easily. Normal tone.'), ...lr('hand:elbow', 'The elbow bends easily. Normal tone.'),
  ...skin([...right, ...left], 'He feels it clearly, the same on both sides.'),
  ...lr('fork:thumb', 'He feels it buzz, and knows when it stops.'), ...lr('hand:thumb', 'He knows which way you moved it, every time.'),
  ...lr('hand:fingers', 'He holds his fingers apart. You cannot squeeze them together.', '!hold'),
  ...same(fields.map((f) => `hand:${f}`), 'He tracks your finger to its new place.'),
};
const moves: Partial<Record<Act, string>> = {
  armsForward: 'Both arms stay level, palms up. No drift.',
  fingerNose: 'Smooth and accurate on both sides.',
  flipHands: 'Fast and regular on both sides.',
};
const c = caseFrom(signs, moves);

export const ulneuro: Station = {
  id: 'ulneuro', group: 'neuro', short: 'Upper limb neuro', title: 'Upper limb neuro', tagline: '24 steps. Always both arms, always side to side.', parMs: 7 * 60_000,
  kit: ['look', 'hand', 'move', 'hammer', 'torch', 'cotton', 'pin', 'fork'],
  startPose: 'supine', exposure: 'gown', swipe: { prompt: 'To complete my examination, I would like to…' },
  sections: ['Set up', 'Look and drift', 'Tone', 'Reflexes', 'Power', 'Sensation', 'Coordination', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Washes hands', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduces himself/herself and explains what he/she is going to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Positions patient at 45 degrees. Ensures adequate exposure (male patient: remove the shirt; female patient: roll up sleeves)', need: [{ target: 'gown', tool: 'hand' }, { becomes: 'semi' }], after: ['intro'], nudge: 'Look at the gown and the bed.', tip: 'Backrest at 45 degrees and shirt off, so you can see both shoulders.' },

    { id: 'foot', no: '4', section: 1, label: 'Inspects from the foot of the bed: asymmetry, muscle wasting, fasciculations, posturing, scars, involuntary movements', need: [look(armRegions, { view: ['foot', 'footLow'] })], after: ['expose'], nudge: 'Step back for a moment.', tip: 'Go to the foot of the bed and compare the two arms before you touch them.' },
    { id: 'drift', no: '5', section: 1, critical: true, label: 'Tests for pronator drift', need: [say('armsForward'), look(['hands', 'foreArmR', 'foreArmL', 'fingersR', 'fingersL'], { act: 'armsForward' })], after: ['expose'], nudge: 'Pizza delivery, eyes closed.', tip: 'Arms out, palms up, eyes closed. Watch for one arm that turns in and sinks.' },

    { id: 'askPain', no: '6', section: 2, critical: true, label: 'Asks for pain over the upper limbs prior to assessing tone', need: [say('askPain')], after: ['intro'], nudge: 'Ask before you move anything.', tip: 'Ask about pain first, then handle the arms.' },
    { id: 'toneWrist', no: '7', section: 2, label: 'Assesses wrist tone on both sides', ...tone(['wristR', 'wristL']), after: ['askPain', 'expose'], nudge: 'Start with a small joint.', tip: 'Ask him to go floppy, then move one wrist back and forth, then the other.' },
    { id: 'toneForearm', no: '8', section: 2, label: 'Assesses forearm tone on both sides', ...tone(['foreArmR', 'foreArmL']), after: ['askPain', 'expose'], nudge: 'Turn the key.', tip: 'Turn the forearm over and back quickly. A supinator catch means spasticity.' },
    { id: 'toneElbow', no: '9', section: 2, label: 'Assesses elbow tone on both sides', ...tone(['elbowR', 'elbowL']), after: ['askPain', 'expose'], nudge: 'One more joint while he is floppy.', tip: 'Bend and straighten the elbow, slowly then fast. Spasticity depends on speed; rigidity does not.' },

    { id: 'biceps', no: '10', section: 3, critical: true, label: 'Tests biceps tendon reflex on both sides (performs reinforcement manoeuvre if reflex absent)', ...reflex(['bicepsR', 'bicepsL']), after: ['expose'], nudge: 'You brought a hammer.', tip: 'Tap over the biceps tendon at the elbow crease, right then left (C5, C6). If nothing happens, ask him to clench his teeth and tap again.' },
    { id: 'triceps', no: '11', section: 3, critical: true, label: 'Tests triceps tendon reflex on both sides (performs reinforcement manoeuvre if reflex absent)', ...reflex(['tricepsR', 'tricepsL']), after: ['expose'], nudge: 'Try the back of the arm.', tip: 'Tap just above the back of the elbow, right then left (C7). If it is absent, reinforce with clenched teeth.' },
    { id: 'supinator', no: '12', section: 3, critical: true, label: 'Tests supinator tendon reflex on both sides (performs reinforcement manoeuvre if reflex absent)', ...reflex(['supinatorR', 'supinatorL']), after: ['expose'], nudge: 'There is a third tendon.', tip: 'Tap the thumb side of the lower forearm, right then left (C5, C6). If it is absent, reinforce with clenched teeth.' },

    { id: 'powShoulder', no: '13', section: 4, label: 'Tests power at shoulders on both sides (abduction & adduction)', ...power(['shoulderR', 'shoulderL']), after: ['askPain', 'expose'], nudge: 'Start at the top of the arm.', tip: 'Ask him to push against you, then press the shoulder both ways. Compare sides before you move on.' },
    { id: 'powElbow', no: '14', section: 4, label: 'Tests power at elbows on both sides (flexion & extension)', ...power(['elbowR', 'elbowL']), after: ['askPain', 'expose'], nudge: 'Next joint down.', tip: 'Bend against you (C5, C6), then straighten against you (C7).' },
    { id: 'powWrist', no: '15', section: 4, label: 'Tests power at wrists on both sides (flexion & extension)', ...power(['wristR', 'wristL']), after: ['askPain', 'expose'], nudge: 'Next joint down.', tip: 'Push the wrist down, then up, on each side.' },
    { id: 'powFingers', no: '16', section: 4, label: 'Tests power at fingers on both sides (flexion & extension)', ...power(['fingersR', 'fingersL']), after: ['askPain', 'expose'], nudge: 'Next joints down.', tip: 'Fingers curled against you, then straight against you.' },
    { id: 'powAbduct', no: '17', section: 4, label: 'Tests power at fingers on both sides (finger abduction)', need: [say('spreadFingers'), press('fingersR', 400, { act: 'resist' }), press('fingersL', 400, { act: 'resist' })], pairs: [['fingersR', 'fingersL']], after: ['askPain', 'expose'], nudge: 'Fingers move sideways too.', tip: 'He spreads his fingers. Hold them and try to squeeze them together (T1).' },

    { id: 'spino', no: '18', section: 5, critical: true, label: 'Sensory examination (spinothalamic): either pin-prick sensation (preferred), temperature (preferred) or light touch', ...spinothalamic([['c5R', 'c5L'], ['c7R', 'c7L'], ['t1R', 't1L']]), after: ['expose'], nudge: 'What can he feel? Pick something sharp, cold or soft.', tip: 'Explain the pin, eyes closed, then compare sides at C5, C7 and T1. At a real bedside, cover C5 to T1. A cold tuning fork or cotton wool also counts.' },
    { id: 'dorsal', no: '19', section: 5, critical: true, label: 'Sensory examination (dorsal column medial lemniscus): either vibration or proprioception', ...dorsalColumn(['thumbR', 'thumbL']), after: ['expose'], nudge: 'There is a second sensory pathway.', tip: 'Hold the tuning fork on the thumb joint of each hand. Or, with his eyes closed, move each thumb up and down and ask which way.' },

    { id: 'fingerNose', no: '20', section: 6, critical: true, label: 'Tests upper limbs for dysmetria (finger-nose test): elbows up horizontal, ensures full pronation and supination, moves target', need: [say('fingerNose'), look(['hands', 'fingersR', 'fingersL'], { act: 'fingerNose' }), moveTarget], after: ['expose'], nudge: 'Give him a target, and do not make it easy.', tip: 'Elbow up and level, palm turning fully each time. Watch his hands, and drag your finger to a new place as he goes. Test both arms.' },
    { id: 'ddk', no: '21', section: 6, label: 'Tests upper limbs for dysdiadochokinesia', need: [say('flipHands'), look(['hands', 'fingersR', 'fingersL'], { act: 'flipHands' })], after: ['expose'], nudge: 'Something fast, something alternating.', tip: 'He flips one hand on the other as fast as he can. Watch rate and rhythm, then swap hands.' },

    offer('rest', '22', 7, 'offerNeuro', 'Offers to examine the rest of the neurological system (rest of cerebellar/CN/LL)'),
    { id: 'wash2', no: '23', section: 7, label: 'Washes hands after examination', need: [{ target: 'handrub' }], after: ['expose'], nudge: 'Finish the way you started.', tip: 'Hand rub again before you present.' },
    { id: 'comfort', no: '24', section: 7, label: 'Ensures patient comfort throughout the examination', need: [say('comfortable')], nudge: 'How is he doing?', tip: 'Ask him. Any point in the station counts.' },
  ],
  findingPool: ['Pronator drift on the right', 'Resting tremor, worse on the right', 'Wasting of the small muscles of both hands', 'Spasticity in the right arm', 'Cogwheel rigidity at the right wrist', 'Normal tone in both arms', 'Brisk reflexes in the right arm', 'Absent right triceps reflex', 'Normal, symmetrical reflexes', 'Weakness throughout the right arm', 'Weak right elbow, wrist and fingers with a strong shoulder', 'Normal power in both arms', 'Reduced pin-prick throughout the right arm', 'Reduced pin-prick over the right middle finger only', 'Normal sensation in both arms', 'Past-pointing with intention tremor', 'Bradykinesia on the right'],
  diagnosisPool: ['Left hemisphere stroke', 'Right C7 radiculopathy', "Parkinson's disease", 'Cerebellar syndrome', 'Peripheral neuropathy', 'Right ulnar nerve palsy', 'Normal neurological examination of the upper limbs'],
  cases: [
    c({ id: 'ulneuro-stroke', name: 'Mr Chia', age: 66, stem: 'Mr Chia, 66, has not been able to use his right hand properly for three months. Please examine his upper limbs neurologically.', heartRate: 80, respRate: 15, diagnosis: 'Left hemisphere stroke',
      signs: {
        ...seen('The right arm rests bent at the elbow and wrist, with the fingers curled. No wasting or fasciculations.'),
        'hand:wristR': 'Stiff, and stiffer the faster you move it.', 'hand:foreArmR': 'It catches when you turn it over fast: a supinator catch.', 'hand:elbowR': 'A catch, then it gives way. Stiffer the faster you go: spasticity.',
        'hand:fingersR!hold': 'His fingers close as soon as you squeeze.',
        ...skin(right, 'Duller here than on the left.'), ...skin(left, 'He feels it clearly.'), 'fork:thumbR': 'The buzz is fainter than on the left.', 'hand:thumbR': 'He gets the direction wrong half the time.',
      },
      replies: { askNumb: 'The right arm feels a bit dull, yes.' },
      reflexes: { bicepsR: 'brisk', tricepsR: 'brisk', supinatorR: 'brisk' },
      weak: { shoulderR: 3, elbowR: 3, wristR: 3, fingersR: 2, thumbR: 2 },
      moves: { armsForward: 'The right arm turns in and drifts down.', fingerNose: 'The right arm is slow and tires, but it lands on target. The left is normal.', flipHands: 'The right hand is too weak to keep up. The left is fast and regular.' },
      findings: ['Pronator drift on the right', 'Spasticity in the right arm', 'Brisk reflexes in the right arm', 'Weakness throughout the right arm', 'Reduced pin-prick throughout the right arm'] }),
    c({ id: 'ulneuro-c7', name: 'Mr Devan', age: 47, stem: 'Mr Devan, 47, has neck pain that shoots down his right arm to the middle finger. Please examine his upper limbs neurologically.', heartRate: 76, respRate: 14, diagnosis: 'Right C7 radiculopathy',
      signs: { ...skin(['c7R'], 'Duller here than on the left.'), ...skin(['c7L'], 'He feels it clearly.') }, replies: { askNumb: 'Pins and needles in the right middle finger.' },
      moves: { resist: 'On the right he is weak straightening the elbow, bending the wrist and straightening the fingers. Bending the elbow is strong.' },
      reflexes: { tricepsR: 'absent' }, weak: { elbowR: 4, wristR: 4, fingersR: 4 },
      findings: ['Normal tone in both arms', 'Absent right triceps reflex', 'Weak right elbow, wrist and fingers with a strong shoulder', 'Reduced pin-prick over the right middle finger only'] }),
    c({ id: 'ulneuro-pd', name: 'Mr Tay', age: 69, stem: 'Mr Tay, 69, says his handwriting has shrunk and his right hand has a mind of its own. Please examine his upper limbs neurologically.', heartRate: 72, respRate: 14, diagnosis: "Parkinson's disease",
      look: { tremor: true },
      signs: { ...seen('A slow pill-rolling tremor at rest, worse in the right hand. No wasting or fasciculations.'), 'hand:wristR': 'It moves in small jerks, like a ratchet: cogwheel rigidity.', 'hand:foreArmR': 'Stiff all the way round, whatever the speed.', 'hand:elbowR': 'Stiff all the way through, whatever the speed: lead-pipe rigidity.' },
      moves: { armsForward: 'Both arms stay level, palms up. The tremor fades as he holds them out.', fingerNose: 'Slow on the right, but accurate on both sides. The tremor eases as he moves.', flipHands: 'On the right, the flips start slowly and get smaller and smaller: bradykinesia. The left is quicker.' },
      findings: ['Resting tremor, worse on the right', 'Cogwheel rigidity at the right wrist', 'Normal, symmetrical reflexes', 'Normal power in both arms', 'Normal sensation in both arms', 'Bradykinesia on the right'] }),
    c({ id: 'ulneuro-normal', name: 'Mr Farhan', age: 31, stem: 'Mr Farhan, 31, slept on his arm and it tingled for an hour. It is fine now. Please examine his upper limbs neurologically.', heartRate: 66, respRate: 14, diagnosis: 'Normal neurological examination of the upper limbs',
      findings: ['Normal tone in both arms', 'Normal, symmetrical reflexes', 'Normal power in both arms', 'Normal sensation in both arms'] }),
  ],
};
