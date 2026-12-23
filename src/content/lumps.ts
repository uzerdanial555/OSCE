import type { PatientCase, Phrase, Station, Target } from '../types';
import { baseNotes, baseSigns, baseSounds, glide, look, offer, press, say } from './common';

const LUMP: Target[] = ['lump', 'lumpEdge'];
const c = (p: Omit<PatientCase, 'sounds' | 'notes'> & Partial<PatientCase>): PatientCase => ({
  ...p, signs: { ...baseSigns, ...p.signs }, sounds: { ...baseSounds, ...p.sounds }, notes: { ...baseNotes, ...p.notes },
});
/** One line for each thing you can do to a lump. */
const lump = (l: { see: string; across: string; down: string; touch: string; press: string; surface: string; edge: string; slip: string; move: string; skin: string; light: string }): Record<string, string> => ({
  'look:lump': l.see, 'look:lumpEdge': l.see, 'tape:lump': l.across, 'tape:lumpEdge': l.down,
  'hand:lump!tap': l.touch, 'hand:lump!hold': l.press, 'hand:lump!link': l.surface, 'hand:lumpEdge!link': l.surface,
  'hand:lumpEdge!hold': l.edge, 'hand:lumpEdge!tap': l.slip, 'hand:lump!wiggle': l.move, 'hand:lump!drag': l.skin, 'torch:lump': l.light, 'torch:lumpEdge': l.light,
});

export const LUMPS_PHRASES: Phrase[] = [
  { id: 'tenseMuscle', category: 'Instruct', text: 'Tense the muscle under the lump', reply: 'Flexing. Purely for science.', act: 'resist', stations: ['surgical'] },
  { id: 'offerNodeRegions', category: 'Offer', text: 'Give my differentials, and examine the other lymph node regions', reply: 'Examiner: "Noted. Carry on."' },
];

