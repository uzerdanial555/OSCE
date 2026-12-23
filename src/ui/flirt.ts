/** Cheeky patient lines. Rules: PG-13, never a hint about the next step, never a false clinical sign. */
import type { CharacterId } from '../types';

type Book = Record<string, string[]>;
/** Keys are step ids, or: any (between steps), idle (you are dithering), greet, bye, revive. */
const SHARED: Book = {
  hands: ['You can just say you want to hold hands.', 'Checking for a ring? Good news.'],
  pulse: ['If it is fast, that is on you.', 'Thirty seconds of holding hands. I have had shorter relationships.', 'Count slowly. No rush.'],
  collapsing: ['Hands up already? We only just met.'],
  rrDelay: ['Both hands? Now it is serious.'],
  eyes: ['Careful. People get lost in there.', 'Is that the light, or are you just dazzling?'],
  mouth: ['Say "ah"? You took the word out of my mouth.'],
  jvp: ['Staring at my neck. Are you a doctor or a vampire?'],
  trachea: ['You take my breath away. Literally, a little.'],
  apex: ['Found my heart already? Most people take three dates.', 'That beat has your name on it.'],
  carotidFeel: ['You really know how to get the blood to my head.'],
  mitral: ['Hear that? It is saying your name.', 'Cold stethoscope, warm hands. I like the contrast.'],
  mitralBell: ['Rolling over for you on day one. My friends will talk.'],
  aortic: ['All these valves and you still opened my heart.'],
  leanForward: ['Hold my breath? I have been doing that since you walked in.'],
  rr: ['Watching my chest that closely? Buy me kopi first.'],
  expandF: ['Is this an examination or a hug? Either is fine.'],
  percussF: ['Knock knock. Yes, I am home.', 'Nice rhythm. Do you do weddings?'],
  listenF: ['Take a deep breath, you said. I tried. You were in the way.'],
  sit: ['Hugging a pillow. It is not my first choice of company.'],
  percussB: ['Little to the left. Oh, this is medical. Carry on.'],
  chestWall: ['See anything you like? Clinically, I mean.'],
  asterixis: ['Stop? But we just started.'],
  light: ['Gentle hands. You are a keeper.'],
  liver: ['I would share my liver with you. It is basically a proposal.'],
  spleen: ['Nobody has ever gone looking for my spleen before. I am touched.'],
  kidneys: ['I have two kidneys. One is yours if you ask nicely.'],
  shifting: ['You make me go all over the place.'],
  listen: ['That rumble? Just butterflies. You brought them.'],
  oedema: ['Leaving a lasting impression, are we?'],
  any: [
    'Are you a cannula? Because you got under my skin on the first try.',
    'Are you an ECG? You keep tracing my heart.',
    'You must be a beta agonist. My heart just sped up.',
    'Is this a mini-CEX or a first date? I dressed for both.',
    'My chief complaint is that you have to leave eventually.',
    'I would let you take my history any time. There are some good stories in there.',
    'Do you have a referral for this chemistry?',
    'You are like a good NSAID. You take the edge off.',
    'Prescribe me your number. Once daily, with food.',
    'They said the doctor would be with me shortly. They did not say the doctor would be cute.',
  ],
  idle: ['Lost in thought, or lost in my eyes?', 'Take your time. I like the view.', 'You can stare. It is teaching hours.'],
  greet: ['Well, hello. The bedside manner has already started working.'],
  bye: ['Same time next week? I can find a symptom.', 'I give you ten out of ten. That is not a pain score.'],
  revive: ['I saw a bright light. Then I saw you. Same thing, really.', 'You restarted my heart. You have to take me to dinner now.'],
};
const OWN: Partial<Record<CharacterId, Book>> = {
  vivian: {
    pulse: ['Hold on as long as you like, darling. I cleared my afternoon.'],
    eyes: ['It is the liner. It has ended marriages.'],
    foot: ['Admiring from a distance? I do look good from the foot of the bed.'],
    any: ['I like a doctor who washes their hands. The bar is low and you are still clearing it.', 'At my age, darling, I know exactly what I want. Currently it is a second opinion. From you.', 'I am a fine vintage. Handle with care, serve at body temperature.'],
    bye: ['You were very thorough. I may have to complain of something else tomorrow.'],
  },
  marcus: {
    foot: ['Yes, they are real. You may count them.'],
    percussF: ['Solid, right? That one is bench press.'],
    light: ['Nine regions, six-pack. The maths is your problem.'],
    any: ['I do cardio so I can survive you taking my pulse.', 'My resting heart rate is 52. Was 52. Hi.', 'I lift heavy things, and also your mood, hopefully.', 'You had me at "any pain when I press".'],
    bye: ['Spot me sometime? Or just look at me. That also works.'],
  },
  mochi: {
    hands: ['Boop. You touched the beans. We are engaged now.'],
    foot: ['Pspsps yourself, doctor.'],
    listen: ['That is the purr. It only does that for you.'],
    any: ['You are the cat’s pyjamas. I should know.', 'I would knock a cup off a table for you.', 'I have nine lives and I would spend them all in this clinic.', 'Scratch behind the ear and I will confess any symptom.'],
    idle: ['*slow blink* That means something, you know.'],
    revive: ['One down, eight to go. Worth it.'],
    bye: ['If I fits, I sits. I choose your clinic.'],
  },
};

const used = new Set<string>();
let last = 0;
export function resetFlirt() { used.clear(); last = 0; }
/** A line for this moment, or null. Keeps a gap between lines so it stays funny. */
export function flirt(who: CharacterId, key: string, now: number, rng: () => number = Math.random): string | null {
  const special = ['greet', 'bye', 'revive'].includes(key);
  if (!special && now - last < 9000) return null;
  const own = OWN[who] ?? {};
  const fresh = (xs: string[] = []) => xs.filter((x) => !used.has(x));
  const here = [...fresh(own[key]), ...fresh(own[key]), ...fresh(SHARED[key])]; // their own lines come up twice as often
  if (!special && key !== 'idle' && rng() > (here.length ? 0.75 : 0.3)) return null;
  const pool = here.length || special || key === 'idle' ? here : [...fresh(own.any), ...fresh(own.any), ...fresh(SHARED.any)];
  if (!pool.length) return null;
  const line = pool[Math.floor(rng() * pool.length)];
  used.add(line); last = now;
  return line;
}
export const ALL_LINES = [SHARED, ...Object.values(OWN)].flatMap((b) => Object.values(b!).flat());
