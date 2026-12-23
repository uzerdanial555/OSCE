import type { PatientCase, Phrase, Station, Target } from '../types';
import { baseNotes, baseSigns, baseSounds, look, offer, press, say } from './common';

const on = (keys: string[], text: string): Record<string, string> => Object.fromEntries(keys.map((k) => [k, text]));
const RIGHT: Target[] = ['breastRC', 'breastRUO', 'breastRUI', 'breastRLI', 'breastRLO'];
const LEFT: Target[] = ['breastLC', 'breastLUO', 'breastLUI', 'breastLLI', 'breastLLO'];
const BOTH = [...RIGHT, ...LEFT];
const AXILLA: Target[] = ['axAnt', 'axPost', 'axMed', 'axLat', 'axApex'];
const FRONT: Target[] = ['chest', ...BOTH, ...AXILLA, 'axillaR', 'axillaL'];
const lookFront = FRONT.map((t) => `look:${t}`);

const signs: Record<string, string> = {
  ...baseSigns,
  'look:face': 'The patient looks comfortable.',
  ...on(lookFront, 'Symmetrical. No scars, skin changes, visible mass or nipple changes.'),
  ...on(BOTH.map((t) => `hand:${t}`), 'Normal texture. No lump.'),
  ...on(AXILLA.map((t) => `hand:${t}`), 'No palpable nodes.'),
  'hand:axillaR': 'No palpable nodes.', 'hand:axillaL': 'No palpable nodes.',
  'hand:elbowR': 'The arm is supported and the axilla is relaxed.', 'hand:elbowL': 'The arm is supported and the axilla is relaxed.',
};
const c = (p: Omit<PatientCase, 'signs' | 'sounds' | 'notes'> & Partial<PatientCase>): PatientCase => ({
  ...p, signs: { ...signs, ...p.signs }, sounds: { ...baseSounds, ...p.sounds }, notes: { ...baseNotes, ...p.notes },
  moves: { armsUp: 'Both sides rise evenly. No dimpling or tethering of the skin.', handsOnHips: 'With the pectoral muscles tensed, the outline stays smooth on both sides.', ...p.moves },
});

export const BREAST_PHRASES: Phrase[] = [
  { id: 'modesty', category: 'Talk', text: 'Ask for a chaperone, and cover what is not being examined', reply: 'Thank you. I am comfortable with that.', stations: ['surgical'] },
  { id: 'handsBehindHead', category: 'Instruct', text: 'Put your hands behind your head', reply: 'Like this?', act: 'armsUp', stations: ['surgical'] },
  { id: 'describeLump', category: 'Talk', text: 'Describe the lump: site, size, shape, surface, consistency, mobility, inflammation', reply: 'Examiner: "Noted. Carry on."', stations: ['surgical'] },
  { id: 'describeNodes', category: 'Talk', text: 'Comment on the axillary lymph nodes', reply: 'Examiner: "Noted. Carry on."', stations: ['surgical'] },
  { id: 'nippleDuct', category: 'Talk', stations: ['surgical'], text: 'Offer to assess which duct a nipple discharge comes from, milking each quadrant towards the nipple', reply: 'Examiner: "Noted. Carry on."' },
  { id: 'offerSupraclavicular', category: 'Offer', text: 'Examine the supraclavicular lymph nodes', reply: 'Examiner: "Noted. Carry on."' },
  { id: 'offerPleural', category: 'Offer', text: 'Auscultate and percuss the chest for pleural effusions', reply: 'Examiner: "Noted. Carry on."' },
  { id: 'offerSpinePercussion', category: 'Offer', text: 'Percuss the spine for tenderness', reply: 'Examiner: "Noted. Carry on."' },
];

