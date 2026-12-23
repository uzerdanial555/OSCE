import type { Act, Match, Phrase, Station, Target } from '../types';
import { look, offer, press, say } from './common';
import { caseFrom, lr, same, wiggle } from './cranial';

export const SPINE_PHRASES: Phrase[] = [
  { id: 'offerChestExpansion', category: 'Offer', text: 'Measure chest expansion', reply: 'Examiner: "Noted. Normal is 4 to 5 cm."' },
  { id: 'offerPsoriasis', category: 'Offer', text: 'Check the nails, behind the ears and the scalp line for psoriasis', reply: 'Examiner: "Clear. Carry on."' },
  { id: 'offerEntheses', category: 'Offer', text: 'Examine the peripheral joints and entheses, such as the Achilles tendon and plantar fascia', reply: 'Examiner: "Noted. Carry on."' },
];

const up = { pose: 'standing' as const };
const seated = { pose: 'sitEdge' as const };
const flat = { pose: 'supine' as const };
const lift = (target: Target | Target[]): Match => ({ tool: 'hand', target, gesture: 'drag', dir: 'up', ...flat });
/** His back and side profile, whichever part is under the finger. */
const backs = ['back', 'spineC', 'spineT', 'spineL'] as const;
const profile = (text: string) => same(backs.map((t) => `look:${t}`), text);
const schober = (text: string) => same(['tape:dimples!link', 'tape:tenAbove!link'], text);
const wall = (text: string) => same(['tape:occiput', 'look:occiput'], text);

const signs: Record<string, string> = {
  ...same(['look:chest', 'look:abdomen', 'look:shoulderR', 'look:shoulderL'], 'The shoulders and iliac crests are level.'), 'look:neck': 'He holds his head over his shoulders.',
  ...profile('Normal curves from the side: neck in, upper back out, lower back in. The spine is straight from behind. No wasting or scars.'),
  ...same(['hand:spineC', 'hand:spineT', 'hand:spineL'], 'Not tender.'),
  ...lr('hand:si', 'Not tender.'), ...lr('hand:para', 'Soft, not tender.'),
  ...same(['tape:dimples', 'tape:tenAbove'], 'Marked.'),
  ...schober('Bending forward, the 10 cm between your marks stretches to 15.5 cm.'),
  ...wall('The back of his head touches the wall.'),
  ...lr('hand:knee', 'The hip flexes fully, without pain.', '!drag'), ...lr('hand:hip', 'Full internal and external rotation, without pain.'),
  ...lr('hand:ankle', 'The leg rests in a figure of four.', '!link'), ...lr('hand:knee', 'FABER test: the knee drops towards the bed. No pain.', '!hold'),
  ...lr('hand:ankle', 'The leg lifts to 80 degrees. A tight hamstring, no shooting pain.', '!drag'), ...lr('hand:heel', 'The leg lifts to 80 degrees. A tight hamstring, no shooting pain.', '!drag'),
};
const moves: Partial<Record<Act, string>> = {
  walk: 'Smooth and even, with a good arm swing and a quick turn.',
  bendForward: 'He folds forward easily and nearly touches the floor.',
  bendSide: 'His hand slides down to the knee on each side.',
  wall: 'Heels, bottom and head all touch the wall.',
  neckMoves: 'Full flexion, extension, lateral flexion and rotation.',
  twist: 'He turns well to each side.',
};
const c = caseFrom(signs, moves);

