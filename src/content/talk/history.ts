import type { TalkStation } from '../../types';
import { cardMaker } from '../../engine/talk';

/** Cards that only apply when the patient is female. Asking a man is free and scores nothing. */
export const FEMALE_ONLY = ['h-menses'];

const c = cardMaker(['hist-lim', 'hist-rajan', 'hist-hafiz']);

export const history: TalkStation = {
  id: 'history', group: 'talk', short: 'History', title: 'History taking', tagline: 'He will tell you everything. Eventually.', parMs: 7 * 60_000,
  sections: ['Who and what', 'Presenting illness', 'Drugs and treatment', 'Past history', 'Social history', 'Family and systems', 'Wrapping up'],
  cards: [
    c('h-demo', '1', 0, 'Demographics', 'Hello, I am a medical student. May I check your name, age, race and sex?', [
      'Lim Boon Kiat, 58, Chinese. {Male, last I checked.|Female, last I checked.}',
      'Rajan, 46, Indian, {male|female}. Sorry, let me cough this way.',
      'Hafiz, 34, Malay, {male|female}. Hungry, if that goes on the form.',
    ], 'Name, age, race and sex. Say who you are first.', { critical: true }),
    c('h-ps', '2', 0, 'Presenting symptom and duration', 'What brought you in today, and how long has it been going on?', [
      'Chest tightness, doctor. Three months already. I blamed the seat belt.',
      'This cough. Two months. My colleagues know I am coming before they see me.',
      'Pain in the upper tummy, about six weeks. Bad advertisement for a chef.',
    ], 'Get the symptom in his own words, and always the duration.', { critical: true }),

    c('h-site', '3.1', 1, 'Site, character, radiation', 'Where exactly is it, what does it feel like, and does it go anywhere?', [
      'Middle of the chest, like someone sitting on it. Goes down the left arm.',
      'Deep in the chest. Wet cough, yellow phlegm. It goes nowhere, like my lane on the PIE.',
      'Here, just below the breastbone. Burning, gnawing. It stays put.',
    ], 'SOCRATES starts here: Site, Onset, Character, Radiation…'),
    c('h-onset', '3.1', 1, 'Onset and timing', 'How did it start, and when does it come on?', [
      'When I climb the overhead bridge. Five minutes, then gone. Never when I am sitting.',
      'Crept up slowly. Worst at night and early morning. Every single day now.',
      'Comes on slowly, two or three hours after food. Wakes me at 2 am.',
    ], '…then the T of SOCRATES. Ask what he was doing when it came on.'),
    c('h-better', '3.1', 1, 'Better, worse, how bad', 'What makes it better or worse, and how bad is it out of ten?', [
      'Rest fixes it. Stairs and big meals make it worse. Six out of ten.',
      'Cough syrup does nothing. Talking makes it worse, so my {wife|husband} is very happy. Four.',
      'Food and antacid help, for a while. An empty stomach is the worst. Seven.',
    ], 'Exacerbating factors, alleviating factors, severity. That completes SOCRATES.'),
    c('h-assoc', '3.2', 1, 'Associated symptoms', 'Have you noticed anything else along with it?', [
      'A bit breathless and sweaty when it comes. No fainting, no palpitations.',
      'Night sweats, no appetite, lost six kilos. Last week, some blood in the phlegm.',
      'Bloated, a bit nauseous. No vomiting, no black stools, no weight loss. I checked. I am a chef.',
    ], 'Ask for the red flags by name. Patients rarely volunteer them.', { critical: true }),
    c('h-prev', '3.3', 1, 'Previous similar episodes', 'Has anything like this happened before?', [
      'Never. My chest and I have had a peaceful 58 years.',
      'No. Normal coughs last a week. This one has signed a lease.',
      'Once, two years ago, after a back injury. It went away by itself.',
    ], 'If it has, ask what was found and what helped.'),
    c('h-dx', '3.4', 1, 'Pin down the diagnosis', 'Let me ask a few more questions to work out what this is.', [
      'Only when I exert myself, gone when I rest. Breathing in does not change it.',
      'My uncle at home had this same cough. He was on tablets for six months.',
      'Eating settles it, then it comes back hungry. I take painkillers for my back most days.',
    ], 'Put the story together out loud: the likeliest answer, then what else it could be.', {
      options: ['Asthma', 'Peptic ulcer', 'Pulmonary tuberculosis', 'Stable angina'],
      right: ['Stable angina', 'Pulmonary tuberculosis', 'Peptic ulcer'],
      why: 'Tightness on effort that rest relieves is angina. A cough over two weeks with weight loss, night sweats and a contact is TB until proven otherwise. Upper abdominal pain tied to meals and painkillers is a peptic ulcer. Wheeze that varies day to day is asthma.',
    }),
    c('h-effect', '3.5', 1, 'Effect on daily life', 'How is this affecting you, at home, at work, in yourself?', [
      'I turn down fares with luggage now. And I am scared to carry my grandson.',
      'I sleep in the living room so the rest can sleep. A bit lonely, honestly.',
      'I cannot taste-test properly. My laksa has lost its confidence. So have I.',
    ], 'Physical, psychological and social. One open question, then listen.'),

    c('h-tx', '4.1', 2, 'Treatment so far', 'What have you taken or tried for this so far?', [
      'Axe oil on the chest. My chest now smells excellent.',
      'Pharmacy cough syrup, then a week of antibiotics from the GP.',
      'Antacid tablets. I go through a strip every two days.',
    ], 'Current treatment for the presenting illness, including what he bought himself.'),
    c('h-response', '4.2', 2, 'Response to treatment', 'Did any of that help?', [
      'The axe oil, no. Sitting down, yes.',
      'The antibiotics did nothing. The syrup made me sleepy and still coughing.',
      'Antacid gives me one good hour. Then it clocks back in.',
    ], 'Response to the current or previous plan. A failed treatment is a clue.'),
    c('h-drugs', '4.3', 2, 'Other medicines, OTC, TCM', 'What else do you take? Prescribed, over the counter, supplements, traditional medicine?', [
      'Amlodipine 5 mg every morning for blood pressure, four years. No side effects. No herbs.',
      'Metformin 500 mg twice a day for diabetes, when I remember. It upset my tummy at first.',
      'Preventer inhaler twice a day. And naproxen from the pharmacy, most days, for my back.',
    ], 'Dose, duration, indication and side effects. Ask about over-the-counter and alternative medicine by name.'),
    c('h-pastdrugs', '4.4', 2, 'Past medicines', 'Any medicines or treatments you used to be on and stopped?', [
      'Another pressure pill, enalapril. It gave me a cough, so they changed it.',
      'No. This is my first time collecting medicine as a hobby.',
      'Omeprazole for two weeks, two years ago. It worked. Then I forgot about it.',
    ], 'Only if relevant, but ask why it was stopped.'),
    c('h-allergy', '4.5', 2, 'Drug allergies', 'Any drug allergies or bad reactions? What happened?', [
      'Penicillin. When I was 20. Rash everywhere, face swollen, straight to A&E.',
      'None at all. I am allergic to paperwork only.',
      'Augmentin gave me loose stools. Just that. Finished the course on the toilet.',
    ], 'Ask what actually happened. A rash with swelling is an allergy. An upset stomach is a side effect.', {
      critical: true, options: ['No reaction', 'Side effect', 'True allergy'], right: ['True allergy', 'No reaction', 'Side effect'],
      why: 'Rash, swelling, wheeze or collapse suggests a true allergy. Loose stools or nausea is a side effect: record it, but it does not rule the drug out.',
    }),

    c('h-pmh', '5.1', 3, 'Past illness, surgery, admissions', 'Any medical conditions, operations or hospital stays?', [
      'High blood pressure. Appendix out at 19. That is the whole album.',
      'Diabetes, five years. No operations. I do not like needles, so good choice of illness.',
      'Asthma since I was small. No operations. One night in hospital when I was nine.',
    ], 'Three questions in one: conditions, surgeries, hospitalisations.', { critical: true }),
    c('h-chronic', '5.2', 3, 'Chronic illness: diagnosis, treatment', 'How was that condition found, and how is it being treated now?', [
      'Polyclinic health screening, four years ago. One tablet every morning.',
      'Blood test at a work medical. Metformin, and they told me to cut the teh tarik.',
      'Childhood wheeze. The clinic diagnosed it. Preventer inhaler, morning and night.',
    ], 'For each chronic illness: how it was diagnosed, and how it is managed now.'),
    c('h-control', '5.2', 3, 'Chronic illness: control, complications', 'How well controlled is it? Any problems from the disease or from its medicines?', [
      'I check at home. Always about 126 over 78. Eyes and kidneys tested fine. No side effects.',
      'Last sugar test, HbA1c 9.8. I skip doses. Feet a bit numb. Eyes? Never checked.',
      'Blue inhaler maybe twice a year. No attacks since school. No side effects.',
    ], 'How well managed, complications of the disease, complications of the medicines.', {
      options: ['Well controlled', 'Poorly controlled'], right: ['Well controlled', 'Poorly controlled', 'Well controlled'],
      why: 'Look for numbers, missed doses and complications. An HbA1c far above 7% is poor control. Home readings below 135/85, or rarely needing a reliever, are good control.',
    }),
    c('h-vaccines', '5.3', 3, 'Immunisations', 'Are your vaccinations up to date?', [
      'Flu jab every year. The nurse gives me a sweet. I am 58 and I take the sweet.',
      'Childhood ones, yes. Flu, no. Always next month.',
      'All done. Food handlers have to take typhoid also.',
    ], 'Easy to forget. Flu and pneumococcal matter with chronic disease.'),
    c('h-menses', '5.4', 3, 'Menstrual and gynaecological', 'May I ask about your periods and any gynaecological problems?', [
      '{Doctor, I think you have the wrong form.|Stopped at 51. No bleeding since. No problems.}',
      '{That one you must ask my wife.|Regular, every 28 days. Last one two weeks ago.}',
      '{Not my department, doctor.|Regular. Last one was last week. Not pregnant.}',
    ], 'For female patients. Last period, regularity, pregnancy, and any bleeding after menopause.'),

    c('h-job', '6.1', 4, 'Occupation', 'What do you do for work?', [
      'Taxi driver, 26 years. I know every toilet in Singapore.',
      'Site supervisor. Dusty, noisy, and everyone needs me at once.',
      'Chef at a hotel. Twelve hours standing. Very glamorous.',
    ], 'Ask what the job involves, and whether he can still do it safely.'),
    c('h-diet', '6.2', 4, 'Diet and exercise', 'Tell me about your meals and how active you are.', [
      'Char kway teow, mostly. Exercise is walking to the char kway teow.',
      'Rice, curry, teh tarik. I used to play cricket. Now I watch cricket.',
      'I eat standing up, at 4 pm and midnight. Exercise is carrying stock pots.',
    ], 'A typical day works better than “do you eat healthily?”'),
    c('h-smoke', '6.3', 4, 'Smoking, alcohol, drugs', 'Do you smoke, drink or use any recreational drugs? How much, and for how long?', [
      'Smoke: 20 sticks a day for 30 years. One beer on Sunday. Drugs, no.',
      'Smoke: 10 sticks a day for 20 years. No alcohol. Drugs, never.',
      'Never smoked. No alcohol. My only drug is sambal.',
    ], 'Ask all three, without judging. Turn cigarettes into pack-years.', {
      options: ['Never smoked', 'Under 20 pack-years', '20 pack-years or more'], right: ['20 pack-years or more', 'Under 20 pack-years', 'Never smoked'],
      why: 'Pack-years = packs a day × years. A pack is 20 sticks, so 10 a day for 20 years is 10 pack-years.',
    }),
    c('h-home', '6.4', 4, 'Finances, support, living conditions', 'Who is at home with you, and how are you managing with money?', [
      'Four-room flat with my {wife|husband} and son. If I do not drive, there is no income.',
      'Seven of us in a three-room flat, my uncle also. We manage. We queue for the toilet.',
      'Rent a room near work. My sister helps if I am stuck. Money is okay.',
    ], 'Finances, who helps, and who shares the air he breathes.'),
    c('h-hobby', '6.5', 4, 'Hobbies, pets, travel', 'Any hobbies or pets? Have you travelled recently, and where?', [
      'I keep songbirds. No travel. The birds would never forgive me.',
      'No pets. Went to Chennai in March for three weeks, for a wedding.',
      'One cat, called Bawang. Batam for a weekend, two months ago.',
    ], 'Only if relevant. For travel, ask where and when.'),
    c('h-sexual', '6.5', 4, 'Sexual history', 'I ask some patients this because it can matter: may I ask about your sexual health?', [
      'Just me and my {wife|husband}, 30 years. And no, I do not take the blue pill.',
      'Married, one partner. I had an HIV test for insurance. Negative.',
      'No partner now. Work is a jealous one.',
    ], 'Only if relevant, and explain why first. Here it can matter: nitrates clash with erectile dysfunction pills, and HIV raises TB risk.'),
    c('h-faith', '6.5', 4, 'Spiritual and religious beliefs', 'Do you have any beliefs that we should know about when planning your care?', [
      'I am Buddhist. I accept blood, medicine and most advice.',
      'Hindu. I would like to finish my prayers before any procedure, please.',
      'Muslim. Is the capsule gelatine halal? And I would like to fast next Ramadan.',
    ], 'Only if relevant. It often changes when and how he takes his medicine.'),

    c('h-marital', '7.1', 5, 'Marital status and children', 'Are you married? Any children?', [
      'Married 30 years, one son, one grandson. The grandson is the boss.',
      'Married, three children. The youngest is four, always on my lap.',
      'Single. My mother mentions it weekly.',
    ], 'Quick to ask, and it tells you who else might be affected.'),
    c('h-fh', '7.2', 5, 'Illness in the family', 'Any illnesses that run in the family, or anyone unwell at home?', [
      'My father had a heart attack at 52. He did not make it to hospital.',
      'My uncle who lives with us finished TB treatment last year.',
      'My grandmother had cataracts. She said I looked handsome until the day they fixed them.',
    ], 'First-degree relatives and their age at onset. For infections, ask about the household.', {
      options: ['Bears on today', 'Not related to today'], right: ['Bears on today', 'Bears on today', 'Not related to today'],
      why: 'A heart attack in a father before 55 raises his own risk. A household TB contact matters just as much. Cataracts in old age do not explain tummy pain.',
    }),
    c('h-systems', '8', 5, 'Systems review', 'I will run through the body from head to toe. Stop me if anything rings a bell.', [
      'Head okay, waterworks okay, bowels like clockwork. Knees complain, but they always do.',
      'Tired, thirsty, up at night to pass urine. Nothing else.',
      'All okay. My back hurts, but you know about my back.',
    ], 'CNS, CVS, Resp, GIT, MSK, Endocrine, Genito-Urinary, Haemato, Reproductive, Breast.'),
    c('h-other', '9', 5, 'Mood and function', 'How has your mood been? And are you managing your usual day-to-day things?', [
      'A bit worried, but I still sing in the taxi. I manage everything myself.',
      'Low, some days. I still enjoy my kids. I can do everything, only slower.',
      'Mood is fine once I have eaten. Same as everyone.',
    ], 'Other relevant history depends on the patient: function and depression in the elderly, development in a child.'),

    c('h-concern', '10', 6, 'His concerns', 'What worries you most about this?', [
      'My father, doctor. One minute he was talking, next minute gone. I am older than he was.',
      'My youngest sleeps next to me. What if I give it to her?',
      'My friend had the same pain. By the time they scoped him it had spread everywhere.',
    ], 'ICE: Ideas, Concerns, Expectations. Wait after you ask. The real answer comes second.', {
      options: ['Dying suddenly', 'Having cancer', 'Infecting the family', 'Losing his job'], right: ['Dying suddenly', 'Infecting the family', 'Having cancer'],
      why: 'Listen for the story behind the worry. He rarely names the fear outright, so say it back to him gently.',
    }),
    c('h-expect', '10', 6, 'His expectations', 'What were you hoping we could do for you today?', [
      'Check my heart properly. And tell me if I can still drive.',
      'Tell me what it is, and whether my kids need a test.',
      'A scope, if I need one. And something so I can sleep past 2 am.',
    ], 'What does he want from this consultation?'),
    c('h-address', '10', 6, 'Address his concerns', 'You told me what worries you. Let me explain what we will do about that. Does it answer your question?', [
      'Yes. An ECG and a proper plan. I feel lighter already. Not my wallet, but me.',
      'So we test me, then test the family. Okay. That I can tell my {wife|husband}.',
      'So probably an ulcer, but you will make sure. Thank you for not laughing.',
    ], 'The sheet asks whether you addressed his concerns and expectations, not only whether you asked.'),
  ],
  decoys: [
    { id: 'd-leading', topic: 'Tell him what it is', ask: 'It is just gas, right? You feel gassy?', reply: 'Er… if you say so, doctor.' },
    { id: 'rude-why', topic: 'Why so late?', ask: 'Why did you wait so long to come?', reply: 'I was scared, lah.' },
    { id: 'd-year', topic: 'What year is it?', ask: 'Can you tell me what year it is?', reply: 'Is this a trick question?' },
    { id: 'd-school', topic: 'PSLE score', ask: 'What was your PSLE score?', reply: 'Wah. Even my mother has stopped asking.' },
    { id: 'd-stairs', topic: 'Bathing', ask: 'Do you need help when you bathe?', reply: 'No thank you, I sing alone.' },
    { id: 'd-tip', topic: 'Favourite hawker stall', ask: 'Where is the best chicken rice?', reply: 'Finally, a serious question. But maybe after?' },
    { id: 'rude-google', topic: 'Did you google it?', ask: 'You googled this already, right?', reply: 'Maybe. A little. Do not be angry.' },
  ],
  cases: [
    { id: 'hist-lim', name: 'Mr Lim', age: 58, stem: 'Mr Lim, 58, drives a taxi and has come about his chest. Please take a full history.',
      summary: { question: 'Present him in one line, please.', options: [
        '58, smoker with hypertension: three months of exertional chest tightness relieved by rest, and a father who died of a heart attack at 52.',
        '58, smoker with hypertension: three months of chest tightness at rest, lasting hours, with no family history.',
        '58, never smoked: chest tightness that is worse on breathing in, after a chest infection.',
        '58, with diabetes: burning chest pain after meals, relieved by antacids.'],
        right: '58, smoker with hypertension: three months of exertional chest tightness relieved by rest, and a father who died of a heart attack at 52.',
        why: 'Age, risk factors, symptom, duration, pattern. Effort brings it on and rest takes it away: stable angina, with early heart disease in the family.' } },
    { id: 'hist-rajan', name: 'Mr Rajan', age: 46, stem: 'Mr Rajan, 46, a site supervisor, has a cough that will not go away. Please take a full history.',
      summary: { question: 'Present him in one line, please.', options: [
        '46, with well controlled diabetes: one week of dry cough and fever after a trip to Batam.',
        '46, with poorly controlled diabetes: two months of cough with blood, night sweats, 6 kg weight loss and a household TB contact.',
        '46, with asthma: two months of wheeze that varies from day to day, better on holiday.',
        '46, with poorly controlled diabetes: two months of cough and ankle swelling, and he cannot lie flat.'],
        right: '46, with poorly controlled diabetes: two months of cough with blood, night sweats, 6 kg weight loss and a household TB contact.',
        why: 'Cough beyond two weeks, haemoptysis, night sweats, weight loss and a contact: treat as possible TB. Diabetes raises the risk. Mask, isolate, investigate.' } },
    { id: 'hist-hafiz', name: 'Mr Hafiz', age: 34, stem: 'Mr Hafiz, 34, is a chef with pain in his upper abdomen. Please take a full history.',
      summary: { question: 'Present him in one line, please.', options: [
        '34, with asthma: six weeks of colicky pain on the right after oily food, with fever.',
        '34, with asthma: six weeks of upper abdominal pain with vomiting blood and black stools.',
        '34, previously well: one day of pain that moved to the right lower abdomen.',
        '34, with asthma: six weeks of gnawing upper abdominal pain eased by food, on regular naproxen, with no red flags.'],
        right: '34, with asthma: six weeks of gnawing upper abdominal pain eased by food, on regular naproxen, with no red flags.',
        why: 'Hunger pain, night waking and regular naproxen suggest a peptic ulcer. No bleeding, vomiting or weight loss. Painkillers like naproxen can also set off asthma.' } },
  ],
};
