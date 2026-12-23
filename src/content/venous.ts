import type { PatientCase, Phrase, Station, Target } from '../types';
import { baseNotes, baseSigns, baseSounds, look, offer, press, say, tapOn } from './common';

const on = (keys: string[], text: string): Record<string, string> => Object.fromEntries(keys.map((k) => [k, text]));
const LEGS: Target[] = ['legs', 'shinR', 'shinL', 'gsvR', 'gsvL', 'ssvR', 'ssvL'];
const FEET: Target[] = ['feet', 'toesR', 'toesL', 'bigToeR', 'bigToeL', 'heelR', 'heelL', 'ankleR', 'ankleL'];
const VEINS: Target[] = ['gsvR', 'gsvL', 'ssvR', 'ssvL'];
const SFJ: Target[] = ['sfjR', 'sfjL'];
const SPJ: Target[] = ['poplitealR', 'poplitealL'];
const THIGH: Target[] = ['gsvR', 'gsvL', 'kneeR', 'kneeL'];
const up = { pose: 'standing' as const };
const lookLegs = ['look:legs', 'look:shinR', 'look:shinL'];
const lookFeet = FEET.map((t) => `look:${t}`);
/** Look and feel along one vein. */
const vein = (t: string, seen: string, felt = seen) => ({ [`look:${t}`]: seen, [`hand:${t}`]: felt });

const signs: Record<string, string> = {
  ...baseSigns,
  ...on(lookLegs, 'Healthy skin. No swelling, ulcers or scars.'),
  ...on(lookFeet, 'Web spaces and heels are clear. No swelling.'),
  ...vein('gsvR', 'No varicosities along the great saphenous vein.', 'Nothing dilated here. Not tender.'), ...vein('gsvL', 'No varicosities along the great saphenous vein.', 'Nothing dilated here. Not tender.'),
  ...vein('ssvR', 'No varicosities along the short saphenous vein.', 'Nothing dilated here. Not tender.'), ...vein('ssvL', 'No varicosities along the short saphenous vein.', 'Nothing dilated here. Not tender.'),
  ...on(SFJ.map((t) => `hand:${t}`), 'No lump here. No impulse when he coughs.'),
  ...on([...SFJ, ...SPJ].map((t) => `percuss:${t}`), 'You tap, and nothing travels down the leg.'),
  ...on(SFJ.map((t) => `tourniquet:${t}`), 'The leg is up and drained, and the tourniquet is snug at the groin.'),
  ...on(SFJ.map((t) => `tourniquet:${t}@standing`), 'There are no varicose veins on this leg to fill. Test the other one.'),
  ...on(THIGH.map((t) => `tourniquet:${t}`), 'Snug around the thigh. The superficial veins are closed off.'),
};
const c = (p: Omit<PatientCase, 'signs' | 'sounds' | 'notes'> & Partial<PatientCase>): PatientCase => ({
  ...p, signs: { ...signs, ...p.signs }, sounds: { ...baseSounds, ...p.sounds }, notes: { ...baseNotes, ...p.notes },
  moves: { cough: 'No swelling appears at the groin.', legsUp: 'The superficial veins drain and flatten.', ...p.moves },
});

export const VENOUS_PHRASES: Phrase[] = [
  { id: 'offerArterial', category: 'Offer', text: 'Do a full arterial examination of the lower limbs', reply: 'Examiner: "Pulses are present. Carry on."' },
  { id: 'offerAbdoMass', category: 'Offer', text: 'Examine the abdomen for a mass blocking venous return', reply: 'Examiner: "No mass. Carry on."' },
  { id: 'offerVenousDoppler', category: 'Offer', text: 'Suggest a Doppler ultrasound of the venous system', reply: 'Examiner: "Good idea. Carry on."' },
];

