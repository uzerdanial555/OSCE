import type { Phrase } from '../types';

/** The same drawer in every station. Some lines are wrong for the station you are in, on purpose. */
export const PHRASES: Phrase[] = [
  { id: 'introduce', category: 'Talk', text: 'Introduce yourself and explain what you will do', reply: 'Okay doctor, go ahead.' },
  { id: 'comfortable', category: 'Talk', text: 'Check he is comfortable', reply: 'Yes, quite comfortable. Thanks for asking.' },
  { id: 'thank', category: 'Talk', text: 'Thank him and offer to help him dress', reply: 'Thank you, doctor. All the best for your exam.' },

  { id: 'deepBreaths', category: 'Instruct', text: 'Take a few deep breaths', reply: 'In… and out…', effect: 'deep' },
  { id: 'breatheInHold', category: 'Instruct', text: 'Breathe all the way in and hold', reply: '(holds it)', effect: 'in' },
  { id: 'breatheOutHold', category: 'Instruct', text: 'Breathe all the way out and hold', reply: '(holds it)', effect: 'out' },
  { id: 'breatheNormally', category: 'Instruct', text: 'Breathe normally', reply: 'Phew.', effect: 'normal' },
  { id: 'sayNinetyNine', category: 'Instruct', text: 'Say "ninety-nine" each time I touch you', reply: 'Ninety-nine. Ninety-nine.', effect: 'ninetyNine' },
  { id: 'armsOut', category: 'Instruct', text: 'Arms straight out, cock your wrists back', reply: 'Like stopping traffic?', effect: 'armsOut' },
  { id: 'cough', category: 'Instruct', text: 'Give me a cough', reply: 'Ahem.' },
  { id: 'followFinger', category: 'Instruct', text: 'Keep your head still and follow my finger', reply: 'Which finger?', act: 'followFinger' },
  { id: 'swallow', category: 'Instruct', text: 'Take a sip of water and swallow', reply: 'Gulp.' },

  { id: 'askPain', category: 'Ask', text: 'Any pain here before I press?', reply: 'I will tell you if it hurts.' },
  { id: 'askGiddy', category: 'Ask', text: 'Any giddiness?', reply: 'No, feeling fine.' },
  { id: 'askDiplopia', category: 'Ask', text: 'Do you see double?', reply: 'Only one of you, doctor.' },

  { id: 'offerVitals', category: 'Offer', text: 'Review vital signs: temperature, BP, HR, respiratory rate, O2 saturation', reply: 'Examiner: "Noted. Carry on."' },
  { id: 'offerRadioFemoral', category: 'Offer', text: 'Examine for radio-femoral delay', reply: 'Examiner: "Not needed today. Carry on."' },
  { id: 'offerPulses', category: 'Offer', text: 'Palpate the remaining peripheral pulses', reply: 'Examiner: "All present. Carry on."' },
  { id: 'offerHepatomegaly', category: 'Offer', text: 'Examine for hepatomegaly', reply: 'Examiner: "Noted. Carry on."' },
  { id: 'offerUrine', category: 'Offer', text: 'Test the urine: dipstick or urinalysis', reply: 'Examiner: "It has been sent. Carry on."' },
  { id: 'offerFundoscopy', category: 'Offer', text: 'Do a fundoscopy', reply: 'Examiner: "Noted. Carry on."' },
  { id: 'offerCervicalNodes', category: 'Offer', text: 'Examine the cervical lymph nodes', reply: 'Examiner: "None felt. Carry on."' },
  { id: 'offerSputum', category: 'Offer', text: 'Review the sputum mug', reply: 'Examiner: "It is empty, mercifully."' },
  { id: 'offerPeakFlow', category: 'Offer', text: 'Do a peak flow measurement', reply: 'Examiner: "Noted. Carry on."' },
  { id: 'offerHernia', category: 'Offer', text: 'Examine the hernia orifices', reply: 'Examiner: "Normal. Carry on."' },
  { id: 'offerPR', category: 'Offer', text: 'Perform a per rectal examination', reply: 'Examiner: "Not today. Carry on."' },
  { id: 'offerGenitalia', category: 'Offer', text: 'Examine the external genitalia', reply: 'Examiner: "Not today. Carry on."' },
  { id: 'offerNeuro', category: 'Offer', text: 'Examine the rest of the neurological system', reply: 'Examiner: "Not needed. Carry on."' },
  { id: 'offerABPI', category: 'Offer', text: 'Measure the ankle-brachial pressure index', reply: 'Examiner: "Not needed. Carry on."' },
  { id: 'offerCorneal', category: 'Offer', text: 'Test the corneal reflex', reply: 'Examiner: "Please do not."' },
];
