import type { PatientCase, Phrase, Station, Target } from '../types';
import { baseNotes, baseSigns, baseSounds, listen, look, press, PULSE_MS, say, tapOn } from './common';

/** The same text on several keys. */
const on = (keys: string[], text: string): Record<string, string> => Object.fromEntries(keys.map((k) => [k, text]));
const NECK: Target[] = ['neck', 'thyroidMid', 'thyroidR', 'thyroidL'];
const GLAND: Target[] = ['thyroidMid', 'thyroidR', 'thyroidL'];
const LEGS: Target[] = ['legs', 'shinR', 'shinL'];
const EYES: Target[] = ['eyes', 'eyeR', 'eyeL'];
const lookNeck = NECK.map((t) => `look:${t}`);
const lookLegs = LEGS.map((t) => `look:${t}`);
const lookEyes = EYES.map((t) => `look:${t}`);
const bothWrists = ['hand:wristR', 'hand:wristL'];
const bothPalms = ['hand:palmR', 'hand:palmL'];

const signs: Record<string, string> = {
  ...baseSigns,
  'look:face': 'Average build. His voice is clear.',
  'look:chest': 'Average build. Skin looks normal.',
  ...on(['look:hands', 'look:hands!hold'], 'No clubbing, no nail changes.'),
  ...on(lookEyes, 'No proptosis, lid retraction or chemosis.'),
  ...on(lookLegs, 'Normal skin over the shins.'),
  ...on(bothPalms, 'Warm and dry.'),
  'hand:nodesR': 'No enlarged nodes.', 'hand:nodesL': 'No enlarged nodes.',
  'hand:shinR': 'No pitting.', 'hand:shinL': 'No pitting.',
};
const c = (p: Omit<PatientCase, 'signs' | 'sounds' | 'notes'> & Partial<PatientCase>): PatientCase => ({
  ...p,
  signs: { ...signs, ...p.signs },
  sounds: { ...baseSounds, thyroidR: 'silence', thyroidL: 'silence', thyroidMid: 'silence', ...p.sounds },
  notes: { ...baseNotes, sternum: 'resonant', ...p.notes },
  moves: {
    swallow: 'The swelling rises as he swallows.',
    tongue: 'The swelling stays put when the tongue comes out.',
    armsUp: 'Arms up for a minute. His face does not change colour.',
    finelyTremor: 'The fingers are still.',
    armsForward: 'The fingers are still.',
    followFinger: 'The lids keep up with the eyes. Full movement, no double vision.',
    ...p.moves,
  },
});

export const THYROID_PHRASES: Phrase[] = [
  { id: 'armsOutTremor', category: 'Instruct', text: 'Arms straight out, palms down, fingers spread', reply: 'Ready for a manicure.', act: 'finelyTremor', stations: ['medical'] },
];

