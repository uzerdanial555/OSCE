import type { TalkStation } from '../../types';
import { cardMaker, type Wait } from '../../engine/talk';

/** Recall only means something after a gap, so it waits for the phrase and three other questions. */
export const AMT_WAIT: Wait = { card: 'a-recall', first: 'a-phrase', others: 3 };
/** The card that comes with the picture of a doctor and a nurse. */
export const AMT_PICTURE = 'a-job';

const c = cardMaker(['amt-wee', 'amt-fernandez', 'amt-osman']);
const YES = 'Correct', NO = 'Wrong';
const mark = (right: string[], why: string) => ({ options: [YES, NO], right, why });

const now = new Date();
const year = now.getFullYear();
/** Birth year of someone who is `age` today and was born on this day of the year. */
const born = (age: number, month: number, day: number) => year - age - (now < new Date(year, month - 1, day) ? 1 : 0);

export const amt: TalkStation = {
  id: 'amt', group: 'talk', short: 'Mental test', title: 'Abbreviated Mental Test', tagline: 'Ten points, one address, and no helping.', parMs: 3 * 60_000,
  sections: ['Introduce', 'Orientation', 'Memory and knowledge', 'Recall and close'],
  cards: [
    c('a-intro', '1', 0, 'Introduce and explain', 'Hello, I am a medical student. I have some questions to check your memory. Some are easy, some less so. Is that all right?', [
      'Can. If I get them all right, is there a prize?',
      'I taught for forty years. How strange to be on this side of the test.',
      'Ask, ask. I like visitors.',
    ], 'Introduce yourself and explain, so the questions do not feel like an insult.', { critical: true }),
    c('a-year', '2', 1, 'The year', 'What year is it now?', [
      `${year}. The calendar from the clan association is right there at home.`,
      `${year - 11}, I believe. Yes. I am quite sure.`,
      'Nineteen… nineteen eighty-something. Good year, good durians.',
    ], 'One point. The exact year.', mark([YES, NO, NO], 'One point only for the current year.')),
    c('a-time', '3', 1, 'The time', 'Without looking at a clock, about what time is it?', [
      'Feels like five. Before dinner, right?',
      'Just after eight. They have cleared the dinner trays.',
      'Morning. I am waiting for my breakfast.',
    ], 'One point. Within an hour counts. Check it against the time in the case notes.', mark([NO, YES, NO], 'The answer has to be within one hour of the real time. The case notes say 8.10 pm.')),
    c('a-age', '4', 1, 'His age', 'How old are you?', [
      'Seventy-eight. But my hair says sixty.',
      'Eighty-one. I have stopped rounding down.',
      'Eighty-four. The number I remember. The birthday cake also.',
    ], 'One point. Check it against the case notes.', mark([YES, YES, YES], 'One point if it matches the age in the case notes.')),
    c('a-dob', '5', 1, 'Date of birth', 'What is your date of birth?', [
      'Third of March… or fourth of April. My mother said it was raining.',
      `Twelfth of June, ${born(81, 6, 12)}. A Gemini, regrettably.`,
      'Durian season. My father was very happy, two good things.',
    ], 'One point. Day, month and year, checked against the case notes.', mark([NO, YES, NO], 'The date has to match the case notes. A season is charming but scores nothing.')),
    c('a-address', '6', 1, 'Home address', 'What is your home address?', [
      'Block 9, Jalan Cempedak, number 04-12. Lift lobby C.',
      '27 Lorong Rambai. The house with the bougainvillea.',
      'Block 31, Jalan Kuini, number 02-08. Same flat, fifty years.',
    ], 'One point. Check it against the case notes.', mark([YES, YES, YES], 'One point if it matches the address in the case notes.')),

    c('a-phrase', '7', 2, 'Give the memory phrase', 'Please repeat after me and remember it, because I will ask again later: 37 Bukit Timah Road.', [
      '37 Bukit Timah Road. Okay. Locked in.',
      '37 Bukit Timah Road. Posh. Who lives there?',
      '37 Bukit Timah Road. I will put it here, next to the durians.',
    ], 'Say it clearly, have him repeat it, and warn him you will ask again. The sheet prints a 1 here and beside recall, but the test is out of 10: the phrase scores once, at recall.', { critical: true }),
    c('a-where', '8', 2, 'Where are we now?', 'Can you tell me where we are now?', [
      'Hospital, lah. Nobody else has curtains this colour.',
      'In a hospital ward. The food gave it away.',
      'Hospital. The nurse told me. Then I told her.',
    ], 'One point for the place.', mark([YES, YES, YES], 'One point if he can name the place. “Hospital” is enough.')),
    c('a-pm', '9', 2, 'The Prime Minister', 'Who is our country’s Prime Minister?', [
      '(gives the correct name straight away, and has opinions)',
      '(gives the correct name, and spells it for you)',
      '(gives the name of someone who left the job long ago)',
    ], 'One point for the correct name of whoever holds the post today. Know it before you walk in.', mark([YES, YES, NO], 'One point only for the correct name of the current Prime Minister.')),
    c('a-job', '10', 2, 'Jobs in the picture', 'Please look at this picture. What are their jobs?', [
      'This one doctor, with the bag. That one nurse, with the needle. I respect the needle.',
      'A doctor and a nurse. Drawn by neither.',
      'Doctor. And nurse. The nurse looks fierce, like mine.',
    ], 'One point. Show the picture on the sheet: a doctor and a nurse.', mark([YES, YES, YES], 'One point for recognising the doctor and the nurse.')),
    c('a-count', '11', 2, 'Count backwards from 20', 'Please count backwards from 20 down to 1.', [
      '20, 19, 18, 17… (all the way) …3, 2, 1. Blast off.',
      '20, 19, 18, 17… (all the way) …2, 1. Full marks, I trust.',
      '20, 19, 18… 19, 20, 21. Eh. I am going up again.',
    ], 'One point. All the way from 20 to 1. Do not help or join in.', mark([YES, YES, NO], 'One point if he gets from 20 to 1 in the right order.')),

    c('a-recall', '12', 3, 'Recall the memory phrase', 'Earlier I asked you to remember an address. What was it?', [
      'Bukit… Bukit something. So many bukits in Singapore.',
      '37… Bukit Batok Avenue. No?',
      'You gave me an address? Are we going out?',
    ], 'One point. Only after other questions, and with no clues.', mark([NO, NO, NO], 'One point only for the whole phrase: 37 Bukit Timah Road. Nearly does not count.')),
    c('a-thank', '13', 3, 'Thank the patient', 'That is all. Thank you for doing this with me.', [
      'No prize? Next time I bring my own.',
      'You were very clear. I would have given you an A.',
      'Thank you for coming. Come again. Bring durian.',
    ], 'Thank him. It is the last row and an easy tick.'),
  ],
  decoys: [
    { id: 'd-world', topic: 'Spell WORLD backwards', ask: 'Can you spell WORLD backwards?', reply: 'Why? Is it going the wrong way?' },
    { id: 'd-sevens', topic: 'Take 7 from 100', ask: 'What is 100 minus 7? Keep going.', reply: 'You buy, I count the change.' },
    { id: 'd-clock', topic: 'Draw a clock', ask: 'Can you draw a clock face for me?', reply: 'There is one on the wall, you know.' },
    { id: 'd-bath', topic: 'Bathing', ask: 'Do you bathe by yourself?', reply: 'Is that a memory question or a complaint?' },
    { id: 'd-help', topic: 'Give him a clue', ask: 'It starts with “Buk”… “Bukit T”…', reply: 'Oh! Is this charades?' },
    { id: 'rude-forget', topic: 'Forgot already?', ask: 'You forgot that already?', reply: 'I will not forget you said that.' },
  ],
  cases: [
    { id: 'amt-wee', name: 'Mr Wee', age: 78, stem: `Mr Wee, 78, lives at Block 9, Jalan Cempedak, #04-12. Born 3 April ${born(78, 4, 3)}. He left school after Primary 4. It is 8.10 pm. Please do an Abbreviated Mental Test.`,
      summary: { question: 'What did he score, and what does it mean?', options: [
        '7 out of 10. With 4 years of schooling the cut-off is below 7, so this does not suggest impairment.',
        '7 out of 10. With 4 years of schooling the cut-off is below 9, so this suggests impairment.',
        '8 out of 10. Any score above 5 is normal, whatever the schooling.',
        '6 out of 10. With 4 years of schooling the cut-off is below 7, so this suggests impairment.'],
        right: '7 out of 10. With 4 years of schooling the cut-off is below 7, so this does not suggest impairment.',
        why: 'He missed the time, his birthday and the recall. 0 to 6 years of education: below 7 is abnormal. More than 6 years: below 9.' } },
    { id: 'amt-fernandez', name: 'Mr Fernandez', age: 81, stem: `Mr Fernandez, 81, lives at 27 Lorong Rambai. Born 12 June ${born(81, 6, 12)}. He is a retired teacher with 14 years of education. It is 8.10 pm. Please do an Abbreviated Mental Test.`,
      summary: { question: 'What did he score, and what does it mean?', options: [
        '8 out of 10. With more than 6 years of education the cut-off is below 7, so this does not suggest impairment.',
        '9 out of 10. With more than 6 years of education the cut-off is below 9, so this does not suggest impairment.',
        '8 out of 10. With more than 6 years of education the cut-off is below 9, so this suggests impairment.',
        '7 out of 10. The cut-off is the same for everyone, so this does not suggest impairment.'],
        right: '8 out of 10. With more than 6 years of education the cut-off is below 9, so this suggests impairment.',
        why: 'He missed the year and the recall. More than 6 years of education: below 9 is abnormal, so a charming 8 still needs a proper work-up.' } },
    { id: 'amt-osman', name: 'Mr Osman', age: 84, stem: `Mr Osman, 84, lives at Block 31, Jalan Kuini, #02-08. Born 20 July ${born(84, 7, 20)}. He left school after Primary 2. It is 8.10 pm. Please do an Abbreviated Mental Test.`,
      summary: { question: 'What did he score, and what does it mean?', options: [
        '6 out of 10. With 2 years of schooling the cut-off is below 5, so this does not suggest impairment.',
        '4 out of 10. With 2 years of schooling the cut-off is below 7, so this suggests impairment.',
        '4 out of 10. He had little schooling, so the test cannot be used.',
        '5 out of 10. With 2 years of schooling the cut-off is below 9, so this suggests impairment.'],
        right: '4 out of 10. With 2 years of schooling the cut-off is below 7, so this suggests impairment.',
        why: 'He got his age, his address, the place and the picture. 0 to 6 years of education: below 7 is abnormal. The test screens; it does not diagnose. Think of delirium too.' } },
  ],
};
