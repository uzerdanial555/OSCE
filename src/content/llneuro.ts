import type { Act, Phrase, Station, Target, View } from '../types';
import { look, offer, say } from './common';
import { caseFrom, lr, same } from './cranial';
import { bothSides, dorsalColumn, power, reflex, skin, spinothalamic } from './ulneuro';

/** Every line this station needs is already shared. */
export const LLNEURO_PHRASES: Phrase[] = [];

const legRegions: Target[] = ['legs', 'feet', 'shinR', 'shinL', 'kneeR', 'kneeL'];
const near: View[] = ['side', 'front', 'behind'];
const roots = ['l2', 'l3', 'l4', 'l5', 's1'];
const right = roots.map((r) => `${r}R` as Target);
const left = roots.map((r) => `${r}L` as Target);
const seen = (text: string) => same(legRegions.map((t) => `look:${t}`), text);
const up = { pose: 'standing' as const };

const signs: Record<string, string> = {
  ...seen('Symmetrical legs. No wasting, fasciculations, odd posture, scars or extra movements.'),
  ...lr('hand:knee', 'The foot flops from side to side as you roll the leg. Normal tone.'),
  ...lr('hand:knee', 'The knee bends and the heel stays on the bed. Normal tone.', '!drag'),
  ...lr('hand:ankle', 'No clonus.'),
  ...lr('hand:sole', 'The big toe goes down.'), ...lr('hammer:sole', 'The big toe goes down.'), ...lr('cotton:sole', 'The big toe goes down.'),
  ...skin([...right, ...left], 'He feels it clearly, the same on both sides.'),
  ...lr('fork:bigToe', 'He feels it buzz, and knows when it stops.'), ...lr('hand:bigToe', 'He knows which way you moved it, every time.'),
};
const moves: Partial<Record<Act, string>> = {
  heelShin: 'Each heel runs straight down the other shin.',
  romberg: 'He stands steady with his eyes open and with them closed.',
  walk: 'Smooth, even steps with a quick turn.',
  tandem: 'Heel to toe in a straight line, no wobble.',
};
const c = caseFrom(signs, moves);
const plantar = (t: Target) => ({ tool: ['hand', 'hammer', 'cotton'] as ('hand' | 'hammer' | 'cotton')[], target: t, gesture: ['drag', 'link'] as ('drag' | 'link')[] });