export const breast: Station & { fairOffers: string[] } = {
  id: 'breast', group: 'surgical', short: 'Breast', kit: ['look', 'hand', 'percuss', 'diaphragm', 'move', 'torch', 'cotton'], startPose: 'supine', exposure: 'gown', manikin: true,
  swipe: { prompt: 'To complete my examination, I would like to...' }, fairOffers: ['offerCervicalNodes', 'offerNodeRegions', 'offerVitals'],
  title: 'Breast and axilla', tagline: '20 steps, practised on the skills-lab manikin.', parMs: 6 * 60_000,
  sections: ['Set up', 'Inspect', 'Palpate', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Washes hands (water and soap/alcohol rub)', need: [{ target: 'handrub' }], nudge: 'Something comes before any contact.', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduce him/herself and explains what he/she is going to do', need: [say('introduce')], nudge: 'The patient needs to know who you are and why.', tip: 'Give your name, explain the examination and its purpose, and get consent.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Positions patient sitting at the edge of the bed facing him/her. Exposure: Shirt and brassiere off', need: [{ target: 'gown', tool: 'hand' }, { becomes: 'sitEdge' }], after: ['intro'], nudge: 'Consider position and exposure.', tip: 'Sitting on the edge of the bed, facing you, undressed to the waist.' },
    { id: 'modesty', no: '4', section: 0, critical: true, label: 'Ensures patient comfort and modesty throughout the examination', need: [say('comfortable'), say('modesty')], nudge: 'Consider dignity.', tip: 'Ask for a chaperone, keep covered what you are not examining, and check comfort.' },

    { id: 'inspectMoves', no: '5', section: 1, critical: true, label: 'Inspects bilateral breasts and axilla from both sides, asking the patient to lift her hands over her head and also to push down on her hips', need: [look(FRONT, { act: 'armsUp' }), look(FRONT, { act: 'handsOnHips' })], after: ['expose'], nudge: 'Some signs appear only with movement.', tip: 'Look with the arms raised, checking both axillae, then with the hands pressed on the hips.' },
    { id: 'inspectStill', no: '6', section: 1, critical: true, label: 'Looks for scars, tethering of skin, skin changes, visible masses, asymmetry and nipple changes or discharge as patient is sitting up', need: [look(FRONT, { pose: 'sitEdge' })], after: ['expose'], nudge: 'Look before you palpate.', tip: 'Compare both sides while the patient sits up: scars, tethering, skin, masses, asymmetry, nipples.' },

    { id: 'recline', no: '7', section: 2, label: 'Positions patient at 45 degrees and puts her hands behind her head', need: [{ becomes: 'semi' }, say('handsBehindHead')], after: ['expose'], nudge: 'Palpation needs a different position.', tip: 'Backrest at 45 degrees, hands behind the head. This spreads the breast tissue over the chest wall.' },
    { id: 'firstBreast', no: '8', section: 2, critical: true, label: 'Examines one breast in circular motion with the pulps of 3 fingers, starting from nipple and moving outward, fully examining all 4 quadrants OR moving from quadrant to quadrant', need: RIGHT.map((t) => press(t)), after: ['expose'], nudge: 'Be systematic and cover everything.', tip: 'Pulps of three fingers, small circles: right nipple area, then all four quadrants. In practice, ask about pain and begin on the side without symptoms.' },
    { id: 'describe', no: '9', section: 2, label: 'Comments fully on any lumps felt (Shape, size, surface, location, consistency, mobility, signs of inflammation, etc.)', need: [say('describeLump')], after: ['expose'], nudge: 'The examiner cannot feel what you feel.', tip: 'Say it aloud: site, size, shape, surface, consistency, mobility, signs of inflammation.' },
    { id: 'fixation', no: '10', section: 2, critical: true, label: 'If a lump is present, examines for any fixation to the chest wall or skin by asking the patient to lift her hands above her head as well as to press down on her hips', need: [press(BOTH, 600, { act: 'armsUp' }), press(BOTH, 600, { act: 'handsOnHips' })], after: ['expose'], nudge: 'Is the lump attached to anything?', tip: 'Hold the lump while the arms go up, then while the hands press on the hips. Loss of mobility suggests fixation to the pectoral fascia or muscle.' },
    { id: 'nippleDuct', no: '11', section: 2, need: [say('nippleDuct')], after: ['expose'], label: 'If patient complains of nipple discharge or any nipple discharge is seen on inspection, offers to gently assess which duct it comes from by milking each quadrant towards the nipple. Also notes the character of the discharge.', optional: true, nudge: 'Consider the nipple.', tip: 'Only needed if there is discharge. Offer to milk each quadrant gently towards the nipple. Note its colour and whether it comes from one duct or several.' },
    { id: 'elbow', no: '12', section: 2, label: "Supports patient's elbow on ipsilateral hand to start examining the axillary tail and the axilla", need: [press(['elbowR', 'elbowL'], 500), press(['breastRUO', 'breastLUO'])], after: ['expose'], nudge: 'A tense arm hides the axilla.', tip: 'Take the weight of the arm at the elbow, then feel the axillary tail in the upper outer quadrant.' },
    { id: 'axilla', no: '13', section: 2, critical: true, label: 'Palpates the anterior, posterior, medial, lateral and apical surfaces of the axilla', need: AXILLA.map((t) => press(t)), after: ['expose'], nudge: 'The axilla has five surfaces.', tip: 'Anterior, posterior, medial, lateral, then up to the apex.' },
    { id: 'nodes', no: '14', section: 2, label: 'Comments on any lymph nodes or abnormalities palpable in the axilla', need: [say('describeNodes')], after: ['axilla'], nudge: 'Report what the axilla showed.', tip: 'State whether nodes are palpable. If so: number, size, consistency, and whether mobile or matted.' },
    { id: 'otherSide', no: '15', section: 2, critical: true, label: 'Examines the contralateral breast and axilla', need: [...LEFT.map((t) => press(t)), press('axillaL')], after: ['expose'], nudge: 'The examination is bilateral.', tip: 'Repeat on the left: nipple area, four quadrants, then the axilla.' },

    offer('supraclavicular', '16', 3, 'offerSupraclavicular', 'Offers to examine for supraclavicular lymph nodes'),
    offer('pleural', '17', 3, 'offerPleural', 'Offers to auscultate and percuss the chest for pleural effusions'),
    offer('liver', '18', 3, 'offerHepatomegaly', 'Offers to palpate the abdomen for hepatomegaly'),
    offer('spine', '19', 3, 'offerSpinePercussion', 'Offers to percuss the spine for tenderness'),
    { id: 'wash2', no: '20', section: 3, label: 'Washes hands (soap and water/alcohol rub)', need: [{ target: 'handrub' }], after: ['expose'], nudge: 'Finish the way you started.', tip: 'Hand rub again before you present.' },
  ],
  findingPool: ['Smooth, firm, highly mobile lump', 'Smooth, tense, tender lump', 'Hard, irregular lump', 'Small, soft lump beside the nipple', 'Skin tethering when the arms are raised', 'Lump less mobile with the pectoral muscles tensed', 'Nipple retraction', 'Blood-stained nipple discharge', 'Milky nipple discharge', "Peau d'orange", 'Palpable axillary lymph nodes', 'No palpable axillary lymph nodes', 'Red, hot skin over the lump'],
  diagnosisPool: ['Fibroadenoma', 'Breast carcinoma', 'Breast cyst', 'Intraductal papilloma', 'Breast abscess', 'Normal breast examination'],
  cases: [
    c({ id: 'breast-fibroadenoma', name: 'Ms Chen', age: 24, stem: 'The manikin represents Ms Chen, 24, who has noticed a painless lump in her left breast. Please examine her breasts and axillae.', heartRate: 72, respRate: 14, diagnosis: 'Fibroadenoma', look: { lump: 'breastLUO' },
      signs: { 'hand:breastLUO': 'A 2 cm lump. Round, smooth, firm and rubbery. It slips easily under the fingers in every position. Not tender.' },
      findings: ['Smooth, firm, highly mobile lump', 'No palpable axillary lymph nodes'] }),
    c({ id: 'breast-carcinoma', name: 'Mdm Lee', age: 61, stem: 'The manikin represents Mdm Lee, 61, who has found a lump in her right breast. Please examine her breasts and axillae.', heartRate: 78, respRate: 16, diagnosis: 'Breast carcinoma', look: { lump: 'breastRUO' },
      signs: { ...on(lookFront, 'The right nipple is retracted. Fullness in the right upper outer quadrant. No discharge or redness.'), 'hand:breastRUO': 'A 3 cm lump. Hard, irregular, with a poorly defined edge. Not tender. It moves less when the pectoral muscles are tensed.', 'hand:axMed': 'Two hard, mobile nodes against the chest wall.' },
      moves: { armsUp: 'As the arms rise, the skin over the right upper outer quadrant dimples: tethering.', handsOnHips: 'With the pectoral muscles tensed, the dimple on the right deepens.' },
      findings: ['Hard, irregular lump', 'Skin tethering when the arms are raised', 'Lump less mobile with the pectoral muscles tensed', 'Nipple retraction', 'Palpable axillary lymph nodes'] }),
    c({ id: 'breast-cyst', name: 'Mdm Kaur', age: 44, stem: 'The manikin represents Mdm Kaur, 44, who has a sore lump in her right breast that is worse before her periods. Please examine her breasts and axillae.', heartRate: 74, respRate: 14, diagnosis: 'Breast cyst', look: { lump: 'breastRLI' }, tender: 'breastRLI',
      signs: { 'hand:breastRLI': 'A 2 cm lump. Round, smooth, tense and tender, with a clear edge. No warmth. Not fixed to skin or muscle.' },
      findings: ['Smooth, tense, tender lump', 'No palpable axillary lymph nodes'] }),
    c({ id: 'breast-papilloma', name: 'Mdm Siti', age: 48, stem: 'The manikin represents Mdm Siti, 48, who has noticed spots of blood from her left nipple. Please examine her breasts and axillae.', heartRate: 70, respRate: 14, diagnosis: 'Intraductal papilloma', look: { lump: 'breastLC' },
      signs: { ...on(lookFront, 'A drop of blood-stained discharge at one duct of the left nipple. No retraction or skin changes.'), 'hand:breastLC': 'A 1 cm soft lump just beside the nipple. Pressing it brings blood-stained fluid from one duct. Not tender, not fixed.' },
      findings: ['Small, soft lump beside the nipple', 'Blood-stained nipple discharge', 'No palpable axillary lymph nodes'] }),
  ],
};