export const thyroid: Station = {
  id: 'thyroid', group: 'medical', short: 'Thyroid', kit: ['look', 'hand', 'percuss', 'diaphragm', 'bell', 'move', 'hammer', 'torch'], startPose: 'semi', exposure: 'gown',
  title: 'Thyroid', tagline: '26 steps. A small gland with opinions about everything.', parMs: 6 * 60_000,
  sections: ['Set up', 'Look at the neck', 'Feel the neck', 'Hands and arms', 'Eyes, bruit, legs', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Washes hands', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduces himself/herself and explains what he/she is going to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Positions patient sitting upright. Ensures adequate exposure (entire neck area visible)', need: [{ target: 'gown', tool: 'hand' }, { becomes: 'sitEdge' }], after: ['intro'], nudge: 'Look at the gown and how he is sitting.', tip: 'Sit him upright with space behind him, and clear the whole neck.' },
    { id: 'general', no: '4', section: 0, label: 'General inspection: body habitus, skin quality, eye signs, quality of voice', need: [look('face'), look(['chest', 'abdomen'])], after: ['expose'], nudge: 'Take in the whole man first.', tip: 'Look at his build, skin and eyes, and listen to his voice when he answers you.' },

    { id: 'inspect', no: '5', section: 1, critical: true, label: 'Thyroid inspection (from the front & side): swellings/nodules, scars, pulsations', need: [look(NECK, { view: 'front' }), look(NECK, { view: 'side' })], after: ['expose'], nudge: 'One angle is not enough.', tip: 'Look at the neck from the front, then from the side.' },
    { id: 'swallowLook', no: '6', section: 1, critical: true, label: 'Inspects for movement of any swelling/nodules with swallowing (prepares cup of water)', need: [look(NECK, { act: 'swallow' })], after: ['expose'], nudge: 'He may be thirsty.', tip: 'Ask him to sip, hold it, then swallow while you watch the neck. A thyroid swelling moves up.' },
    { id: 'tongueLook', no: '7', section: 1, label: 'Inspects for thyroglossal cyst: movement of swelling/nodules on protrusion of tongue', need: [look(NECK, { act: 'tongue' })], after: ['expose'], nudge: 'One kind of cyst is tied to the tongue.', tip: 'Ask him to stick out his tongue and watch the neck. A thyroglossal cyst moves up.' },

    { id: 'askPain', no: '8', section: 2, critical: true, label: 'Asks for pain over the neck/thyroid prior to beginning palpation', need: [say('askPain')], after: ['intro'], nudge: 'Ask before you press.', tip: 'Ask about pain before your hands reach the neck.' },
    { id: 'palpate', no: '9', section: 2, critical: true, label: 'Palpates thyroid gland/nodule from the back: symmetry, consistency, mobility, tenderness', need: [press('thyroidR', 600, { view: 'behind' }), press('thyroidMid', 600, { view: 'behind' }), press('thyroidL', 600, { view: 'behind' })], after: ['askPain', 'expose'], nudge: 'Change where you are standing.', tip: 'Stand behind him, neck slightly flexed. Feel both lobes and the isthmus.' },
    { id: 'swallowFeel', no: '10', section: 2, label: 'Palpates for movement with swallowing (if swelling/nodule present)', need: [press(GLAND, 600, { act: 'swallow' })], after: ['askPain', 'expose'], nudge: 'Your eyes have seen it move. Your fingers have not.', tip: 'Keep your fingers on the gland while he swallows.' },
    { id: 'retrosternal', no: '11', section: 2, label: 'Percusses for retrosternal extension (if swelling/nodule present)', need: [tapOn('sternum')], after: ['expose'], nudge: 'How far down does it go?', tip: 'Percuss over the upper sternum. Dullness suggests the goitre goes behind it.' },
    { id: 'trachea', no: '12', section: 2, label: 'Palpates for the position of the trachea (if swelling/nodule present)', need: [press('trachea')], after: ['askPain', 'expose'], nudge: 'A big lobe can push things aside.', tip: 'One finger in the suprasternal notch. Is the trachea central?' },
    { id: 'pemberton', no: '13', section: 2, label: "Assesses for Pemberton's sign (if swelling/nodule present)", need: [look('face', { act: 'armsUp', minMs: 1500 })], after: ['expose'], nudge: 'Crowd the thoracic inlet and see what happens.', tip: 'Both arms up beside the head for about a minute. Watch his face for congestion, cyanosis or distress.' },
    { id: 'nodes', no: '14', section: 2, critical: true, label: 'Palpates for cervical lymph nodes', need: [press('nodesR'), press('nodesL')], after: ['askPain', 'expose'], nudge: 'What else lives in the neck?', tip: 'Work through the node groups on both sides of the neck.' },

    { id: 'tremor', no: '15', section: 3, critical: true, label: 'Examines upper limbs for tremors', need: [look('hands', { act: ['finelyTremor', 'armsForward'] })], nudge: 'Ask his hands to hold still.', tip: 'Arms out, palms down, fingers spread, then look. A sheet of paper on the hands makes a fine tremor obvious.' },
    { id: 'hands', no: '16', section: 3, label: 'Examines hands for thyroid acropachy, nail changes/onycholysis, sweaty palms/dry skin', need: [look('hands'), press(['palmR', 'palmL'], 500)], nudge: 'Look at the hands, then feel them.', tip: 'Look for clubbing and lifted nails, then feel a palm: sweaty or dry?' },
    { id: 'pulse', no: '17', section: 3, critical: true, label: 'Palpates radial pulse: tachycardia, atrial fibrillation', need: [press(['wristR', 'wristL'], PULSE_MS)], nudge: 'Something at the wrist needs time.', tip: 'Hold the wrist until the clock reads 30 seconds. Fast? Irregular?' },
    { id: 'collapsing', no: '18', section: 3, label: 'Examines for collapsing pulse', need: [{ tool: 'hand', target: ['wristR', 'wristL'], gesture: 'drag', dir: 'up' }], nudge: 'The arm does not have to stay down.', tip: 'Hold the wrist and lift the arm: drag upwards.' },
    { id: 'biceps', no: '19', section: 3, label: 'Tests biceps tendon reflex on both sides', need: [{ tool: 'hammer', target: ['bicepsR', 'bicepsL'] }], pairs: [['bicepsR', 'bicepsL']], nudge: 'You brought a hammer.', tip: 'Tap one biceps tendon, then the other straight after. Brisk in hyperthyroidism, slow to relax in hypothyroidism.' },
    { id: 'shoulders', no: '20', section: 3, label: 'Tests power at shoulders on both sides (abduction)', need: [{ tool: 'hand', target: ['shoulderR', 'shoulderL'], gesture: 'wiggle', act: 'resist' }], pairs: [['shoulderR', 'shoulderL']], after: ['askPain'], nudge: 'Thyroid disease can weaken the big muscles near the trunk.', tip: 'Ask him to push against you, then test abduction at each shoulder, one after the other.' },

    { id: 'eyes', no: '21', section: 4, critical: true, label: 'Inspects for proptosis/exophthalmos, lid retraction and chemosis', need: [look(EYES)], nudge: 'Look him in the eye.', tip: 'White above the iris means lid retraction. For proptosis, also look from the side and from above.' },
    { id: 'lidLag', no: '22', section: 4, critical: true, label: 'Assesses eyes for lid lag & ophthalmoplegia (eyes to follow H-movement)', need: [say('followFinger'), { tool: 'hand', gesture: ['drag', 'link'], through: ['fieldUR', 'fieldUL', 'fieldLR', 'fieldLL'] }], nudge: 'Now make the eyes work.', tip: 'Head still. Draw an H slowly through all four corners. Watch the lids on the way down and ask about double vision.' },
    { id: 'bruit', no: '23', section: 4, critical: true, label: 'Auscultates for thyroid bruit', need: [listen('thyroidR', { tool: ['diaphragm', 'bell'] }), listen('thyroidL', { tool: ['diaphragm', 'bell'] })], after: ['expose'], nudge: 'A busy gland makes noise.', tip: 'Listen over both lobes while he holds his breath.' },
    { id: 'shins', no: '24', section: 4, label: 'Examines for pretibial myxedema and pedal oedema', need: [look(LEGS), press(['shinR', 'shinL'], 5000)], nudge: 'Follow the disease down to the legs.', tip: "Look at the shins for raised, waxy plaques (seen in Graves' disease), then press for at least five seconds." },

    { id: 'wash2', no: '25', section: 5, label: 'Washes hand after examination', need: [{ target: 'handrub' }], after: ['expose'], nudge: 'Finish the way you started.', tip: 'Hand rub again before you present.' },
    { id: 'comfort', no: '26', section: 5, label: 'Ensures patient comfort throughout examination', need: [say('comfortable')], nudge: 'How is he doing?', tip: 'Ask him. Any point in the station counts.' },
  ],
  findingPool: ['Diffuse goitre', 'Multinodular goitre, right lobe larger', 'Single hard nodule in the right lobe', 'Swelling moves on swallowing', 'Swelling moves up when the tongue comes out', 'Fine tremor', 'Sweaty palms', 'Dry, coarse skin', 'Resting tachycardia', 'Resting bradycardia', 'Irregularly irregular pulse', 'Brisk biceps reflexes', 'Slow-relaxing biceps reflexes', 'Weak shoulder abduction', 'Proptosis and lid retraction', 'Lid lag', 'Thyroid bruit', 'Pretibial myxoedema', 'Dullness over the upper sternum', 'Trachea pushed to the left', "Pemberton's sign", 'Hard cervical lymph nodes', 'Hoarse voice'],
  diagnosisPool: ["Graves' disease", 'Multinodular goitre with retrosternal extension', 'Thyroid cancer with cervical node spread', "Hashimoto's thyroiditis with hypothyroidism", 'Thyroglossal cyst', 'Subacute thyroiditis'],
  cases: [
    c({ id: 'thyroid-graves', name: 'Mr Lim', age: 34, stem: 'Mr Lim, 34, has lost 6 kg despite eating everything in the hawker centre. Please examine his thyroid gland.', heartRate: 112, respRate: 18, diagnosis: "Graves' disease",
      look: { goitre: true, proptosis: true, tremor: true }, weak: { shoulderR: 4, shoulderL: 4 }, reflexes: { bicepsR: 'brisk', bicepsL: 'brisk' },
      signs: { 'look:face': 'Thin and restless, with staring eyes. His voice is clear.', 'look:chest': 'Thin build. His skin is moist.', ...on(lookNeck, 'An even swelling across the front of the neck. No scars.'),
        'hand:thyroidR': 'Smooth, soft, evenly enlarged. Not tender. It rises when he swallows.', 'hand:thyroidL': 'Smooth, soft, evenly enlarged. Not tender. It rises when he swallows.', 'hand:thyroidMid': 'The isthmus is enlarged and smooth.',
        ...on(bothPalms, 'Warm and sweaty.'), ...on(bothWrists, 'Regular at 112.'), ...on(lookEyes, 'Both eyes bulge. White shows above the iris: proptosis with lid retraction. No chemosis.'),
        ...on(lookLegs, 'Raised, waxy plaques with an orange-peel surface over both shins.'), 'hand:shinR': 'The plaque is firm. It does not pit.', 'hand:shinL': 'The plaque is firm. It does not pit.' },
      sounds: { thyroidR: 'carotidBruit', thyroidL: 'carotidBruit' },
      moves: { finelyTremor: 'A fine, fast tremor in both hands.', armsForward: 'A fine, fast tremor in both hands.', followFinger: 'The lids lag behind as he looks down. Full movement, no double vision.' },
      findings: ['Diffuse goitre', 'Swelling moves on swallowing', 'Fine tremor', 'Sweaty palms', 'Resting tachycardia', 'Brisk biceps reflexes', 'Weak shoulder abduction', 'Proptosis and lid retraction', 'Lid lag', 'Thyroid bruit', 'Pretibial myxoedema'] }),
    c({ id: 'thyroid-mng', name: 'Mr Tan', age: 68, stem: 'Mr Tan, 68, has had a lump in his neck for years. Now his face feels full when he reaches for the top shelf. Please examine his thyroid gland.', heartRate: 76, respRate: 18, diagnosis: 'Multinodular goitre with retrosternal extension',
      look: { goitre: true },
      signs: { ...on(lookNeck, 'A lumpy swelling, bigger on his right. Its lower edge is out of sight. No scars.'),
        'hand:thyroidR': 'Large, with several firm nodules. You cannot get below it. Not tender. It rises when he swallows.', 'hand:thyroidL': 'A few small nodules. Smaller than the right. It rises when he swallows.', 'hand:thyroidMid': 'Nodular, not tender.',
        'hand:trachea': 'The trachea is pushed to his left.', ...on(bothWrists, 'Regular at 76.') },
      notes: { sternum: 'dull' },
      moves: { armsUp: "With his arms up, his face turns dusky and the neck veins fill: Pemberton's sign." },
      findings: ['Multinodular goitre, right lobe larger', 'Swelling moves on swallowing', 'Dullness over the upper sternum', 'Trachea pushed to the left', "Pemberton's sign"] }),
    c({ id: 'thyroid-cancer', name: 'Mr Nair', age: 52, stem: 'Mr Nair, 52, found a lump in his neck while shaving. His wife says his voice has changed. Please examine his thyroid gland.', heartRate: 74, respRate: 14, diagnosis: 'Thyroid cancer with cervical node spread',
      look: { lump: 'thyroidR' },
      signs: { 'look:face': 'Average build. His voice is hoarse.', ...on(lookNeck, 'One lump, right of the midline, low in the neck. No scars.'),
        'hand:thyroidR': 'One hard, irregular nodule, about 3 cm. Not tender. It rises when he swallows.', 'hand:thyroidL': 'Normal size. No nodules.', 'hand:thyroidMid': 'No nodules here.',
        'hand:nodesR': 'Two hard nodes in the right deep cervical chain.', ...on(bothWrists, 'Regular at 74.') },
      findings: ['Single hard nodule in the right lobe', 'Swelling moves on swallowing', 'Hard cervical lymph nodes', 'Hoarse voice'] }),
    c({ id: 'thyroid-hashimoto', name: 'Mr Wong', age: 57, stem: 'Mr Wong, 57, is always tired, has gained weight, and wears a jacket at the bus stop. Please examine his thyroid gland.', heartRate: 50, respRate: 12, diagnosis: "Hashimoto's thyroiditis with hypothyroidism",
      look: { goitre: true },
      signs: { 'look:face': 'Puffy face, thin outer eyebrows. He speaks slowly.', 'look:chest': 'Overweight. The skin is dry and coarse.', ...on(lookNeck, 'An even swelling across the front of the neck. No scars.'),
        'hand:thyroidR': 'Firm, rubbery and evenly enlarged. Not tender. It rises when he swallows.', 'hand:thyroidL': 'Firm, rubbery and evenly enlarged. Not tender. It rises when he swallows.', 'hand:thyroidMid': 'The isthmus is firm and enlarged.',
        ...on(['look:hands', 'look:hands!hold'], 'Dry skin. No clubbing or lifted nails.'), ...on(bothPalms, 'Cool, dry and coarse.'), ...on(bothWrists, 'Regular at 50.'),
        'hammer:bicepsR': 'It jerks, then takes its time relaxing.', 'hammer:bicepsL': 'It jerks, then takes its time relaxing.', ...on(lookLegs, 'Dry, puffy shins. No plaques.') },
      findings: ['Diffuse goitre', 'Swelling moves on swallowing', 'Dry, coarse skin', 'Resting bradycardia', 'Slow-relaxing biceps reflexes'] }),
  ],
};