export const spine: Station = {
  id: 'spine', group: 'msk', short: 'Spine', title: 'Spine (rheumatological)', tagline: '22 steps. Standing, sitting, lying. Bring a tape.', parMs: 7 * 60_000,
  kit: ['look', 'hand', 'percuss', 'move', 'hammer', 'pin', 'tape'],
  startPose: 'sitEdge', exposure: 'gown', swipe: { prompt: 'To complete my examination, I would like to…' },
  sections: ['Set up', 'Standing: look and feel', 'Standing: move', 'Sitting', 'Lying flat', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Washes hands', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduces himself/herself and explains what he/she is going to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: 'Patient standing. Ensures adequate exposure (removes the shirt). Proper position: patient standing upright and facing forwards', need: [{ target: 'gown', tool: 'hand' }, { becomes: 'standing' }], after: ['intro'], nudge: 'You cannot see a spine through a gown, or on a bed.', tip: 'Shirt off, then ask him to stand up straight and face forwards.' },

    { id: 'inspect', no: '4', section: 1, critical: true, label: 'Inspection. From the front: normal alignment and symmetry of the shoulders and iliac crests. From the side: normal cervical lordosis, thoracic kyphosis, lumbar lordosis. From the back: normal spine alignment (look for scoliosis), any muscle wasting or asymmetry, any surgical scars',
      need: [look(['chest', 'abdomen', 'shoulderR', 'shoulderL'], { view: 'front', ...up }), look([...backs, 'chest', 'abdomen', 'neck'], { view: 'side', ...up }), look([...backs], { view: 'behind', ...up })], after: ['expose'], nudge: 'Walk all the way round him.', tip: 'Look from the front, the side and behind. Exaggerated thoracic kyphosis with a flat lumbar spine gives the question-mark posture of established ankylosing spondylitis.' },
    { id: 'gait', no: '5', section: 1, label: 'Assesses gait: smoothness and symmetry, arm swing, stride length, speed of turn', need: [say('walkForMe'), look(['legs', 'feet', 'chest', ...backs], { act: 'walk', ...up })], after: ['expose'], nudge: 'He is on his feet. Use it.', tip: 'Stay close and watch him walk, turn and come back.' },
    { id: 'spinous', no: '6', section: 1, critical: true, label: 'Palpates midline spinous processes from cervical to lumbar, noting any tenderness', need: [press('spineC', 400), press('spineT', 400), press('spineL', 400)], after: ['expose'], nudge: 'Now feel, from the top.', tip: 'Down the midline: neck, upper back, lower back. Watch for a wince.' },
    { id: 'sacroiliac', no: '7', section: 1, critical: true, label: "Palpates the sacroiliac joints on both sides (2 finger breadths' lateral and inferior to the Dimple of Venus), noting any tenderness", need: [press('siR', 400), press('siL', 400)], pairs: [['siR', 'siL']], after: ['expose'], nudge: 'Two joints sit below the dimples.', tip: 'Find the dimples of Venus, then go two finger breadths out and down. Right, then left.' },
    { id: 'paraspinal', no: '8', section: 1, label: 'Palpates the paraspinal muscles on both sides, noting any tenderness', need: [press('paraR', 400), press('paraL', 400)], pairs: [['paraR', 'paraL']], after: ['expose'], nudge: 'Bones are not the only sore things.', tip: 'Either side of the midline, right then left. Feel for spasm.' },

    { id: 'lumbar', no: '9', section: 2, critical: true, label: "Assesses lumbar spine range of motion: forward flexion by performing Schober's test (tape measure, a point at the midline at the level of the Dimples of Venus and another 10cm above, new distance on bending forwards with knees straight), and lateral flexion (bends to either side whilst sliding the hand down the side of the leg)",
      need: [{ tool: 'tape', target: 'dimples', gesture: ['tap', 'hold'] }, { tool: 'tape', target: 'tenAbove', gesture: ['tap', 'hold'] }, say('bendForward'), { tool: 'tape', target: 'dimples', gesture: 'link', to: 'tenAbove', act: 'bendForward' }, say('bendSide'), look([...backs], { act: 'bendSide' })], after: ['expose'], nudge: 'You brought a tape measure. Then think sideways.', tip: 'Tap the tape at the dimples and 10 cm above. Ask him to bend, then drag the tape between the marks: 10 cm should become 15 cm or more. Then watch his back as he bends to each side.' },
    { id: 'occiputWall', no: '10', section: 2, label: 'Assesses occiput-to-wall distance (heels and buttocks against the wall, eyes looking straight ahead and parallel to the floor)', need: [say('backToWall'), { tool: ['tape', 'look'], target: 'occiput', act: 'wall' }], after: ['expose'], nudge: 'Use the wall.', tip: 'Heels and buttocks against the wall, eyes level. Measure from the back of the head to the wall. It should be zero.' },

    { id: 'cervical', no: '11', section: 3, critical: true, label: 'Patient seated at edge of bed. Assesses cervical spine range of motion: forward flexion, extension, lateral flexion, rotation', need: [say('neckMoves'), look(['neck', 'face', 'spineC'], { act: 'neckMoves', ...seated })], after: ['expose'], nudge: 'Let him sit down. The top of the spine is next.', tip: 'Sit him on the edge of the bed. Chin to chest, look up, ear to shoulder, look over each shoulder.' },
    { id: 'thoracic', no: '12', section: 3, label: 'Assesses thoracic spine rotation with patient seated at edge of bed (crosses the arms across the chest and turns the body as much as possible to each side)', need: [say('crossTwist'), look(['chest', ...backs], { act: 'twist', ...seated })], after: ['expose'], nudge: 'One part of the spine has not moved yet.', tip: 'Sitting fixes the pelvis, so the turn comes from the thoracic spine. Arms crossed, turn to each side.' },
    { ...offer('expansion', '13', 3, 'offerChestExpansion', '(Optional) Offers to measure chest expansion (normal 4-5cm)'), optional: true },

    { id: 'hips', no: '14', section: 4, label: 'Patient lying flat. Performs a brief examination of hip range of motion (flexion, internal and external rotation)', need: [lift('kneeR'), wiggle('hipR', undefined, flat), lift('kneeL'), wiggle('hipL', undefined, flat)], after: ['expose'], nudge: 'Lay him flat. Back pain can come from next door.', tip: 'Lift each knee towards his chest, then rotate each hip in and out.' },
    { id: 'faber', no: '15', section: 4, critical: true, label: 'Performs FABER test (ipsilateral ankle over the contralateral thigh in a "figure of four", stabilises the contralateral pelvis while pushing down on the ipsilateral knee)',
      need: [{ tool: 'hand', target: 'ankleR', gesture: 'link', to: 'kneeL', ...flat }, press('kneeR', 400, flat), { tool: 'hand', target: 'ankleL', gesture: 'link', to: 'kneeR', ...flat }, press('kneeL', 400, flat)], after: ['expose'], nudge: 'Make a figure of four.', tip: 'Drag one ankle across to the opposite knee, steady the opposite side of the pelvis, then press down on the bent knee. Pain in the buttock points to the sacroiliac joint; pain in the groin points to the hip.' },
    { id: 'slr', no: '16', section: 4, critical: true, label: 'Performs Straight Leg Raise', need: [lift(['ankleR', 'heelR']), lift(['ankleL', 'heelL'])], after: ['expose'], nudge: 'Stretch the sciatic nerve.', tip: 'Knee straight, lift each leg by the heel. Pain shooting below the knee between 30 and 70 degrees is positive. A tight hamstring is not.' },

    offer('psoriasis', '17', 5, 'offerPsoriasis', 'Offers to examine the nails for nail changes, behind the ears and along the scalp line for psoriatic plaques'),
    offer('entheses', '18', 5, 'offerEntheses', 'Offers to examine the peripheral joints and entheses (e.g. Achilles tendon, plantar fascia)'),
    offer('neuro', '19', 5, 'offerNeuro', 'Offers to perform a neurological examination if relevant'),
    { id: 'thank', no: '20', section: 5, label: 'Informs patient that examination is complete, thanks patient, and offers to help patient get dressed', need: [say('thank')], after: ['expose'], nudge: 'He is still half undressed.', tip: 'Tell him you are done, thank him and offer to help him dress.' },
    { id: 'wash2', no: '21', section: 5, label: 'Washes hands after examination', need: [{ target: 'handrub' }], after: ['expose'], nudge: 'Finish the way you started.', tip: 'Hand rub again before you present.' },
    { id: 'comfort', no: '22', section: 5, label: 'Ensures patient comfort throughout examination', need: [say('comfortable')], nudge: 'How is he doing?', tip: 'Ask him. Any point in the station counts.' },
  ],
  findingPool: ['Normal spinal curves', 'Exaggerated thoracic kyphosis', 'Loss of lumbar lordosis', 'Scoliosis', 'Antalgic gait', 'Midline tenderness over the thoracic spine', 'Tender sacroiliac joints on both sides', 'Tender right paraspinal muscles', "Reduced lumbar flexion on Schober's test", "Normal lumbar flexion on Schober's test", 'Increased occiput-to-wall distance', 'Reduced neck movement in all directions', 'Painful, restricted rotation of the right hip', 'Buttock pain on FABER test on both sides', 'Positive straight leg raise on the right', 'Negative straight leg raise on both sides'],
  diagnosisPool: ['Ankylosing spondylitis', 'Lumbar disc prolapse with right sciatica', 'Osteoporotic vertebral fracture', 'Scoliosis', 'Lumbar spinal stenosis', 'Right hip osteoarthritis', 'Normal spine examination'],
  cases: [
    c({ id: 'spine-as', name: 'Mr Rizal', age: 42, stem: 'Mr Rizal, 42, has had back stiffness since his twenties. It is worst in the morning and eases with exercise. Please examine his spine.', heartRate: 70, respRate: 15, diagnosis: 'Ankylosing spondylitis', tender: 'siR',
      look: { kyphosis: true },
      signs: {
        'look:chest': 'The shoulders and iliac crests are level.', 'look:neck': 'His head pokes forward.',
        ...profile('From the side, a question mark: a rounded upper back and a flat lower back. The spine is straight from behind. No scars.'),
        ...lr('hand:si', 'Tender.'), ...schober('Bending forward, the 10 cm between your marks only stretches to 12 cm.'), ...wall('A gap of 7 cm between his head and the wall.'),
        ...lr('hand:knee', 'FABER test: pain deep in the buttock on this side, over the sacroiliac joint.', '!hold'),
      },
      moves: { walk: 'Even steps, but he turns his whole body like a plank.', bendForward: 'He bends from the hips. The lower back stays flat.', bendSide: 'His hand barely slides down the thigh on either side.', wall: 'Heels and bottom touch the wall. The head cannot reach it.', neckMoves: 'Stiff in every direction.', twist: 'He hardly turns to either side.' },
      findings: ['Exaggerated thoracic kyphosis', 'Loss of lumbar lordosis', 'Tender sacroiliac joints on both sides', "Reduced lumbar flexion on Schober's test", 'Increased occiput-to-wall distance', 'Reduced neck movement in all directions', 'Buttock pain on FABER test on both sides', 'Negative straight leg raise on both sides'] }),
    c({ id: 'spine-disc', name: 'Mr Kumaran', age: 39, stem: 'Mr Kumaran, 39, lifted a washing machine and now has pain shooting down his right leg. Please examine his spine.', heartRate: 84, respRate: 16, diagnosis: 'Lumbar disc prolapse with right sciatica', tender: 'paraR', replies: { askNumb: 'It tingles down the right leg. Toilet is normal.' },
      signs: {
        ...profile('From the side, the lower back is flat. The upper back and neck curves are normal. The spine is straight from behind. No wasting or scars.'),
        'hand:paraR': 'Tight and tender: muscle spasm.', ...schober('Bending forward, the 10 cm between your marks only stretches to 13 cm. He stops because of the pain.'),
        ...same(['hand:ankleR!drag', 'hand:heelR!drag'], 'At 40 degrees, pain shoots down the right leg to the foot.'),
      },
      moves: { walk: 'He limps, with a short step on the right leg to get off it quickly: an antalgic gait.', bendForward: 'He stops with his hands at his knees. It hurts.', bendSide: 'Bending is sore, but his hands reach just above the knees.' },
      findings: ['Loss of lumbar lordosis', 'Antalgic gait', 'Tender right paraspinal muscles', "Reduced lumbar flexion on Schober's test", 'Positive straight leg raise on the right'] }),
    c({ id: 'spine-fracture', name: 'Mr Leong', age: 78, stem: 'Mr Leong, 78, felt a sudden pain between his shoulder blades while lifting a sack of rice. Please examine his spine.', heartRate: 82, respRate: 16, diagnosis: 'Osteoporotic vertebral fracture', tender: 'spineT',
      look: { kyphosis: true },
      signs: {
        ...profile('From the side, the upper back is sharply rounded. The lower back still curves in. The spine is straight from behind. No scars.'),
        'look:neck': 'His head sits a little forward.', 'hand:spineT': 'Very tender over one spinous process.', ...schober('Bending forward, the 10 cm between your marks stretches to 15 cm.'), ...wall('A gap of 5 cm between his head and the wall.'),
      },
      moves: { walk: 'Slow, careful and even. No limp.', bendForward: 'He bends slowly and his upper back hurts. The lower back moves well.', wall: 'Heels and bottom touch the wall. The head does not reach it.', twist: 'He stops early on both sides because of the pain.' },
      findings: ['Exaggerated thoracic kyphosis', 'Midline tenderness over the thoracic spine', "Normal lumbar flexion on Schober's test", 'Increased occiput-to-wall distance', 'Negative straight leg raise on both sides'] }),
    c({ id: 'spine-normal', name: 'Mr Yap', age: 33, stem: 'Mr Yap, 33, had a sore back after moving house. It has settled. Please examine his spine.', heartRate: 68, respRate: 14, diagnosis: 'Normal spine examination',
      findings: ['Normal spinal curves', "Normal lumbar flexion on Schober's test", 'Negative straight leg raise on both sides'] }),
  ],
};
