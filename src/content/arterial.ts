import type { PatientCase, Phrase, Station, Target } from '../types';
import { baseNotes, baseSigns, baseSounds, look, offer, press, say } from './common';

const on = (keys: string[], text: string): Record<string, string> => Object.fromEntries(keys.map((k) => [k, text]));
const LEGS: Target[] = ['legs', 'shinR', 'shinL'];
const FEET: Target[] = ['feet', 'toesR', 'toesL', 'bigToeR', 'bigToeL', 'heelR', 'heelL', 'soleR', 'soleL'];
/** Where the wounds are in these cases, and their other side. Not the big toe: that is for capillary refill. */
const WOUND: Target[] = ['heelR', 'heelL', 'soleR', 'soleL', 'toesR', 'toesL', 'shinR', 'shinL', 'ankleR', 'ankleL'];
const lookLegs = LEGS.map((t) => `look:${t}`);
const lookFeet = FEET.map((t) => `look:${t}`);
const PULSES = { femoral: 'femoral', popliteal: 'popliteal', postTibial: 'posterior tibial', dorsalis: 'dorsalis pedis' } as const;
const pulse = (sides: ('R' | 'L')[], which: (keyof typeof PULSES)[], felt: boolean): Record<string, string> =>
  Object.fromEntries(sides.flatMap((s) => which.map((w) => [`hand:${w}${s}`, felt ? `The ${PULSES[w]} pulse is easy to feel.` : `No ${PULSES[w]} pulse.`])));
const all = Object.keys(PULSES) as (keyof typeof PULSES)[];

const signs: Record<string, string> = {
  ...baseSigns,
  ...on(lookLegs, 'Good colour, hair on both shins. No scars or staining.'),
  ...on(lookFeet, 'Pink. Healthy nails. Web spaces and heels are clear.'),
  ...on(['hand:bigToeR', 'hand:bigToeL'], 'The colour is back within 2 seconds.'),
  ...on(WOUND.map((t) => `hand:${t}`), 'Warm. Not tender.'),
  ...on(WOUND.map((t) => `cotton:${t}`), 'He feels it.'),
  ...pulse(['R', 'L'], all, true),
};
const c = (p: Omit<PatientCase, 'signs' | 'sounds' | 'notes'> & Partial<PatientCase>): PatientCase => ({
  ...p, signs: { ...signs, ...p.signs }, sounds: { ...baseSounds, ...p.sounds }, notes: { ...baseNotes, ...p.notes },
  moves: { legsUp: "Both feet stay pink all the way to 90 degrees: Buerger's test is negative.", legsDown: 'Both feet keep their colour. No reactive hyperaemia.', ...p.moves },
});

export const ARTERIAL_PHRASES: Phrase[] = [
  { id: 'offerUpperPulses', category: 'Offer', text: 'Examine the carotid and upper limb pulses', reply: 'Examiner: "Noted. Carry on."' },
  { id: 'offerAAA', category: 'Offer', text: 'Examine the abdomen for an abdominal aortic aneurysm', reply: 'Examiner: "No pulsatile mass. Carry on."' },
  { id: 'offerBruits', category: 'Offer', text: 'Auscultate the heart, and listen for visceral and peripheral bruits', reply: 'Examiner: "Noted. Carry on."' },
];