export const lumps: Station & { fairOffers: string[] } = {
  id: 'lumps', group: 'surgical', short: 'Lumps', kit: ['look', 'hand', 'percuss', 'move', 'hammer', 'torch', 'cotton', 'tape'], startPose: 'sitEdge', exposure: 'gown',
  swipe: { prompt: 'To complete my examination, I would like to...' }, fairOffers: ['offerCervicalNodes', 'offerSupraclavicular', 'offerNeurovascular', 'offerVitals'],
  title: 'Lumps and bumps', tagline: '7 rows, one lump, and a surprising number of adjectives.', parMs: 4 * 60_000,
  sections: ['Set up', 'Look and measure', 'Feel', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Wash your hands (water and soap/alcohol rub)', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduce yourself to the patient and explain what you are about to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Expose the patient accordingly', need: [{ target: 'gown', tool: 'hand' }], after: ['intro'], nudge: 'You cannot describe what you cannot see.', tip: 'Uncover the lump and the area around it.' },

    { id: 'inspect', no: '4', section: 1, critical: true, label: 'Inspection - Describe the following: Site (utilize proximity to surrounding structures), Size (measure with a ruler in 2 dimensions), Shape (round, ovoid etc.), Skin changes (erythema, pigmentation, ulceration, presence of a punctum or bluish discoloration)', need: [look(LUMP), { tool: 'tape', target: 'lump' }, { tool: 'tape', target: 'lumpEdge' }], after: ['expose'], nudge: 'Look first. Then put numbers on it.', tip: 'Site, shape and skin by eye. Then use the tape twice: across the middle of the lump, then along its edge for the second dimension.' },

    { id: 'askPain', no: '5', section: 2, critical: true, label: 'Feel - First, ask if there is any pain', need: [say('askPain')], after: ['intro'], nudge: 'Ask before you press.', tip: 'Ask about pain, then watch his face while you feel.' },
    { id: 'tender', no: '5a', section: 2, critical: true, label: 'Presence of any tenderness or warmth', need: [{ tool: 'hand', target: 'lump', gesture: 'tap' }], after: ['askPain', 'expose'], nudge: 'Start with the lightest touch.', tip: 'A light tap with the back of the hand: is it warm or tender?' },
    { id: 'consistency', no: '5b', section: 2, critical: true, label: 'Consistency - soft, firm, hard', need: [press('lump', 500)], after: ['askPain', 'expose'], nudge: 'How much does it give?', tip: 'Press and hold on the middle. Soft like a lip, firm like the tip of your nose, hard like your forehead.' },
    { id: 'surface', no: '5c', section: 2, label: 'Surface - smooth, irregular, craggy', need: [glide('lump', 'lumpEdge')], after: ['askPain', 'expose'], nudge: 'Run your fingers over it.', tip: 'Drag from the middle of the lump to its edge.' },
    { id: 'margins', no: '5d', section: 2, label: 'Margins - regular and well demarcated. Or irregular and vague', need: [press('lumpEdge', 500)], after: ['askPain', 'expose'], nudge: 'Where does it stop?', tip: 'Press and hold at the edge. Can you tell where the lump ends?' },
    { id: 'mobility', no: '5e', section: 2, critical: true, label: 'Mobility and presence of any slip sign', need: [{ tool: 'hand', target: 'lump', gesture: 'wiggle' }, { tool: 'hand', target: 'lumpEdge', gesture: 'tap' }], after: ['askPain', 'expose'], nudge: 'Does it move, or slide away from you?', tip: 'Move it back and forth, then tap its edge. A lipoma slips out from under your finger.' },
    { id: 'skin', no: '5f', section: 2, label: 'Assess attachment to overlying skin and underlying muscle', need: [{ tool: 'hand', target: 'lump', gesture: 'drag', dir: 'up' }], after: ['askPain', 'expose'], nudge: 'Is it stuck to its neighbours?', tip: 'Pinch the skin over the lump and lift: drag upwards. If the skin will not come away, the lump is attached to it.' },
    { id: 'depth', no: '5g', section: 2, label: 'Perform maneuvers to assess depth - eg. tensing the muscle to assess if superficial or deep to the muscle', need: [look(LUMP, { act: 'resist' })], after: ['expose'], nudge: 'Give the muscle something to do.', tip: 'Ask him to tense the muscle, then look. A superficial lump stays obvious or stands out more. A deep one becomes harder to see.' },
    { id: 'fluctuance', no: '5h', section: 2, label: 'If there is any fluctuance, pulsatility', need: [press('lump', 1000)], after: ['consistency'], nudge: 'Is there fluid, or a pulse?', tip: 'Press again and hold for longer. Fluid bulges sideways. A pulsatile lump pushes your fingers.' },
    { id: 'light', no: '5', section: 2, optional: true, label: 'Transilluminate if relevant', need: [{ tool: 'torch', target: LUMP }], after: ['expose'], nudge: 'Some lumps glow.', tip: 'Torch against the lump in dim light. Clear fluid glows.' },

    { ...offer('differentials', '6', 3, 'offerNodeRegions', 'Provide differentials and offer additional examinations where relevant (eg. Assess other lymph node regions for lymphadenopathy)'), tip: 'Name two or three likely causes, then offer the examination that would separate them.' },
    { id: 'thank', no: '7', section: 3, label: 'Thank the patient and cover up', need: [say('thank'), { target: 'gown', tool: 'hand' }], after: ['inspect'], nudge: 'He is still sitting there half dressed.', tip: 'Thank him and pull the gown back over.' },
  ],
  findingPool: ['Soft, lobulated lump', 'Smooth, tense lump', 'Hard, craggy lump', 'Slip sign', 'Punctum', 'Warm, red and tender', 'Attached to the overlying skin', 'Fixed to deeper tissues', 'Vague, irregular margins', 'Transilluminates', 'Pulsatile', 'Less mobile when the tendons are tensed'],
  diagnosisPool: ['Lipoma', 'Inflamed epidermoid cyst', 'Ganglion', 'Malignant lymph node', 'Reactive lymph node', 'Aneurysm'],
  cases: [
    c({ id: 'lumps-lipoma', name: 'Mr Ravi', age: 46, stem: 'Mr Ravi, 46, has had a painless lump on his left upper arm for six years. Please examine the lump.', heartRate: 70, respRate: 14, diagnosis: 'Lipoma', look: { lump: 'upperArmL' },
      signs: lump({ see: 'An ovoid lump on the outer left upper arm, midway between shoulder and elbow. Normal skin, no punctum.', across: '4 cm across.', down: '3 cm the other way.', touch: 'Same temperature as the skin around it. Not tender.', press: 'Soft. Not truly fluctuant, not pulsatile.', surface: 'Smooth, with soft lobules.', edge: 'Regular and well defined.', slip: 'The edge slips out from under your finger: slip sign.', move: 'It moves freely in every direction.', skin: 'The skin lifts off it easily. It is not stuck to the muscle.', light: 'No glow.' }),
      moves: { resist: 'With the muscle tensed, the lump stands out more. It is superficial to the muscle.' },
      findings: ['Soft, lobulated lump', 'Slip sign'] }),
    c({ id: 'lumps-cyst', name: 'Mr Seah', age: 33, stem: 'Mr Seah, 33, has had a lump on his upper back for a year. It became sore after his brother tried to squeeze it. Please examine the lump.', heartRate: 78, respRate: 14, diagnosis: 'Inflamed epidermoid cyst', look: { lump: 'postUpperR' }, tender: 'lump',
      signs: lump({ see: 'A round, red lump over the right upper back, medial to the shoulder blade. There is a dark punctum in the middle.', across: '2 cm across.', down: '2 cm the other way.', touch: 'Warm, and he flinches.', press: 'Firm and tender. It gives a little in the middle. Not pulsatile.', surface: 'Smooth.', edge: 'Regular and well defined.', slip: 'The edge stays put. No slip sign.', move: 'It moves, and the skin moves with it.', skin: 'The skin will not lift off it, least of all at the punctum. It is not stuck to the muscle.', light: 'No glow.' }),
      moves: { resist: 'With the muscle tensed, the lump is just as easy to see. It is superficial to the muscle.' },
      findings: ['Punctum', 'Warm, red and tender', 'Attached to the overlying skin'] }),
    c({ id: 'lumps-ganglion', name: 'Mr Ariff', age: 29, stem: 'Mr Ariff, 29, has a lump on the back of his right wrist that comes and goes. Please examine the lump.', heartRate: 66, respRate: 14, diagnosis: 'Ganglion', look: { lump: 'wristR' },
      signs: lump({ see: 'A round lump on the back of the right wrist. Normal skin, no punctum.', across: '2 cm across.', down: '1.5 cm the other way.', touch: 'Same temperature as the skin around it. Not tender.', press: 'Tense and slightly fluctuant. Not pulsatile.', surface: 'Smooth.', edge: 'Regular and well defined.', slip: 'The edge stays put. No slip sign.', move: 'It moves a little from side to side.', skin: 'The skin lifts off it easily. It is tethered underneath.', light: 'It glows red: it transilluminates.' }),
      moves: { resist: 'With the wrist tendons tensed, the lump hardly moves. It is attached deep to the skin, near the tendons and joint.' },
      findings: ['Smooth, tense lump', 'Transilluminates', 'Less mobile when the tendons are tensed'] }),
    c({ id: 'lumps-node', name: 'Mr Thomas', age: 64, stem: 'Mr Thomas, 64, a smoker, has found a lump in the left side of his neck. It is growing. Please examine the lump.', heartRate: 76, respRate: 16, diagnosis: 'Malignant lymph node', look: { lump: 'nodesL' },
      signs: lump({ see: 'An irregular lump on the left side of the neck, along the sternocleidomastoid. The skin is intact.', across: '3 cm across.', down: '2.5 cm the other way.', touch: 'Same temperature as the skin around it. Not tender.', press: 'Hard. Not fluctuant, not pulsatile.', surface: 'Irregular and craggy.', edge: 'Vague and irregular. It is hard to say where it ends.', slip: 'The edge stays put. No slip sign.', move: 'It does not move.', skin: 'The skin lifts off it. The lump is fixed underneath.', light: 'No glow.' }),
      moves: { resist: 'With the neck muscle tensed, part of the lump disappears. It is deep to the muscle.' },
      findings: ['Hard, craggy lump', 'Vague, irregular margins', 'Fixed to deeper tissues'] }),
  ],
};
