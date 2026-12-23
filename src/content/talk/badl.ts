import type { TalkStation } from '../../types';
import { cardMaker } from '../../engine/talk';

const c = cardMaker(['badl-tan', 'badl-samad', 'badl-pillai']);
const IAD = ['Independent', 'Assistance', 'Dependent'];
const [I, A, D] = IAD;

export const badl: TalkStation = {
  id: 'badl', group: 'talk', short: 'Basic ADL', title: 'Basic ADL assessment', tagline: 'Six letters, one cheerful mnemonic: DEATHS.', parMs: 3 * 60_000,
  sections: ['Introduce', 'Basic ADLs', 'Close'],
  cards: [
    c('b-intro', '1', 0, 'Introduce and explain', 'Hello, I am a medical student. I would like to ask how you manage your daily activities. Is that all right?', [
      'Can, can. Sit down first. You look more tired than me.',
      'Yes. I talk slowly now, but I still talk a lot.',
      'Please do. It beats daytime television.',
    ], 'Introduce yourself and explain what you are about to do.', { critical: true }),
    c('b-dress', '2', 1, 'Dressing', 'Do you pick out your clothes and get dressed by yourself?', [
      'Shirt, no problem. Trousers, my {wife|husband} helps me from the knee down.',
      'My good arm goes in by itself. The other sleeve, and the buttons, my daughter does.',
      'Of course. Shirt ironed also. Standards, you know.',
    ], 'D of DEATHS. Ask about picking clothes, putting them on and taking them off.', {
      options: IAD, right: [A, A, I], why: 'Independent: picks out clothes, dresses and undresses himself. Assistance: needs help, or stays partly undressed. Dependent: completely unable.' }),
    c('b-eat', '3', 1, 'Eating', 'When food is in front of you, can you feed yourself?', [
      'Put the food down and step back, please. Nobody helps me eat.',
      'I use a spoon with my left hand. The meat, somebody must cut for me.',
      'Fork, spoon, fingers, banana leaf. Fully qualified.',
    ], 'E of DEATHS. This is feeding himself, not cooking.', {
      options: IAD, right: [I, A, I], why: 'Independent: feeds himself completely. Assistance: needs help with cutting or utensils. Dependent: cannot feed himself, or needs parenteral feeding.' }),
    c('b-walk', '4', 1, 'Ambulation', 'How do you get around? Do you use an aid, or does someone help you?', [
      'I have the frame, but my {wife|husband} must hold me also. Otherwise I go like bowling pin.',
      'I do not walk since the stroke. The wheelchair and I are very close.',
      'Quad stick, all by myself. To the market and back, faster than the bus.',
    ], 'A of DEATHS, first half. Independent has two versions on the sheet: with an aid and without.', {
      critical: true, options: ['Independent, no aid', 'Independent, with aid', A, D], right: [A, D, 'Independent, with aid'],
      why: 'A stick or frame alone still counts as independent. Needing a person makes it assistance. Completely unable to walk is dependent.' }),
    c('b-transfer', '5', 1, 'Transfer', 'Getting in and out of a bed or chair: can you do that alone?', [
      'I count one, two, three, then somebody must pull. Counting alone does not work.',
      'Two people lift me. They say I am light. They are being kind.',
      'Up and down by myself. My knees make a sound, but nobody is needed.',
    ], 'A of DEATHS, second half: Ambulation and Transfer. A separate row on the sheet.', {
      critical: true, options: IAD, right: [A, D, I], why: 'Independent: in and out of a bed or chair with no human help. Assistance: needs a person. Dependent: cannot transfer and needs lifting.' }),
    c('b-toilet', '6', 1, 'Toileting', 'Can you get to the toilet, use it, and clean up on your own?', [
      'My {wife|husband} walks me there and helps with the trousers. The rest is private.',
      'I use diapers now. The helper changes me. She sings while doing it, so okay.',
      'On my own. With a newspaper. Do not rush me.',
    ], 'T of DEATHS. Getting there, on and off, cleaning and dressing after.', {
      options: IAD, right: [A, D, I], why: 'Independent: gets to, on and off the toilet, cleans and dresses himself. Assistance: needs help getting there or using it. Dependent: completely unable to use the toilet.' }),
    c('b-bath', '7', 1, 'Bathing', 'How about bathing? Which parts do you need help with?', [
      'Someone must help me step into the shower, then wash my legs and feet.',
      'They bathe me on the trolley. Everything. I close my eyes and think of Sentosa.',
      'All myself, only my back I cannot reach. My son scrubs it like a car.',
    ], 'H of DEATHS: Hygiene. Ask which parts, and about getting into the shower.', {
      options: IAD, right: [A, D, I], why: 'Independent still allows help with one body part, such as the back. Help with more than one part, or getting in and out of the shower, is assistance. Completely unable is dependent.' }),
    c('b-swallow', '8', 1, 'Swallowing', 'Any trouble swallowing? Any coughing or choking when you eat or drink?', [
      'No problem. Water, rice, peanuts, my pride. All go down.',
      'Water makes me cough every time. So I take small sips and hope.',
      'Smooth. No coughing, no choking, not even with fish bone soup.',
    ], 'S of DEATHS. Ask about drinks as well as food. Only two trays here.', {
      critical: true, options: ['Intact', 'Impaired'], right: ['Intact', 'Impaired', 'Intact'],
      why: 'Any difficulty swallowing, or coughing and choking with food or drink, is impaired. It is an aspiration risk, so tell someone before the next meal.' }),
    c('b-thank', '9', 2, 'Thank the patient', 'Thank you for telling me all this. Do you have any questions for me?', [
      'Yes. Have you eaten? You ask me, now I ask you.',
      'No questions. You were patient with me. Thank you.',
      'Only one: did I pass?',
    ], 'Thank him. It is the last row and an easy tick.'),
  ],
  decoys: [
    { id: 'd-shop', topic: 'Shopping', ask: 'Do you do your own shopping?', reply: 'I supervise. From here.' },
    { id: 'd-money', topic: 'Managing money', ask: 'Who pays the bills at home?', reply: 'Whoever opens the letter first.' },
    { id: 'd-phone', topic: 'Using the telephone', ask: 'Can you use the phone by yourself?', reply: 'Scammers call me more than my children.' },
    { id: 'd-cook', topic: 'Preparing meals', ask: 'Do you cook for yourself?', reply: 'Why, are you hungry?' },
    { id: 'd-count', topic: 'Count backwards', ask: 'Can you count from 20 down to 1?', reply: 'Is something going to launch?' },
    { id: 'rude-slow', topic: 'Why so slow?', ask: 'Why do you take so long to do things?', reply: 'You wait until you are my age.' },
  ],
  cases: [
    { id: 'badl-tan', name: 'Mr Tan', age: 82, stem: 'Mr Tan, 82, broke his hip two weeks ago and hopes to go home on Friday. Please assess his basic activities of daily living.',
      summary: { question: 'Sum up his function for the discharge team.', options: [
        'Independent in all basic ADLs. Swallowing intact.',
        'Feeds himself, but needs assistance with the other basic ADLs. Swallowing intact.',
        'Dependent for all basic ADLs. Swallowing impaired.',
        'Needs assistance only with bathing. Swallowing impaired.'],
        right: 'Feeds himself, but needs assistance with the other basic ADLs. Swallowing intact.',
        why: 'He needs a person for dressing, walking, transfers, toilet and bathing. Friday is possible if someone trained is at home.' } },
    { id: 'badl-samad', name: 'Mr Samad', age: 76, stem: 'Mr Samad, 76, had a stroke three months ago with right-sided weakness. Please assess his basic activities of daily living.',
      summary: { question: 'Sum up his function. What needs doing first?', options: [
        'Independent with an aid. Refer to physiotherapy for a better stick.',
        'Needs assistance with everything, swallowing intact. Review in a month.',
        'Dependent for most basic ADLs, assistance to dress and eat. Impaired swallow: refer to the speech therapist now.',
        'Dependent for all basic ADLs. Encourage more fluids.'],
        right: 'Dependent for most basic ADLs, assistance to dress and eat. Impaired swallow: refer to the speech therapist now.',
        why: 'Coughing on water after a stroke means a risk of aspiration. That comes before everything else on the list.' } },
    { id: 'badl-pillai', name: 'Mr Pillai', age: 79, stem: 'Mr Pillai, 79, has bad knees and lives with his son in Toa Payoh. Please assess his basic activities of daily living.',
      summary: { question: 'Sum up his function.', options: [
        'Independent in all basic ADLs, walking with an aid. Swallowing intact.',
        'Needs assistance to walk because he uses a stick. Swallowing intact.',
        'Needs assistance to bathe because of his back. Swallowing intact.',
        'Dependent for walking and bathing. Swallowing intact.'],
        right: 'Independent in all basic ADLs, walking with an aid. Swallowing intact.',
        why: 'Two traps: a walking aid is still independent, and so is help with a single body part in the bath.' } },
  ],
};