export const llneuro: Station = {
  id: 'llneuro', group: 'neuro', short: 'Lower limb neuro', title: 'Lower limb neuro', tagline: '25 steps. Then he stands up, so stay close.', parMs: 7 * 60_000,
  kit: ['look', 'hand', 'move', 'hammer', 'torch', 'cotton', 'pin', 'fork'],
  startPose: 'semi', exposure: 'legs', swipe: { prompt: 'To complete my examination, I would like to…' },
  sections: ['Set up', 'Tone', 'Reflexes', 'Power', 'Sensation', 'Coordination', 'On his feet', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Washes hands', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduces himself/herself and explains what he/she is going to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Positions patient supine on the examination couch. Ensures adequate exposure (removes pants; running shorts acceptable)', need: [{ target: 'gown', tool: 'hand' }, { becomes: 'supine' }], after: ['intro'], nudge: 'Look at the gown and the bed.', tip: 'Bed flat, legs uncovered. The shorts stay on.' },
    { id: 'foot', no: '4', section: 0, label: 'Inspects from the foot of the bed: asymmetry, muscle wasting, fasciculations, posturing, scars, involuntary movements', need: [look(legRegions, { view: ['foot', 'footLow'] })], after: ['expose'], nudge: 'Step back for a moment.', tip: 'Go to the foot of the bed and compare the two legs before you touch them.' },

    { id: 'askPain', no: '5', section: 1, critical: true, label: 'Asks for pain over the lower limbs prior to assessing tone', need: [say('askPain')], after: ['intro'], nudge: 'Ask before you move anything.', tip: 'Ask about pain first, then handle the legs.' },
    { id: 'toneRoll', no: '6', section: 1, label: 'Assesses tone on both sides (leg roll)', ...bothSides(['kneeR', 'kneeL'], (t) => ({ tool: 'hand', target: t, gesture: 'wiggle', act: 'relax' })), after: ['askPain', 'expose'], nudge: 'Pastry technique.', tip: 'Ask him to go floppy, then roll each leg from side to side at the knee and watch the foot.' },
    { id: 'toneLift', no: '7', section: 1, label: 'Assesses tone on both sides (leg lift)', ...bothSides(['kneeR', 'kneeL'], (t) => ({ tool: 'hand', target: t, gesture: 'drag', dir: 'up', act: 'relax' })), after: ['askPain', 'expose'], nudge: 'There is a second way to test the same thing.', tip: 'Hand behind the knee and lift briskly: drag up. If the heel leaves the bed, tone is increased.' },
    { id: 'clonus', no: '8', section: 1, label: 'Assesses for ankle clonus on both sides', ...bothSides(['ankleR', 'ankleL'], (t) => ({ tool: 'hand', target: t, gesture: 'drag', act: 'relax' })), after: ['askPain', 'expose'], nudge: 'A quick push can start a rhythm.', tip: 'Knee slightly bent, then push the foot up sharply and keep it there: a quick drag at the ankle. Count the beats.' },

    { id: 'patella', no: '9', section: 2, critical: true, label: 'Tests patella tendon reflex on both sides (performs reinforcement manoeuvre if reflex absent)', ...reflex(['patellaR', 'patellaL']), after: ['expose'], nudge: 'You brought a hammer.', tip: 'Tap just below the kneecap, right then left (L3, L4). If nothing happens, ask him to clench his teeth and tap again.' },
    { id: 'achilles', no: '10', section: 2, critical: true, label: 'Tests Achilles tendon reflex on both sides (performs reinforcement manoeuvre if reflex absent)', ...reflex(['achillesR', 'achillesL']), after: ['expose'], nudge: 'There is a second tendon, further down.', tip: 'Tap behind the ankle, right then left (S1). If it is absent, reinforce with clenched teeth.' },
    { id: 'plantar', no: '11', section: 2, critical: true, label: 'Tests for abnormal plantar reflex (Babinski sign) on both sides', ...bothSides(['soleR', 'soleL'], plantar), after: ['expose'], nudge: 'The sole has something to say.', tip: 'Stroke up the outer sole with a thumb or a blunt end, then across to the big toe: drag along each sole. Watch the first movement of the big toe.' },

    { id: 'powHip', no: '12', section: 3, label: 'Tests power at hips on both sides (flexion & extension)', ...power(['hipR', 'hipL']), after: ['askPain', 'expose'], nudge: 'Start at the top of the leg.', tip: 'Ask him to push against you, then press the hip both ways. Compare sides before you move on.' },
    { id: 'powKnee', no: '13', section: 3, label: 'Tests power at knees on both sides (flexion & extension)', ...power(['kneeR', 'kneeL']), after: ['askPain', 'expose'], nudge: 'Next joint down.', tip: 'Heel to bottom against you, then kick out against you.' },
    { id: 'powAnkle', no: '14', section: 3, label: 'Tests power at ankles on both sides (dorsiflexion & plantarflexion)', ...power(['ankleR', 'ankleL']), after: ['askPain', 'expose'], nudge: 'Next joint down.', tip: 'Foot up against you (L4, L5), then down like a car pedal (S1).' },
    { id: 'powToe', no: '15', section: 3, label: 'Tests power at big toe on both sides (dorsiflexion & plantarflexion)', ...power(['bigToeR', 'bigToeL']), after: ['askPain', 'expose'], nudge: 'One more joint. It is small.', tip: 'Big toe up against you (L5), then down.' },

    { id: 'spino', no: '16', section: 4, critical: true, label: 'Sensory examination (spinothalamic): either pin-prick sensation (preferred), temperature (preferred) or light touch', ...spinothalamic([['l3R', 'l3L'], ['l5R', 'l5L'], ['s1R', 's1L']]), after: ['expose'], nudge: 'What can he feel? Pick something sharp, cold or soft.', tip: 'Explain the pin, eyes closed, then compare sides at L3, L5 and S1. At a real bedside, cover L2 to S1. A cold tuning fork or cotton wool also counts.' },
    { id: 'dorsal', no: '17', section: 4, critical: true, label: 'Sensory examination (dorsal column medial lemniscus): either vibration or proprioception', ...dorsalColumn(['bigToeR', 'bigToeL']), after: ['expose'], nudge: 'There is a second sensory pathway.', tip: 'Hold the tuning fork on each big toe. Or, with his eyes closed, move each big toe up and down and ask which way.' },

    { id: 'heelShin', no: '18', section: 5, label: 'Performs heel-to-shin test on both lower limbs', need: [say('heelShin'), look(legRegions, { act: 'heelShin' })], after: ['expose'], nudge: 'Coordination, lying down.', tip: 'Heel on the other knee, down the shin, lift off and repeat. Watch both legs.' },

    { id: 'romberg', no: '19', section: 6, critical: true, label: "Performs Romberg's test", need: [say('romberg'), look(['legs', 'feet'], { act: 'romberg', ...up })], after: ['expose'], nudge: 'He has been lying down long enough.', tip: 'Stand him up, feet together, eyes open and then closed. Stay next to him, ready to catch him. It is positive only if closing his eyes makes him unsteady.' },
    { id: 'gait', no: '20', section: 6, critical: true, label: "Examines patient's gait", need: [say('walkForMe'), look(['legs', 'feet'], { act: 'walk', ...up })], after: ['expose'], nudge: 'How did he get to the clinic?', tip: 'Watch him walk, turn and come back: base, stride, arm swing, turn.' },
    { id: 'tandem', no: '21', section: 6, label: 'Tests tandem gait (heel-to-toe)', need: [say('tandemWalk'), look(['legs', 'feet'], { act: 'tandem', ...up })], after: ['expose'], nudge: 'Now make walking harder.', tip: 'Heel to toe in a straight line. It brings out mild ataxia.' },
    { id: 'standby', no: '22', section: 6, critical: true, label: 'Stands nearby and accompanies patient as he/she walks', need: [{ phrase: 'walkForMe', view: near }, { phrase: 'tandemWalk', view: near }], after: ['expose'], nudge: 'Where are you while he walks?', tip: 'Be beside, in front of or behind him before you ask him to walk. Never from the foot of the bed.' },

    offer('rest', '23', 7, 'offerNeuro', 'Offers to examine the rest of the neurological system (rest of cerebellar/CN/UL)'),
    { id: 'wash2', no: '24', section: 7, label: 'Washes hands after examination', need: [{ target: 'handrub' }], after: ['expose'], nudge: 'Finish the way you started.', tip: 'Hand rub again before you present.' },
    { id: 'comfort', no: '25', section: 7, label: 'Ensures patient comfort throughout the examination', need: [say('comfortable')], nudge: 'How is he doing?', tip: 'Ask him. Any point in the station counts.' },
  ],
  findingPool: ['Normal tone in both legs', 'Spasticity in both legs', 'Ankle clonus on both sides', 'Normal, symmetrical reflexes', 'Brisk knee and ankle reflexes on both sides', 'Absent ankle reflexes on both sides', 'Downgoing plantars on both sides', 'Upgoing plantars on both sides', 'Normal power in both legs', 'Weakness throughout both legs', 'Weak dorsiflexion of the right ankle and big toe', 'Normal sensation in both legs', 'Reduced pin-prick in a stocking pattern', 'Reduced pin-prick throughout both legs', 'Reduced pin-prick over the top of the right foot only', 'Reduced vibration sense at both big toes', "Positive Romberg's test", 'High-stepping gait on the right', 'Stiff, scissoring gait', 'Broad-based gait', 'Heel wobbles off the shin on both sides'],
  diagnosisPool: ['Peripheral neuropathy', 'Right L5 radiculopathy', 'Spinal cord compression', 'Cauda equina syndrome', 'Cerebellar syndrome', 'Left hemisphere stroke', 'Normal neurological examination of the lower limbs'],
  cases: [
    c({ id: 'llneuro-pn', name: 'Mr Krishnan', age: 61, stem: 'Mr Krishnan, 61, has had diabetes for 18 years and says he is walking on cotton wool. Please examine his lower limbs neurologically.', heartRate: 78, respRate: 15, diagnosis: 'Peripheral neuropathy',
      signs: {
        ...seen('The skin of both feet is dry and hairless. No wasting, fasciculations, odd posture or scars.'),
        ...skin(['l4R', 'l4L'], 'Duller below mid-shin, the same on both sides.'), ...skin(['l5R', 'l5L', 's1R', 's1L'], 'He barely feels it, on either foot.'),
        ...lr('fork:bigToe', 'He feels nothing here. At the kneecap he feels it buzz.'), ...lr('hand:bigToe', 'He guesses, and gets it wrong.'),
      },
      replies: { askNumb: 'Both feet are numb, and they tingle at night.' },
      reflexes: { achillesR: 'absent', achillesL: 'absent' },
      moves: { heelShin: 'Each heel runs down the shin fairly well while he watches it.', romberg: 'Steady with his eyes open. He sways as soon as he closes them, and you steady him.', walk: 'Feet wide apart. He stamps and watches the floor.', tandem: 'He needs your arm after two steps.' },
      findings: ['Normal tone in both legs', 'Absent ankle reflexes on both sides', 'Downgoing plantars on both sides', 'Normal power in both legs', 'Reduced pin-prick in a stocking pattern', 'Reduced vibration sense at both big toes', "Positive Romberg's test", 'Broad-based gait'] }),
    c({ id: 'llneuro-l5', name: 'Mr Azman', age: 44, stem: 'Mr Azman, 44, has back pain shooting down to his right big toe, and he keeps tripping on kerbs. Please examine his lower limbs neurologically.', heartRate: 74, respRate: 14, diagnosis: 'Right L5 radiculopathy',
      signs: { ...skin(['l5R'], 'Duller here than on the left.'), ...skin(['l5L'], 'He feels it clearly.') }, replies: { askNumb: 'The top of my right foot is numb.' },
      weak: { ankleR: 4, bigToeR: 3 },
      moves: { resist: 'On the right he is weak pulling the ankle and big toe up. Pushing them down is strong.', walk: 'He lifts the right knee high because the foot will not come up, and it slaps down.', tandem: 'The right toes catch now and then. His balance is good.' },
      findings: ['Normal tone in both legs', 'Normal, symmetrical reflexes', 'Downgoing plantars on both sides', 'Weak dorsiflexion of the right ankle and big toe', 'Reduced pin-prick over the top of the right foot only', 'High-stepping gait on the right'] }),
    c({ id: 'llneuro-cord', name: 'Mr Wee', age: 58, stem: 'Mr Wee, 58, has mid-back pain and his legs have felt stiff and heavy for three weeks. Please examine his lower limbs neurologically.', heartRate: 82, respRate: 16, diagnosis: 'Spinal cord compression',
      signs: {
        ...seen('Both legs lie stiff and straight, with the feet pointing down. No wasting or fasciculations.'),
        ...lr('hand:knee', 'The leg rolls like a log, foot and all. Increased tone.'), ...lr('hand:knee', 'It catches, and the heel jumps off the bed: spasticity.', '!drag'),
        ...lr('hand:ankle', 'The foot keeps beating against your hand: sustained clonus.'),
        ...lr('hand:sole', 'The big toe goes up and the other toes fan out.'), ...lr('hammer:sole', 'The big toe goes up and the other toes fan out.'), ...lr('cotton:sole', 'The big toe goes up and the other toes fan out.'),
        ...skin([...right, ...left], 'Dull on both sides, all the way up the leg.'),
      },
      replies: { askNumb: 'Both legs feel numb, all the way up.' },
      reflexes: { patellaR: 'brisk', patellaL: 'brisk', achillesR: 'brisk', achillesL: 'brisk' },
      weak: { hipR: 4, hipL: 4, kneeR: 4, kneeL: 4, ankleR: 4, ankleL: 4, bigToeR: 4, bigToeL: 4 },
      moves: { heelShin: 'Slow and stiff on both sides, but the heels stay on the shins.', romberg: 'Stiff and careful, but no worse when he closes his eyes.', walk: 'Short, stiff steps. The knees cross in front of each other: a scissoring gait.', tandem: 'Too stiff to manage it. He holds your arm.' },
      findings: ['Spasticity in both legs', 'Ankle clonus on both sides', 'Brisk knee and ankle reflexes on both sides', 'Upgoing plantars on both sides', 'Weakness throughout both legs', 'Reduced pin-prick throughout both legs', 'Stiff, scissoring gait'] }),
    c({ id: 'llneuro-normal', name: 'Mr Loh', age: 27, stem: 'Mr Loh, 27, had cramps after his first half-marathon. They have gone. Please examine his lower limbs neurologically.', heartRate: 60, respRate: 13, diagnosis: 'Normal neurological examination of the lower limbs',
      findings: ['Normal tone in both legs', 'Normal, symmetrical reflexes', 'Downgoing plantars on both sides', 'Normal power in both legs', 'Normal sensation in both legs'] }),
  ],
};
