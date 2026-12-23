import type { Act, Phrase, Station } from '../types';
import { look, offer, press, say } from './common';
import { caseFrom, handsLook, lr, wiggle } from './cranial';

export const HAND_PHRASES: Phrase[] = [
  { id: 'offerNeurovascular', category: 'Offer', text: 'Do a neurovascular examination of the upper limbs', reply: 'Examiner: "Intact. Carry on."' },
  { id: 'offerOtherJoints', category: 'Offer', text: 'Examine the shoulders and the joints of the lower limb', reply: 'Examiner: "Noted. Carry on."' },
];

const signs: Record<string, string> = {
  'look:face': 'Average build. No rash, and the hairline is clear.',
  ...handsLook('No swelling, deformity or scars. The nails and skin are normal.'),
  ...lr('look:palm', 'No swelling, deformity or scars. No palmar erythema.'),
  ...lr('look:elbow', 'Smooth skin. No tophi, nodules or plaques.'),
  ...lr('hand:wrist', 'Cool and lean. No tenderness or synovitis.'), ...lr('hand:wrist', 'The same temperature as the forearm.', '!tap'),
  ...lr('hand:elbow', 'No tenderness or synovitis.'),
  ...lr('hand:mcp', 'You can feel each joint line. No tenderness or synovitis.'), ...lr('hand:mcp', 'The squeeze does not hurt.', '!hold'),
  ...lr('hand:pip', 'No tenderness or synovitis.'), ...lr('hand:dip', 'No tenderness or synovitis.'),
  ...lr('percuss:wrist', 'No tingling.'), ...lr('hammer:wrist', 'No tingling.'),
};
const moves: Partial<Record<Act, string>> = {
  elbows: 'Both elbows bend and straighten fully.',
  prayer: 'Palms flat together, with the wrists at a right angle.',
  reversePrayer: 'Backs of the hands flat together, with the wrists at a right angle.',
  fist: 'A full fist on both sides. It opens smoothly, with no triggering.',
  wristsUp: 'Both wrists cock back and all the fingers straighten. No finger drop.',
  grip: 'The cap comes off and the coin is picked up at the first try.',
};
const c = caseFrom(signs, moves);