export const arterial: Station & { fairOffers: string[] } = {
  id: 'arterial', group: 'surgical', short: 'Arterial', kit: ['look', 'hand', 'percuss', 'diaphragm', 'move', 'hammer', 'cotton', 'tourniquet'], startPose: 'semi', exposure: 'legs',
  swipe: { prompt: 'To complete my examination, I would like to...' }, fairOffers: ['offerPulses', 'offerAbdoMass', 'offerArterial', 'offerVenousDoppler', 'offerFundoscopy', 'offerRadioFemoral', 'offerUrine', 'offerVitals'],
  title: 'Vascular: arterial', tagline: '15 steps. Eight pulses, one very long hallway of leg.', parMs: 5 * 60_000,
  sections: ['Set up', 'Look and feel', 'Pulses', "Buerger's test", 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Wash your hands (water and soap/alcohol rub)', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduce yourself to the patient and explain what you are about to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Expose the entire lower limbs of the patient. Position the patient supine on the couch', need: [{ target: 'gown', tool: 'hand' }, { becomes: 'supine' }], after: ['intro'], nudge: 'Look at the gown and the bed.', tip: 'Both legs bare to the hip, bed flat.' },

    { id: 'inspect', no: '4', section: 1, critical: true, label: 'Inspect bilateral lower limbs: pallor, duskiness, mottling, fixed staining and gangrene; open wounds, ulcers, ascending cellulitis; atrophic skin and nail changes, diabetic dermopathy; previous scars and amputation wounds; the web spaces between the toes and the heel', need: [look(LEGS), look(FEET, { view: 'feet' })], after: ['expose'], nudge: 'Look at all of it, especially the parts he never sees.', tip: 'Both legs first, then get close to the feet: between the toes and behind the heels.' },
    { id: 'capRefill', no: '5', section: 1, critical: true, label: 'Check capillary refill time, comparing between both sides', need: [press(['bigToeR', 'bigToeL'], 1000)], pairs: [['bigToeR', 'bigToeL']], after: ['expose'], nudge: 'Squeeze the colour out and see how fast it returns.', tip: 'Press one big toe, let go and count, then the other. More than 2 seconds is slow.' },
    { id: 'temperature', no: '6', section: 1, label: 'Feel for coolness of the lower limbs bilaterally. Compare between both sides', need: [press(['shinR', 'shinL'], 400), press(['toesR', 'toesL'], 400)], pairs: [['shinR', 'shinL'], ['toesR', 'toesL']], after: ['expose'], nudge: 'Your hand is a thermometer.', tip: 'Back of your hand: shin against shin, then toes against toes.' },
    { id: 'wound', no: '7', section: 1, critical: true, label: 'If there are any wounds, ulcers or gangrene, describe its location and appearance. Palpate around it for sensation, tenderness, warmth, bogginess and examine for presence of discharge/pus', need: [look([...FEET, ...LEGS]), press(WOUND), { tool: 'cotton', target: WOUND }], after: ['inspect'], nudge: 'Go back to anything that did not look right.', tip: 'Look at the wound again, press gently around it, then test light touch with cotton wool beside it.' },

    { id: 'pulsesR', no: '8', section: 2, critical: true, label: 'Palpate for right femoral, popliteal, posterior tibial and dorsalis pedis pulses', need: [press('femoralR'), press('poplitealR'), press('postTibialR'), press('dorsalisR')], after: ['expose'], nudge: 'Four on this side.', tip: 'Groin, behind the bent knee, behind the medial malleolus, then the top of the foot.' },
    { id: 'pulsesL', no: '9', section: 2, critical: true, label: 'Palpate for left femoral, popliteal, posterior tibial and dorsalis pedis pulses', need: [press('femoralL'), press('poplitealL'), press('postTibialL'), press('dorsalisL')], after: ['expose'], nudge: 'And four on the other.', tip: 'Same four on the left. The highest missing pulse tells you the level of the block.' },

    { id: 'buerger', no: '10', section: 3, critical: true, label: "Perform the Buerger's test. Elevate the limb(s), check for elevation pallor and describe Buerger's angle. Place the limb(s) over the edge of the bed and examine for reactive hyperemia", need: [look([...LEGS, ...FEET], { act: 'legsUp' }), look([...LEGS, ...FEET], { act: 'legsDown' })], after: ['expose'], nudge: 'Use gravity, twice.', tip: 'Lift the legs and watch for pallor. The angle where the foot goes pale is Buerger\'s angle. Then hang them over the edge and watch for a dusky red flush.' },

    offer('neuro', '11', 4, 'offerNeuro', 'Offer to perform a full neurological exam of the lower limbs'),
    offer('upperPulses', '12', 4, 'offerUpperPulses', 'Offer to examine the carotid and upper limb pulses'),
    offer('aaa', '13', 4, 'offerAAA', 'Offer to examine the abdomen for abdominal aortic aneurysm'),
    offer('bruits', '14', 4, 'offerBruits', 'Offer to auscultate the heart and for visceral and peripheral bruit'),
    offer('abpi', '15', 4, 'offerABPI', 'Offer to use doppler to check for pulses and measure the ankle-brachial pressure index (ABPI)'),
  ],
  findingPool: ['Painful ulcer on the right heel', 'Painless ulcer under the left forefoot', 'Dry gangrene of the left toes', 'Spreading redness with pus', 'Shin spots of diabetic dermopathy', 'Slow capillary refill', 'Normal capillary refill', 'Right foot cooler than the left', 'Both feet cool', 'Reduced light touch around the ulcer', 'All lower limb pulses palpable', 'Right femoral pulse present, no pulses below it', 'No femoral pulse on either side', "Buerger's test positive", "Buerger's test negative"],
  diagnosisPool: ['Limb-threatening ischaemia from right femoropopliteal disease', 'Aortoiliac occlusive disease with gangrene', 'Neuropathic diabetic foot ulcer with intact pulses', 'Normal arterial examination', 'Acute arterial embolism', 'Venous ulcer'],
  cases: [
    c({ id: 'arterial-femoropopliteal', name: 'Mr Chua', age: 69, stem: 'Mr Chua, 69, smokes a pack a day and hangs his right foot out of bed at night to ease the pain. Please examine the arterial system of his lower limbs.', heartRate: 80, respRate: 16, diagnosis: 'Limb-threatening ischaemia from right femoropopliteal disease', tender: 'heelR', look: { ulcer: true, paleFoot: true },
      signs: { ...on(lookLegs, 'The right shin is shiny and hairless. The left looks healthy.'), ...on(lookFeet, 'The right foot is pale, with a small punched-out ulcer on the heel. Its base is grey and dry. The left foot is pink.'),
        'hand:bigToeR': 'The colour takes 5 seconds to come back.', 'hand:toesR': 'Cooler than the left.', 'hand:shinR': 'Cooler than the left.', 'hand:heelR': 'Tender around the ulcer. Cool, not boggy, no pus.',
        ...pulse(['R'], ['popliteal', 'postTibial', 'dorsalis'], false) },
      moves: { legsUp: 'The right foot goes white at about 25 degrees. The left stays pink.', legsDown: 'The right foot turns dusky red: reactive hyperaemia. The left does not change.' },
      findings: ['Painful ulcer on the right heel', 'Slow capillary refill', 'Right foot cooler than the left', 'Right femoral pulse present, no pulses below it', "Buerger's test positive"] }),
    c({ id: 'arterial-aortoiliac', name: 'Mr Fernandez', age: 61, stem: 'Mr Fernandez, 61, gets pain in both buttocks after one bus stop, and two of his toes have turned black. Please examine the arterial system of his lower limbs.', heartRate: 84, respRate: 16, diagnosis: 'Aortoiliac occlusive disease with gangrene', look: { ulcer: true, paleFoot: true },
      signs: { ...on(lookLegs, 'Both legs are pale, thin and hairless. No scars.'), ...on(lookFeet, 'Two black, dry, shrivelled toes on the left, with a clear edge. Both feet are pale.'),
        'hand:bigToeR': 'The colour takes 4 seconds to come back.', 'hand:bigToeL': 'The colour takes 6 seconds to come back.', ...on(['hand:toesR', 'hand:shinR', 'hand:shinL'], 'Cool, the same as the other side.'), 'hand:toesL': 'Cool, the same as the other side. The black toes are dry. Not boggy, no pus.', 'cotton:toesL': 'No feeling in the black toes. He feels it on the skin beside them.',
        ...pulse(['R', 'L'], all, false) },
      moves: { legsUp: 'Both feet go white at about 25 degrees.', legsDown: 'Both feet slowly turn dusky red: reactive hyperaemia.' },
      findings: ['Dry gangrene of the left toes', 'Slow capillary refill', 'Both feet cool', 'No femoral pulse on either side', "Buerger's test positive"] }),
    c({ id: 'arterial-neuropathic', name: 'Mr Hashim', age: 58, stem: 'Mr Hashim, 58, has had diabetes for 20 years. He found a wound under his foot only because his sock was wet. Please examine the arterial system of his lower limbs.', heartRate: 76, respRate: 14, diagnosis: 'Neuropathic diabetic foot ulcer with intact pulses', look: { ulcer: true }, replies: { askNumb: 'Both feet have been numb for years.' },
      signs: { ...on(lookLegs, 'Small brown, scarred spots over both shins: diabetic dermopathy.'), ...on(lookFeet, 'A round, punched-out ulcer under the ball of the left foot, ringed by callus. The base is red. Both feet are pink.'),
        'hand:soleL': 'Not tender, even at the edge. Warm like the rest of the foot. Not boggy, clear fluid only.', 'cotton:soleL': 'He does not feel the cotton around the ulcer.', 'cotton:soleR': 'He only just feels it.' },
      findings: ['Painless ulcer under the left forefoot', 'Shin spots of diabetic dermopathy', 'Reduced light touch around the ulcer', 'Normal capillary refill', 'All lower limb pulses palpable', "Buerger's test negative"] }),
    c({ id: 'arterial-normal', name: 'Mr Low', age: 40, stem: 'Mr Low, 40, scraped his left shin at badminton last week and wants his circulation checked. Please examine the arterial system of his lower limbs.', heartRate: 66, respRate: 14, diagnosis: 'Normal arterial examination',
      signs: { ...on(lookLegs, 'A clean, scabbed graze on the left shin. The rest of the skin is healthy.'), 'hand:shinL': 'Warm. A little sore at the graze. Not boggy, no pus.' },
      findings: ['Normal capillary refill', 'All lower limb pulses palpable', "Buerger's test negative"] }),
  ],
};
