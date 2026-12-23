import type { PatientCase, Station } from '../types';
import { baseNotes, baseSigns, baseSounds, glide, listen, look, nine, offer, press, say, tapOn } from './common';

const c = (p: Omit<PatientCase, 'signs' | 'sounds' | 'notes'> & Partial<PatientCase>): PatientCase => ({
  ...p, signs: { ...baseSigns, ...p.signs }, sounds: { ...baseSounds, ...p.sounds }, notes: { ...baseNotes, ...p.notes },
});
const flat = { pose: 'supine' as const };
const right = { pose: 'rightLateral' as const };
const regions = [...nine];

export const abdo: Station = {
  id: 'abdo', group: 'medical', short: 'Abdo', kit: ['look', 'hand', 'percuss', 'diaphragm', 'bell', 'move', 'hammer', 'torch'], startPose: 'semi', exposure: 'gown',
  swipe: { prompt: 'To complete my examination, I would like to...' },
  title: 'Abdomen', tagline: '30 steps. Watch his face, not your hands.', parMs: 6 * 60_000,
  sections: ['Set up', 'Hands to chest', 'Palpate', 'Organs', 'Roll him over', 'Listen', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Washes hands', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduces self and explains what he/she is going to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Ensures adequate exposure (xiphisternum to symphysis pubis) and positions patient supine', need: [{ target: 'gown', tool: 'hand' }, { becomes: 'supine' }], after: ['intro'], nudge: 'Look at the gown and the bed.', tip: 'Lower the backrest until he is flat. A propped-up abdomen is a tense abdomen.' },
    { id: 'foot', no: '4', section: 0, label: 'Inspects from foot of the bed (both standing and squatting position)', need: [look('abdomen', { view: 'foot' }), look('abdomen', { view: 'footLow' })], after: ['expose'], nudge: 'Step back, and use your knees.', tip: 'Look from the foot of the bed twice: standing, then squatting.' },

    { id: 'hands', no: '5', section: 1, label: "Examines hands: clubbing, Dupuytren's contracture, palmar erythema", need: [look('hands')], nudge: 'Start at the edges of the patient.', tip: "Clubbing, Dupuytren's contracture, palmar erythema." },
    { id: 'asterixis', no: '6', section: 1, label: 'Examines for asterixis', need: [look('hands', { armsOut: true })], nudge: 'A failing liver can make hands do something.', tip: 'Ask for arms out with wrists cocked back, then watch the hands.' },
    { id: 'eyes', no: '7', section: 1, label: 'Examines eyes: pallor, scleral icterus', need: [look('eyes')], nudge: 'Move up to the face.', tip: 'Pallor in the conjunctiva, icterus in the sclera.' },
    { id: 'mouth', no: '8', section: 1, label: 'Examines mouth: pallor', need: [look('mouth')], nudge: 'You are not finished with the face.', tip: 'Look at the mucosa for pallor.' },
    { id: 'parotids', no: '9', section: 1, label: 'Examines parotid glands for swelling', need: [{ tool: ['look', 'hand'], target: 'parotidR', gesture: ['hold', 'tap'] }, { tool: ['look', 'hand'], target: 'parotidL', gesture: ['hold', 'tap'] }], nudge: 'There are glands in front of the ears.', tip: 'Both sides. Swelling suggests alcohol excess.' },
    { id: 'chestWall', no: '10', section: 1, label: 'Examines the chest wall: spider naevi, gynaecomastia', need: [look('chest')], after: ['expose'], nudge: 'Pass over the chest on your way down.', tip: 'Spider naevi and gynaecomastia.' },

    { id: 'askPain', no: '11', section: 2, critical: true, label: 'Asks for pain over the abdomen prior to beginning palpation', need: [say('askPain')], after: ['intro'], nudge: 'Ask before you press.', tip: 'Ask first, then start away from the sore place.' },
    { id: 'kneel', no: '12', section: 2, critical: true, label: "Kneels or sits at the level of the abdomen. Looks at patient's face throughout palpation", need: [{ tool: 'hand', target: regions, view: 'kneel' }, look('face', { view: 'kneel' })], after: ['askPain'], nudge: 'Get down to his level, and check on him.', tip: 'Use the kneeling view while you palpate, and look at his face.' },
    { id: 'light', no: '13', section: 2, critical: true, label: 'Superficial palpation in 9 regions', need: regions.map((t) => ({ tool: 'hand' as const, target: t, gesture: 'tap' as const, ...flat })), after: ['askPain', 'expose'], nudge: 'Nine squares, gently.', tip: 'Light taps in all nine regions.' },
    { id: 'deep', no: '14', section: 2, critical: true, label: 'Deep palpation in 9 regions', need: regions.map((t) => press(t, 500, flat)), after: ['askPain', 'expose'], nudge: 'Nine squares, again, with more intent.', tip: 'Press and hold in all nine regions. Let go when he winces.' },

    { id: 'liver', no: '15', section: 3, critical: true, label: 'Palpates and percusses for liver', need: [glide('rif', 'rhc', flat), tapOn('rhc')], after: ['askPain', 'expose'], nudge: 'Start far away from the organ you want.', tip: 'Drag up from the right iliac fossa to the right hypochondrium with his breathing, then percuss.' },
    { id: 'spleen', no: '16', section: 3, critical: true, label: 'Palpates and percusses for spleen', need: [glide('rif', 'lhc', flat), tapOn('lhc', flat)], after: ['askPain', 'expose'], nudge: 'It grows diagonally.', tip: 'Drag from the right iliac fossa across to the left hypochondrium, then percuss.' },
    { id: 'kidneys', no: '17', section: 3, label: 'Ballots for kidneys', need: [glide('flankR', 'lumbarR'), glide('flankL', 'lumbarL')], after: ['askPain', 'expose'], nudge: 'One hand behind, one in front.', tip: 'Drag from each flank to the lumbar region: the hand behind pushes up.' },
    { id: 'shifting', no: '18', section: 3, critical: true, label: 'Examines for shifting dullness', need: [tapOn('umbilical', flat), tapOn('flankL', flat), tapOn('flankL', right)], after: ['expose'], nudge: 'Fluid moves if he does.', tip: 'Percuss from the umbilicus to his left flank, keep your finger there, roll him to his right, wait, percuss again.' },

    { id: 'sacral', no: '19', section: 4, label: 'Examines for sacral oedema while patient is in the right lateral position', need: [press('sacrum', 2000, right)], after: ['expose'], nudge: 'He is on his side. What can you reach now?', tip: 'Press over the sacrum while he is on his right side.' },
    { id: 'spleenRight', no: '20', section: 4, label: 'Palpates and percusses for the spleen again while patient is in the right lateral position', need: [press('lhc', 500, right), tapOn('lhc', right)], after: ['askPain', 'expose'], nudge: 'He is on his side. Try for that organ again.', tip: 'Gravity tips a slightly enlarged spleen towards your hand.' },

    { id: 'listen', no: '21', section: 5, critical: true, label: 'Auscultates bowel sounds, liver bruit, renal bruit', need: [listen(['umbilical', 'rif', 'lif']), listen('rhc'), listen('renalR'), listen('renalL')], after: ['expose'], nudge: 'You have not used the stethoscope yet.', tip: 'Bowel sounds, over the liver, then just above and either side of the umbilicus.' },
    { id: 'oedema', no: '22', section: 5, label: 'Examines for pedal oedema (gentle compression over lower shin for at least 5 seconds)', need: [press(['shinR', 'shinL'], 5000)], nudge: 'Low albumin sinks.', tip: 'Press the lower shin for at least five full seconds.' },

    offer('nodes', '23', 6, 'offerCervicalNodes', 'Offers to examine the cervical lymph nodes'),
    offer('hernia', '24', 6, 'offerHernia', 'Offers to examine the hernia orifices'),
    offer('pr', '25', 6, 'offerPR', 'Offers to perform a per rectal examination'),
    offer('genitalia', '26', 6, 'offerGenitalia', 'Offers to examine external genitalia'),
    offer('urine', '27', 6, 'offerUrine', 'Offers to do a urinalysis'),
    offer('vitals', '28', 6, 'offerVitals', 'Offers to review vital signs: temperature, BP, HR, respiratory rate, O2 saturation'),
    { id: 'wash2', no: '29', section: 6, label: 'Washes hands', need: [{ target: 'handrub' }], after: ['expose'], nudge: 'Finish the way you started.', tip: 'Hand rub again before you present.' },
    { id: 'comfort', no: '30', section: 6, label: 'Ensures patient comfort throughout the examination', need: [{ phrase: 'comfortable' }], nudge: 'How is he doing?', tip: 'Ask him. Any point in the station counts.' },
  ],
  findingPool: ['Palmar erythema', 'Asterixis', 'Scleral icterus', 'Spider naevi', 'Soft, non-tender abdomen', 'Tender in the right hypochondrium', 'Distended abdomen', 'Hepatomegaly', 'Splenomegaly', 'Ballotable kidneys on both sides', 'Shifting dullness', 'No shifting dullness', 'Pedal oedema', 'Renal bruit', 'Absent bowel sounds'],
  diagnosisPool: ['Decompensated chronic liver disease with ascites', 'Polycystic kidney disease', 'Acute cholecystitis', 'Bowel obstruction', 'Lymphoma with splenomegaly', 'Normal abdominal examination'],
  cases: [
    c({ id: 'abdo-cld', name: 'Mr Rajan', age: 57, stem: 'Mr Rajan, 57, says his trousers no longer close. Please examine his abdomen.', heartRate: 86, respRate: 18, diagnosis: 'Decompensated chronic liver disease with ascites', tender: 'epigastric',
      look: { icterus: true, distended: true, spiderNaevi: true, palmarErythema: true, oedema: true, flap: true },
      signs: { 'look:hands': 'The palms are red. No clubbing.', 'look:hands!hold': 'The palms are red. No clubbing.', 'look:hands^armsOut': 'The hands flap: asterixis.', 'look:eyes': 'The sclerae are yellow. No pallor.', 'look:chest': 'Several spider naevi over the upper chest.', 'look:abdomen': 'Distended, with full flanks. No scars.', 'hand:epigastric': 'He is a little sore here.', 'hand:rif>lhc': 'Below the left ribs, an edge with a notch comes down to meet you.', 'hand:lhc>rif': 'Below the left ribs, an edge with a notch comes down to meet you.', 'hand:lhc': 'A firm edge under the left ribs.', 'hand:lhc@rightLateral': 'The tip of the spleen touches your fingers.', 'hand:shinR': 'Your finger leaves a pit.', 'hand:shinL': 'Your finger leaves a pit.', 'hand:sacrum': 'Mild pitting over the sacrum.' },
      notes: { flankL: 'dull', flankR: 'dull', 'flankL@rightLateral': 'tympanic', 'flankR@leftLateral': 'tympanic', lhc: 'dull' },
      findings: ['Palmar erythema', 'Asterixis', 'Scleral icterus', 'Spider naevi', 'Distended abdomen', 'Splenomegaly', 'Shifting dullness', 'Pedal oedema'] }),
    c({ id: 'abdo-pkd', name: 'Mr Teo', age: 48, stem: 'Mr Teo, 48, has high blood pressure and a dragging ache in both sides. Please examine his abdomen.', heartRate: 76, respRate: 16, diagnosis: 'Polycystic kidney disease', tender: 'lumbarL',
      signs: { 'look:abdomen': 'Fullness in both flanks. No scars.', 'hand:lumbarL': 'A large, lumpy mass. He is sore here.', 'hand:lumbarR': 'A large, lumpy mass. You can get above it.', 'hand:flankR!link': 'The mass bounces between your hands: ballotable.', 'hand:flankL!link': 'The mass bounces between your hands: ballotable.', 'hand:lumbarR>flankR': 'The mass bounces between your hands: ballotable.', 'hand:lumbarL>flankL': 'The mass bounces between your hands: ballotable.' },
      findings: ['Ballotable kidneys on both sides', 'No shifting dullness'] }),
    c({ id: 'abdo-gb', name: 'Mr Ismail', age: 52, stem: 'Mr Ismail, 52, has had pain since a plate of char kway teow last night. Please examine his abdomen.', heartRate: 98, respRate: 18, diagnosis: 'Acute cholecystitis', tender: 'rhc',
      signs: { 'hand:rhc': 'Tender. He catches his breath when you press.', 'hand:epigastric': 'Soft, slightly sore.' },
      findings: ['Tender in the right hypochondrium', 'No shifting dullness'] }),
    c({ id: 'abdo-normal', name: 'Mr Quek', age: 34, stem: 'Mr Quek, 34, had a bout of gastroenteritis that has settled. Please examine his abdomen.', heartRate: 70, respRate: 14, diagnosis: 'Normal abdominal examination',
      signs: {}, findings: ['Soft, non-tender abdomen', 'No shifting dullness'] }),
  ],
};