export const hand: Station = {
  id: 'hand', group: 'msk', short: 'Hand', title: 'Hand (rheumatological)', tagline: '24 steps. Look, move, then feel, and be gentle.', parMs: 6 * 60_000,
  kit: ['look', 'hand', 'percuss', 'hammer', 'cotton', 'pin', 'tape'],
  startPose: 'sitEdge', exposure: 'sleeves', swipe: { prompt: 'To complete my examination, I would like to…' },
  sections: ['Set up', 'Look', 'Move', 'Feel', 'Function', 'Wrap up'],
  steps: [
    { id: 'wash1', no: '1', section: 0, critical: true, label: 'Washes hands', need: [{ target: 'handrub' }], nudge: 'Before you go near him…', tip: 'Hand rub first, every time.' },
    { id: 'intro', no: '2', section: 0, critical: true, label: 'Introduces himself/herself and explains what he/she is going to do', need: [say('introduce')], nudge: 'He has no idea who you are.', tip: 'Say who you are and what you will do before you touch him.' },
    { id: 'expose', no: '3', section: 0, critical: true, label: "Ensures adequate exposure (rolls up sleeves). Sits facing patient, places patient's hands on pillow", need: [{ target: 'gown', tool: 'hand' }, { target: 'pillowHands', tool: 'hand', view: 'front' }], after: ['intro'], nudge: 'Look at his sleeves and his lap.', tip: 'Sleeves above the elbows, sit face to face, then rest his hands on the pillow.' },

    { id: 'general', no: '4', section: 1, label: 'General inspection: body habitus, rashes, facial features, hairline', need: [look('face')], after: ['intro'], nudge: 'Hands belong to a person.', tip: 'Look up at him first. Psoriasis hides along the hairline.' },
    { id: 'dorsal', no: '5', section: 1, critical: true, label: 'Inspects dorsal surface of hands: swellings, deformities, scars, nail changes, skin changes', need: [look('hands')], after: ['expose'], nudge: 'Now the hands. One side at a time.', tip: 'Backs of the hands: which joints are swollen, what the deformity is, and what the nails look like.' },
    { id: 'palmar', no: '6', section: 1, label: 'Inspects palmar surface of hands: swellings, deformities, scars, palmar erythema', need: [look('palmR'), look('palmL')], after: ['expose'], nudge: 'Hands have two sides.', tip: 'Both palms: wasting, scars from surgery, palmar erythema.' },

    { id: 'elbows', no: '7', section: 2, label: 'Assesses elbow range-of-motion (asks patient to flex & extend elbows fully). Assesses elbows for tophi/RA nodules/psoriatic plaques at the same time', need: [say('bendElbows'), look('elbowR', { act: 'elbows' }), look('elbowL', { act: 'elbows' })], after: ['expose'], nudge: 'Go up the arm for a clue.', tip: 'Ask him to bend and straighten his elbows, and look at both of them as he does.' },
    { id: 'wristRom', no: '8', section: 2, label: 'Assesses wrist range-of-motion (asks patient to do prayer & reverse prayer action)', need: [say('prayer'), look(['hands', 'wristR', 'wristL'], { act: 'prayer' }), say('reversePrayer'), look(['hands', 'wristR', 'wristL'], { act: 'reversePrayer' })], after: ['expose'], nudge: 'Pray for a pass.', tip: 'Prayer, then reverse prayer. Watch the angle at the wrists each time.' },
    { id: 'fist', no: '9', section: 2, label: 'Assesses finger range-of-motion (asks patient to make a fist). Asks patient to open fist slowly (look for triggering/locking)', need: [say('makeFist'), look(['hands', 'fingersR', 'fingersL'], { act: 'fist' })], after: ['expose'], nudge: 'Close, then open.', tip: 'Do the fingertips reach the palm? Then watch for a finger that sticks and snaps as it opens.' },
    { id: 'fingerDrop', no: '10', section: 2, label: 'Assesses for finger drop (tendon rupture): asks patient to dorsiflex wrist', need: [say('wristsUp'), look(['hands', 'fingersR', 'fingersL'], { act: 'wristsUp' })], after: ['expose'], nudge: 'A tendon can snap without him noticing.', tip: 'Wrists back, fingers straight. A finger that hangs down suggests a ruptured extensor tendon.' },

    { id: 'askPain', no: '11', section: 3, critical: true, label: 'Asks for pain prior to beginning palpation', need: [say('askPain')], after: ['intro'], nudge: 'Ask before you press.', tip: 'Ask first, then go gently and watch his face.' },
    { id: 'temperature', no: '12', section: 3, optional: true, label: '(Optional) Feels for temperature over wrists ONLY with back of the hands', need: [{ tool: 'hand', target: 'wristR', gesture: 'tap' }, { tool: 'hand', target: 'wristL', gesture: 'tap' }], after: ['askPain', 'expose'], nudge: 'A quick touch, not a squeeze.', tip: 'Back of your hand on each wrist: a light tap. Wrists only.' },
    { id: 'feelElbow', no: '13', section: 3, optional: true, label: '(Optional) Palpates elbow joints for tenderness/synovitis', need: [press('elbowR', 500), press('elbowL', 500)], after: ['askPain', 'expose'], nudge: 'You could start higher up.', tip: 'Press gently on both elbows.' },
    { id: 'feelWrist', no: '14', section: 3, critical: true, label: 'Palpates wrist joints for tenderness/synovitis', need: [press('wristR', 500), press('wristL', 500)], after: ['askPain', 'expose'], nudge: 'Work from the wrist down.', tip: 'Hold each wrist and feel the joint line with both thumbs.' },
    { id: 'squeeze', no: '15', section: 3, label: 'Squeeze test over MCPJs', need: [press('mcpR', 500), press('mcpL', 500)], after: ['askPain', 'expose'], nudge: 'A gentle handshake can say a lot.', tip: 'Hold across the knuckles of each hand and squeeze gently. Let go when he winces.' },
    { id: 'feelMcp', no: '16', section: 3, critical: true, label: 'Palpates individual MCPJs for tenderness/synovitis (2-thumb technique)', need: [wiggle('mcpR'), wiggle('mcpL')], after: ['askPain', 'expose'], nudge: 'A squeeze does not tell you which knuckle.', tip: 'Two thumbs, one joint at a time: rub back and forth along the knuckles of each hand.' },
    { id: 'feelPip', no: '17', section: 3, critical: true, label: 'Palpates individual PIPJs for tenderness/synovitis (4-finger technique)', need: [wiggle('pipR'), wiggle('pipL')], after: ['askPain', 'expose'], nudge: 'Next row of joints.', tip: 'Four fingers around each joint, pressing in turn: rub back and forth along the middle row.' },
    { id: 'feelDip', no: '18', section: 3, label: 'Palpates individual DIPJs for tenderness/synovitis (4-finger technique)', need: [wiggle('dipR'), wiggle('dipL')], after: ['askPain', 'expose'], nudge: 'One row to go.', tip: 'The same grip on the end joints. Rheumatoid arthritis usually spares them; psoriatic and osteoarthritis do not.' },

    { id: 'function', no: '19', section: 4, critical: true, label: 'Assesses hand/finger function: gross function (e.g. turning a door knob, unscrewing a cap), fine function (e.g. picking up a coin/pen)', need: [say('gripTask'), look(['hands', 'fingersR', 'fingersL'], { act: 'grip' })], after: ['expose'], nudge: 'What can he still do with them?', tip: 'One big task and one small one: unscrew a cap, pick up a coin.' },
    { id: 'tinel', no: '20', section: 4, optional: true, label: "(Optional) Tests for Tinel's sign", need: [{ tool: ['percuss', 'hammer'], target: ['wristR', 'wristL'], gesture: ['tap', 'hold'] }], after: ['askPain', 'expose'], nudge: 'A nerve runs through the wrist.', tip: 'Tap over the carpal tunnel. Tingling in the thumb, index and middle fingers is positive.' },

    offer('neurovascular', '21', 5, 'offerNeurovascular', 'Offers to do a neurovascular examination of the upper limbs'),
    offer('otherJoints', '22', 5, 'offerOtherJoints', 'Offers to examine the shoulders and joints of the lower limb'),
    { id: 'wash2', no: '23', section: 5, label: 'Washes hands after examination', need: [{ target: 'handrub' }], after: ['expose'], nudge: 'Finish the way you started.', tip: 'Hand rub again before you present.' },
    { id: 'comfort', no: '24', section: 5, label: 'Ensures patient comfort throughout the examination', need: [say('comfortable')], nudge: 'How is he doing?', tip: 'Ask him. Any point in the station counts.' },
  ],
  findingPool: ['Ulnar deviation at the MCP joints', 'Swan-neck deformities', 'Boggy, tender wrists and MCP joints on both sides', 'Rheumatoid nodules at the elbows', 'Reduced wrist movement on both sides', 'Nail pitting and onycholysis', 'Scaly plaques at the elbows and hairline', 'Dactylitis of the right index finger', 'Soft, tender swelling of the right DIP joints', "Heberden's nodes", "Bouchard's nodes", 'Squaring at the base of both thumbs', 'Gouty tophi', 'Finger drop on the right', 'Triggering of the right ring finger', "Positive Tinel's sign", 'No synovitis in the wrists or fingers', 'Full fist on both sides'],
  diagnosisPool: ['Rheumatoid arthritis', 'Psoriatic arthritis', 'Osteoarthritis of the hands', 'Chronic tophaceous gout', 'Carpal tunnel syndrome', 'Normal hand examination'],
  cases: [
    c({ id: 'hand-ra', name: 'Mr Sim', age: 59, stem: 'Mr Sim, 59, has had stiff, sore hands for ten years. They take two hours to loosen up each morning. Please examine his hands.', heartRate: 80, respRate: 15, diagnosis: 'Rheumatoid arthritis', tender: 'mcpR',
      look: { raHands: true },
      signs: {
        ...handsLook('The fingers drift towards the little finger at swollen knuckles, and several have swan-neck deformities. The nails are normal.'),
        ...lr('look:palm', 'The small muscles are wasted. No scars or palmar erythema.'),
        ...lr('look:elbow', 'Firm lumps under the skin below the elbow: rheumatoid nodules. No plaques.'),
        ...lr('hand:wrist', 'Boggy and tender: synovitis.'), ...lr('hand:wrist', 'Warmer than the forearm.', '!tap'),
        ...lr('hand:mcp', 'Boggy and tender. You cannot feel the joint lines: synovitis.'), ...lr('hand:mcp', 'He winces at a gentle squeeze.', '!hold'),
        ...lr('hand:pip', 'Slightly boggy and tender.'),
      },
      moves: { prayer: 'The palms do not meet, and both wrists stop well short of a right angle.', reversePrayer: 'Both wrists stop early. It hurts.', fist: 'The fingertips do not reach the palm on either side. No triggering.', grip: 'The cap takes three tries. He drags the coin to the edge of the table to pick it up.' },
      findings: ['Ulnar deviation at the MCP joints', 'Swan-neck deformities', 'Boggy, tender wrists and MCP joints on both sides', 'Rheumatoid nodules at the elbows', 'Reduced wrist movement on both sides'] }),
    c({ id: 'hand-psa', name: 'Mr Gopal', age: 43, stem: 'Mr Gopal, 43, has a swollen finger and says his dandruff shampoo is not working. Please examine his hands.', heartRate: 74, respRate: 14, diagnosis: 'Psoriatic arthritis', tender: 'dipR',
      signs: {
        'look:face': 'Average build. Red, scaly patches along the hairline.',
        ...handsLook('The right index finger is swollen like a sausage, and the right end joints are puffy. The nails are pitted and lifting off their beds.'),
        'look:palmR': 'The index finger is swollen along its whole length. No scars or palmar erythema.',
        ...lr('look:elbow', 'Red plaques with silvery scale over the point of the elbow. No nodules.'),
        'hand:pipR': 'The index finger is tender and swollen, joint and all. The others are normal.', 'hand:dipR': 'Soft, tender swelling of the end joints.',
      },
      moves: { fist: 'The right index finger stays half open. The others close. No triggering.', grip: 'The cap comes off. He picks up the coin with his thumb and middle finger.' },
      findings: ['Nail pitting and onycholysis', 'Scaly plaques at the elbows and hairline', 'Dactylitis of the right index finger', 'Soft, tender swelling of the right DIP joints'] }),
    c({ id: 'hand-oa', name: 'Mr Foo', age: 72, stem: 'Mr Foo, 72, a retired carpenter, has aching fingers that are worse by evening. Please examine his hands.', heartRate: 72, respRate: 14, diagnosis: 'Osteoarthritis of the hands',
      signs: {
        ...handsLook('Hard lumps at the end and middle finger joints on both hands, and both thumb bases look square. The nails and skin are normal.'),
        ...lr('hand:pip', "Hard, bony lumps: Bouchard's nodes. Not boggy."), ...lr('hand:dip', "Hard, bony lumps: Heberden's nodes. Not boggy."),
      },
      moves: { fist: 'The fingertips stop just short of the palm on both sides. No triggering.', grip: 'The cap makes him grimace at the thumb. He manages the coin.' },
      findings: ["Heberden's nodes", "Bouchard's nodes", 'Squaring at the base of both thumbs', 'No synovitis in the wrists or fingers'] }),
    c({ id: 'hand-normal', name: 'Mr Nizam', age: 29, stem: 'Mr Nizam, 29, jammed a finger playing basketball a month ago. It feels fine now. Please examine his hands.', heartRate: 64, respRate: 13, diagnosis: 'Normal hand examination',
      findings: ['No synovitis in the wrists or fingers', 'Full fist on both sides'] }),
  ],
};
