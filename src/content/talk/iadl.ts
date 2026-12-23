import type { TalkStation } from '../../types';
import { cardMaker } from '../../engine/talk';

const c = cardMaker(['iadl-chua', 'iadl-kamal', 'iadl-desouza']);
const IAD = ['Independent', 'Assistance', 'Dependent'];
const [I, A, D] = IAD;

export const iadl: TalkStation = {
  id: 'iadl', group: 'talk', short: 'Instrumental ADL', title: 'Instrumental ADL assessment', tagline: 'Can he run a household? Remember SHAFT, with three Ts.', parMs: 3 * 60_000,
  sections: ['Introduce', 'Instrumental ADLs', 'Close'],
  cards: [
    c('i-intro', '1', 0, 'Introduce and explain', 'Hello, I am a medical student. May I ask how you manage things around the house and outside?', [
      'Okay. But my daughter will say I am exaggerating.',
      'Go ahead. I have a bus to catch at four, but for you I have time.',
      'Hello, hello. Have we met? Never mind, we have now.',
    ], 'Introduce yourself and explain what you are about to do.', { critical: true }),
    c('i-shop', '2', 1, 'Shopping', 'Do you do your own shopping for food and clothes?', [
      'I choose the fish. My daughter comes along, in case I also choose the whole shop.',
      'Yes, alone. Wet market at 6 am. If you go at 8, only sad vegetables are left.',
      'No more. The helper buys everything. I only eat the evidence.',
    ], 'S of SHAFT. Does he go alone, or does somebody have to come along?', {
      options: IAD, right: [A, I, D], why: 'Independent: takes care of his shopping needs, even if transport is provided. Assistance: can shop but needs someone to accompany him. Dependent: unable to shop.' }),
    c('i-house', '3', 1, 'Housework', 'Who does the housework? Can you do heavy jobs like mopping?', [
      'I mop the whole flat every Sunday. With oldies on the radio. It is a performance.',
      'I wipe tables and fold clothes. Mopping, my son comes over to do. My back has resigned.',
      'I cannot do any now. I lift my feet when they sweep. That is teamwork.',
    ], 'H of SHAFT: Housekeeping. Ask about light and heavy work separately.', {
      options: IAD, right: [I, A, D], why: 'Independent: manages heavy housework such as mopping. Assistance: light housework only, needs help with heavy tasks. Dependent: cannot do any.' }),
    c('i-money', '4', 1, 'Managing money', 'How do you manage your money and pay the bills?', [
      'Kopi money, I handle. The bills and the bank, my daughter does.',
      'All myself. GIRO, CPF, everything. I once argued with the bank over 12 cents. I won.',
      'My children keep the money now. I was giving it all to the pigeon man.',
    ], 'A of SHAFT: Accounting. Daily buying is one thing, bills are another.', {
      options: IAD, right: [A, I, D], why: 'Independent: manages money including complicated finances. Assistance: handles daily buying but needs help with bills or a chequebook. Dependent: unable to handle money.' }),
    c('i-cook', '5', 1, 'Preparing meals', 'Do you prepare your own meals?', [
      'Toast, Milo, half-boiled egg. For a real dinner, my daughter cooks.',
      'I plan it, I cook it, the family comes on Sunday. My rendang takes four hours. Nobody complains twice.',
      'No, I cannot cook now. The stove and I are not allowed to be alone together.',
    ], 'F of SHAFT: Food preparation. A full meal, or just toast and a drink?', {
      options: IAD, right: [A, I, D], why: 'Independent: plans and cooks full meals. Assistance: prepares light foods but cannot cook a full meal alone. Dependent: cannot prepare any.' }),
    c('i-meds', '6', 1, 'Taking medicine', 'How do you take your medicines? Does anyone help you?', [
      'My daughter fills the box with the days on it. Then she calls to check. Then calls again.',
      'I pack my own box on Sundays. Right pill, right time. I set an alarm. It is a rooster.',
      'I cannot manage them at all. The helper puts them in my mouth and waits for me to swallow.',
    ], 'First T of SHAFT: Take medications. Who prepares them, and who does the reminding?', {
      critical: true, options: IAD, right: [A, I, D], why: 'Independent: the right dose at the right time, by himself. Assistance: takes them, but needs reminding or someone to prepare them. Dependent: unable to take medicines himself.' }),
    c('i-phone', '7', 1, 'Using the telephone', 'Can you use the telephone? Look up a number, dial, pick up?', [
      'Of course. I look up the number, I call, I forward good morning flowers to everyone.',
      'Yes. I video call my brother in Malacca. We mostly show each other our ceilings.',
      'When it rings I can answer. To call out, someone must find the number and press for me.',
    ], 'Second T of SHAFT: Telephone. Looking up, dialling and answering are three skills.', {
      options: IAD, right: [I, I, A], why: 'Independent: looks up numbers, dials, receives and makes calls. Assistance: can answer, but needs help getting the number or dialling. Dependent: unable to use the telephone.' }),
    c('i-travel', '8', 1, 'Transportation', 'How do you travel when you go out?', [
      'Bus is okay if my daughter sits next to me. Alone, I once ended up in Tuas.',
      'Bus and MRT, by myself. I know which carriage door is nearest the escalator.',
      'I go by taxi with the helper beside me. She talks to the driver. I look at trees.',
    ], 'Third T of SHAFT: Transportation. Alone, or with someone?', {
      options: IAD, right: [A, I, A], why: 'Independent: drives, or travels alone on buses and taxis. Assistance: can travel but needs someone with him. Dependent: unable to travel.' }),
    c('i-thank', '9', 2, 'Thank the patient', 'Thank you for your time. Is there anything you would like to ask me?', [
      'Tell my daughter I did well. Put it in writing.',
      'No. But come and try the rendang.',
      'Thank you for visiting. Have we met?',
    ], 'Thank him. It is the last row and an easy tick.'),
  ],
  decoys: [
    { id: 'd-dress', topic: 'Dressing', ask: 'Can you get dressed by yourself?', reply: 'This shirt? All my own work.' },
    { id: 'd-toilet', topic: 'Toileting', ask: 'Can you use the toilet by yourself?', reply: 'Yes. Next question, please.' },
    { id: 'd-swallow', topic: 'Swallowing', ask: 'Any trouble swallowing?', reply: 'Only bad news.' },
    { id: 'd-bath', topic: 'Bathing', ask: 'Do you bathe by yourself?', reply: 'Yes, and I do not take requests.' },
    { id: 'd-pm', topic: 'Memory phrase', ask: 'Can you remember an address for me?', reply: 'Why, are you moving house?' },
    { id: 'rude-old', topic: 'Too old for that?', ask: 'Aren’t you too old to be doing that?', reply: 'I have shoes older than you.' },
  ],
  cases: [
    { id: 'iadl-chua', name: 'Mr Chua', age: 74, stem: 'Mr Chua, 74, is a retired bus captain. His daughter has started to do more for him. Please assess his instrumental activities of daily living.',
      summary: { question: 'Sum up his function.', options: [
        'Independent in all instrumental ADLs.',
        'Independent with housework and the phone. Needs assistance with shopping, money, meals, medicines and travel.',
        'Dependent for money, medicines and travel. Independent with the rest.',
        'Needs assistance with all instrumental ADLs, including the phone and housework.'],
        right: 'Independent with housework and the phone. Needs assistance with shopping, money, meals, medicines and travel.',
        why: 'He can take part in everything, but five of the seven need his daughter. New trouble with money, medicines and getting lost deserves a memory assessment.' } },
    { id: 'iadl-kamal', name: 'Mr Kamal', age: 68, stem: 'Mr Kamal, 68, lives alone and wants to keep it that way. Please assess his instrumental activities of daily living.',
      summary: { question: 'Sum up his function.', options: [
        'Independent, except that he needs assistance with heavy housework.',
        'Dependent for housework. Independent with the rest.',
        'Needs assistance with housework, meals and travel.',
        'Independent in all instrumental ADLs, housework included.'],
        right: 'Independent, except that he needs assistance with heavy housework.',
        why: 'He does the light housework himself, so it is assistance, not dependence. He can carry on living alone with a little help on mopping day.' } },
    { id: 'iadl-desouza', name: 'Mr D’Souza', age: 85, stem: 'Mr D’Souza, 85, has dementia and lives with his family and a helper. Please assess his instrumental activities of daily living.',
      summary: { question: 'Sum up his function.', options: [
        'Dependent for all instrumental ADLs, travel and the phone included.',
        'Needs assistance with all instrumental ADLs.',
        'Dependent for most instrumental ADLs. With assistance, he can still answer the phone and travel.',
        'Independent with the phone and travel. Dependent for the rest.'],
        right: 'Dependent for most instrumental ADLs. With assistance, he can still answer the phone and travel.',
        why: 'Name what he can still do as well as what he cannot. The phone and the taxi rides are worth protecting. Check how his carers are coping too.' } },
  ],
};