export const venous: Station & { fairOffers: string[] } = {
  id: 'venous', group: 'surgical', short: 'Venous', kit: ['look', 'hand', 'percuss', 'diaphragm', 'move', 'hammer', 'torch', 'tourniquet'], startPose: 'supine', exposure: 'legs',
  swipe: { prompt: 'To complete my examination, I would like to...' }, fairOffers: ['offerAAA', 'offerABPI', 'offerPulses', 'offerUpperPulses', 'offerPR', 'offerBruits', 'offerVitals'],
  title: 'Vascular: venous', tagline: '13 steps. Up, down, up again. Bring a tourniquet.', parMs: 5 * 60_000,
  sections: ['Set up', 'Look and feel', 'Special tests', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Wash your hands (water and soap/alcohol rub)', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduce yourself to the patient and explain what you are about to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: "Expose the patient's entire lower limbs and stand the patient up", need: [{ target: 'gown', tool: 'hand' }, { becomes: 'standing' }], alt: [[{ target: 'gown', tool: 'hand' }, say('standUp')]], after: ['intro'], nudge: 'Veins fill when gravity helps.', tip: 'Both legs bare to the hip, then stand him up so the veins fill.' },

    { id: 'inspect', no: '4', section: 1, critical: true, label: 'Inspect bilateral lower limbs, between toes and behind heels: skin changes (venous eczema) and pedal edema; telangiectasia, spider veins and varicosities; lipodermatosclerosis and atrophe blanche; ulcers and evidence of thrombophlebitis; scars over the limb and groin that may suggest previous intervention', need: [look(LEGS, { ...up, view: ['front', 'legs', 'side', 'foot'] }), look(LEGS, { ...up, view: 'behind' }), look(FEET, up)], after: ['expose'], nudge: 'Walk all the way round him.', tip: 'Front of the legs, then from behind, then close on the feet. The skin above the medial malleolus takes the most damage.' },
    { id: 'course', no: '5', section: 1, critical: true, label: 'Examine over the course and distribution of the great saphenous vein and short saphenous vein for varicosities', need: VEINS.map((t) => ({ tool: ['look' as const, 'hand' as const], target: t, gesture: 'hold' as const, minMs: 500, ...up })), after: ['expose'], nudge: 'Two named veins, two legs.', tip: 'Great saphenous: medial leg up to the groin. Short saphenous: back of the calf to behind the knee. Both legs.' },
    { id: 'complications', no: '6', section: 1, label: 'Examine varicosities for complications: tenderness (thrombophlebitis), firmness and non-compressibility (thrombosis) and bleeding', need: [press(VEINS, 800, up)], after: ['expose'], nudge: 'Do the veins squash the way they should?', tip: 'Press along the varicosities, gently. Tender, firm or will not empty? Any bleeding point?' },
    { id: 'sfj', no: '7', section: 1, critical: true, label: 'Palpate over the saphenofemoral junction (2FB lateral and inferior to the pubic tubercle) for a saphena varix. A cough impulse may be present', need: [press('sfjR', 600, { ...up, act: 'cough' }), press('sfjL', 600, { ...up, act: 'cough' })], after: ['expose'], nudge: 'Find where the long vein dives deep, and ask for a cough.', tip: 'Ask him to cough, then keep your fingers two fingerbreadths lateral and inferior to the pubic tubercle. Both sides.' },

    { id: 'tapTest', no: '8', section: 2, label: 'Perform tap test to confirm venous incompetency', need: [tapOn(SFJ, up), tapOn(SPJ, up)], after: ['expose'], nudge: 'Good valves stop a ripple.', tip: 'Rest one hand on the varicosity and tap the junction above it: groin for the great saphenous, behind the knee for the short. An impulse going down means the valves leak.' },
    { id: 'trendelenburg', no: '9', section: 2, critical: true, label: 'Assess SFJ incompetency using the Trendelenburg test. Perforator incompetence can be further assessed with the triple tourniquet test', need: [{ tool: 'tourniquet', target: SFJ, act: 'legsUp' }, { tool: 'tourniquet', target: SFJ, ...up }], after: ['expose'], nudge: 'Empty the veins, block the top, then stand him up.', tip: 'Lie him flat, lift the leg to drain the veins and tie the tourniquet at the groin. Stand him up, watch, then release it. Veins that fill only on release mean the saphenofemoral junction leaks.' },
    { id: 'perthes', no: '10', section: 2, label: "Perform Perthe's test to examine the deep venous system for thrombosis/incompetence", need: [{ tool: 'tourniquet', target: THIGH, ...up }, look(LEGS, { act: 'tiptoe' })], after: ['expose'], nudge: 'If the surface veins are shut, can the deep ones cope?', tip: 'Standing, tourniquet round the thigh, ten tiptoes. Veins that swell, or a bursting pain, suggest the deep veins are blocked.' },

    offer('arterialExam', '11', 3, 'offerArterial', 'Offer to perform a full arterial examination to assess for concomitant arterial disease'),
    offer('abdoMass', '12', 3, 'offerAbdoMass', 'Offer to examine the abdomen for abdominal masses that may impair lower limb venous return'),
    offer('doppler', '13', 3, 'offerVenousDoppler', 'Suggest using Doppler ultrasound of the venous system for further evaluation'),
  ],
  findingPool: ['Varicosities along the right great saphenous vein', 'Varicosities along the left short saphenous vein', 'Varicosities along the left great saphenous vein', 'Spider veins only', 'Saphena varix with a cough impulse', 'Tap impulse from the groin to the great saphenous vein', 'Tap impulse from behind the knee to the short saphenous vein', 'Groin tourniquet stops the veins filling', 'Veins fill with the groin tourniquet still on', 'Tender, firm cord along the vein', 'Lipodermatosclerosis', 'Ulcer above the left medial malleolus', 'Pitting oedema', "Veins empty during Perthes' test", "Veins swell during Perthes' test", 'Scar in the groin'],
  diagnosisPool: ['Great saphenous varicose veins with an incompetent saphenofemoral junction', 'Short saphenous varicose veins with superficial thrombophlebitis', 'Post-thrombotic syndrome with deep vein obstruction', 'Spider veins without venous incompetence', 'Lymphoedema', 'Recurrent varicose veins after surgery'],
  cases: [
    c({ id: 'venous-gsv', name: 'Mr Raju', age: 54, stem: 'Mr Raju, 54, has stood behind a prata counter for thirty years. His right leg aches by evening. Please examine the venous system of his lower limbs.', heartRate: 74, respRate: 14, diagnosis: 'Great saphenous varicose veins with an incompetent saphenofemoral junction', look: { varicose: true },
      signs: { ...on(lookLegs, 'Ropey, winding veins down the inner right leg. No skin damage, ulcers or scars.'), ...vein('gsvR', 'Tortuous varicosities from the thigh to the medial calf.', 'Soft varicosities that empty when you press. Not tender, no bleeding.'),
        'hand:sfjR': 'A soft lump that empties when pressed. It kicks against your fingers when he coughs: a saphena varix.', 'percuss:sfjR': 'The tap travels down to your hand on the great saphenous vein.',
        'tourniquet:sfjR@standing': 'The veins stay empty while the tourniquet is on. Let go, and they fill from above at once.' },
      moves: { cough: 'A small swelling jumps at the right groin.', tiptoe: 'The veins empty as his calf pumps. No pain.' },
      findings: ['Varicosities along the right great saphenous vein', 'Saphena varix with a cough impulse', 'Tap impulse from the groin to the great saphenous vein', 'Groin tourniquet stops the veins filling', "Veins empty during Perthes' test"] }),
    c({ id: 'venous-ssv', name: 'Mr Heng', age: 47, stem: 'Mr Heng, 47, has lumpy veins behind his left calf. One has been sore since a long flight. Please examine the venous system of his lower limbs.', heartRate: 72, respRate: 14, diagnosis: 'Short saphenous varicose veins with superficial thrombophlebitis', look: { varicose: true }, tender: 'ssvL',
      signs: { ...on(lookLegs, 'Winding veins at the back of the left calf, with a red streak over one of them. No ulcers or scars.'), ...vein('ssvL', 'Varicosities up the back of the calf to behind the knee. One is red.', 'One segment is a firm, tender cord that will not compress. The rest are soft. No bleeding.'),
        'percuss:poplitealL': 'The tap travels down to your hand on the short saphenous vein.',
        'tourniquet:sfjL@standing': 'The calf veins fill straight away with the tourniquet still on. The leak is below the groin.' },
      moves: { tiptoe: 'The veins empty as his calf pumps.' },
      findings: ['Varicosities along the left short saphenous vein', 'Tender, firm cord along the vein', 'Tap impulse from behind the knee to the short saphenous vein', 'Veins fill with the groin tourniquet still on', "Veins empty during Perthes' test"] }),
    c({ id: 'venous-postthrombotic', name: 'Mr Osman', age: 63, stem: 'Mr Osman, 63, had a clot in his left leg five years ago. Now it swells every day and has a wound that will not close. Please examine the venous system of his lower limbs.', heartRate: 78, respRate: 16, diagnosis: 'Post-thrombotic syndrome with deep vein obstruction', look: { varicose: true, ulcer: true, oedema: true },
      signs: { ...on(lookLegs, 'The left calf is swollen. Above the ankle the skin is brown, hard and tight: lipodermatosclerosis.'), ...on(lookFeet, 'A shallow, sloping ulcer above the left medial malleolus. The left ankle is swollen. Web spaces and heels are clear.'),
        ...vein('gsvL', 'Varicosities along the inner thigh and calf.', 'Soft varicosities. Your fingers leave a pit in the skin beside them. Not tender, no bleeding.'), 'hand:shinL': 'Your finger leaves a pit.',
        'percuss:sfjL': 'The tap travels down to your hand on the great saphenous vein.', 'tourniquet:sfjL@standing': 'The veins fill straight away with the tourniquet still on. Blood is coming through leaky perforators.' },
      moves: { tiptoe: 'The veins swell instead of emptying, and he says his calf feels ready to burst.' },
      findings: ['Varicosities along the left great saphenous vein', 'Lipodermatosclerosis', 'Ulcer above the left medial malleolus', 'Pitting oedema', 'Tap impulse from the groin to the great saphenous vein', 'Veins fill with the groin tourniquet still on', "Veins swell during Perthes' test"] }),
    c({ id: 'venous-spider', name: 'Mr Yap', age: 36, stem: 'Mr Yap, 36, does not like the look of his legs in shorts. Please examine the venous system of his lower limbs.', heartRate: 64, respRate: 14, diagnosis: 'Spider veins without venous incompetence',
      signs: { ...on(lookLegs, 'Fine red and blue spider veins on both thighs. No varicose veins, swelling, ulcers or scars.'), ...on(SFJ.map((t) => `tourniquet:${t}@standing`), 'No varicose veins fill, with the tourniquet on or off.') },
      moves: { tiptoe: 'Nothing swells. No pain.' },
      findings: ['Spider veins only'] }),
  ],
};
