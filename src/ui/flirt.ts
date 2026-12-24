/** Cheeky patient lines. Rules: PG-13, never a hint about the next step, never a false clinical sign. */
import type { CharacterId } from '../types';

type Book = Record<string, string[]>;
/** Keys are step ids (cvs, resp, abdo) or station.step for the rest, or: any (between steps), idle (you are dithering), greet, bye, revive.
 *  Several words are off limits here because they would sound like signs: dizzy, weak, numb, shaking, racing, cold feet. */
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
  // neuro
  'cranial.sit': ['Face to face already. I like how you work.'],
  'cranial.inspect': ['Take your time with this face. It took me years.'],
  'cranial.light': ['A spotlight, just for me? You should not have.'],
  'cranial.rapd': ['Left, right, left. Is this a disco? Shall we dance?'],
  'cranial.fields': ['You wiggle a finger and I look at your nose. Our own secret language.', 'Staring at your nose is part of the test. Enjoying it is my own idea.'],
  'cranial.eom': ['I would follow that finger anywhere.'],
  'cranial.vMotor': ['Hand on my jaw? This is the part where the music starts.'],
  'cranial.vSensory': ['Cotton wool? You do know how to treat a person.'],
  'cranial.vii': ['That was my flirting face. The other two were for the examiner.'],
  'cranial.viii': ['That hum is nice. Your voice is nicer.'],
  'cranial.xi': ['If you wanted your hands on my shoulders, you could have offered a massage.'],
  'cranial.fingerNose': ['Your finger, my nose, your finger. At what point do we exchange numbers?'],
  'ulneuro.foot': ['Admiring the arms? They are available for hugs after four.'],
  'ulneuro.drift': ['Arms out, eyes closed. Is this where you give me a present?'],
  'ulneuro.toneWrist': ['You have a lovely way of holding hands, for a professional.'],
  'ulneuro.biceps': ['Most people just say hello. You brought a hammer. I respect it.'],
  'ulneuro.supinator': ['Careful with that hammer. You are already making an impression.'],
  'ulneuro.powShoulder': ['We could skip the pushing and just slow dance.'],
  'ulneuro.powFingers': ['This is a very complicated way to hold my hand.'],
  'ulneuro.dorsal': ['Good vibrations. The fork is not bad either.'],
  'ulneuro.ddk': ['A round of applause for you. Literally.'],
  'llneuro.foot': ['Yes, they go all the way down.'],
  'llneuro.toneRoll': ['Rolling me like dough? You must be a keen baker. Marry me.'],
  'llneuro.patella': ['I would kick myself if I did not ask for your number.'],
  'llneuro.plantar': ['Footwork like that, and you are still single?'],
  'llneuro.powKnee': ['You push, I push back. Every good romance starts this way.'],
  'llneuro.dorsal': ['You make my toes hum. Clinically. With a fork.'],
  'llneuro.gait': ['Did you enjoy the runway show? There is an encore if you clap.'],
  'llneuro.romberg': ['Eyes closed, and you right beside me. I have had worse evenings.'],
  // joints
  'hand.dorsal': ['No ring. You may write that down in capitals.'],
  'hand.palmar': ['Reading my palm? Does it say anything about a cute medical student?'],
  'hand.wristRom': ['I was praying for someone like you, and look, the form even asks me to.'],
  'hand.feelWrist': ['We are holding hands and the examiner is just letting it happen.'],
  'hand.squeeze': ['One squeeze for hello, two for dinner.'],
  'hand.feelMcp': ['You know my knuckles better than my last three dates did.'],
  'hand.function': ['Found your coin. The reward is one coffee, with me.'],
  'spine.inspect': ['From the front, the side and behind. You are nothing if not thorough.'],
  'spine.gait': ['You asked me to walk away. I only did it so I could walk back.'],
  'spine.spinous': ['Counting my vertebrae? I am told the full set is very fetching.'],
  'spine.paraspinal': ['Keep going. Purely for science.'],
  'spine.lumbar': ['A tape measure? If this is for a suit, I will take one for our wedding.'],
  'spine.occiputWall': ['Up against the wall, and you brought a tape measure. Romance is not dead.'],
  'spine.thoracic': ['Do the twist? Only if you promise me the next dance.'],
  'spine.slr': ['You do lift a person up. By the heel, but still.'],
  // vessels
  'arterial.inspect': ['My legs have never had this much attention. They are flattered.'],
  'arterial.capRefill': ['You are holding my toe. We are well past small talk.'],
  'arterial.pulsesR': ['Looking for my heart? You are starting from the far end, but I admire the plan.'],
  'arterial.pulsesL': ['Eight pulses. You could have stopped at my number.'],
  'arterial.buerger': ['Legs up, legs down. Usually someone buys me brunch after a class like this.'],
  'venous.inspect': ['You walked all the way around me. Do I pass?'],
  'venous.course': ['You are tracing a map. I hope it leads to dinner.'],
  'venous.tapTest': ['Tap tap. Yes, I am in. For you, always.'],
  'venous.trendelenburg': ['A ribbon round my leg. Am I the present or the wrapping?'],
  'venous.perthes': ['Tiptoes. Now I am the right height to ask you out.'],
  // thyroid and blood pressure
  'thyroid.inspect': ['Everyone compliments the eyes. You went straight for the neck. Bold.'],
  'thyroid.swallowLook': ['I have never sipped water with such an audience. Shall we try wine next time?'],
  'thyroid.palpate': ['Standing behind me, hands on my neck. You could at least hum something romantic.'],
  'thyroid.nodes': ['Is this still the examination, or do I get the full spa package?'],
  'thyroid.hands': ['You hold hands like someone who means it.'],
  'thyroid.pulse': ['Thirty whole seconds of hand-holding. People will talk.'],
  'thyroid.shoulders': ['Push harder. I like someone who can hold their own.'],
  'thyroid.eyes': ['Look as long as you need. There is no co-payment for gazing.'],
  'thyroid.lidLag': ['My eyes follow you round the ward anyway. This is just the paperwork.'],
  'thyroid.bruit': ['If you wanted me to whisper something, you only had to ask.'],
  'posturalbp.bpLying': ['A tight hug for my arm. The rest of me is filing a complaint.'],
  'posturalbp.sameArm': ['Back to the same arm. I knew you had a favourite.'],
  'posturalbp.wait': ['Three minutes alone with you, and all we did was watch the clock.', 'Best three minutes of standing around I have ever had.'],
  'posturalbp.bpStanding': ['You put me under pressure and I still like you.'],
  // talking stations: never about the answers
  'history.talk': ['You listen with your whole face. It is a good face.', 'You can ask me the next one slower. I like your voice.', 'So many questions. On a normal date I would get to ask one too.'],
  'badl.talk': ['You ask such personal things, and you have not even bought me kopi.', 'Is there a tray in there for "charming"? Asking for myself.', 'You sort those trays beautifully. Very attractive quality.'],
  'iadl.talk': ['Next you will ask for my phone number. The answer is yes.', 'Is this a survey or an interview for the position of your plus-one?', 'You hold those cards like a professional. Poker, some time?'],
  'amt.talk': ['Do I get a gold star, or do I just get you?', 'I would sit any exam if you were the invigilator.', 'Ten questions, and not one of them is "are you free on Friday".'],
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
    'cranial.inspect': ['This face has closed deals, darling. Take notes.'],
    'hand.dorsal': ['I dressed for this, darling. Down to the bracelet I was told to take off.'],
    'llneuro.gait': ['That was my boardroom walk, darling. You should see the ballroom one.'],
    'arterial.inspect': ['You are allowed to stare, darling. You have a clipboard.'],
    'history.talk': ['I do love a person who asks before they assume, darling.'],
    foot: ['Admiring from a distance? I do look good from the foot of the bed.'],
    any: ['I like a doctor who washes their hands. The bar is low and you are still clearing it.', 'At my age, darling, I know exactly what I want. Currently it is a second opinion. From you.', 'I am a fine vintage. Handle with care, serve at body temperature.'],
    bye: ['You were very thorough. I may have to complain of something else tomorrow.'],
  },
  marcus: {
    'ulneuro.foot': ['The left one is called Bench. The right one is called Press.'],
    'spine.inspect': ['Good angle, right? They are all good angles.'],
    'llneuro.foot': ['You walked to the foot of the bed for the view? Same.'],
    'venous.perthes': ['Calf raises? You and I should train together.'],
    'badl.talk': ['You could spot me any day. In the gym, or across a room.'],
    foot: ['Yes, they are real. You may count them.'],
    percussF: ['Solid, right? That one is bench press.'],
    light: ['Nine regions, six-pack. The maths is your problem.'],
    any: ['I do cardio so I can survive you taking my pulse.', 'My resting heart rate is 52. Was 52. Hi.', 'I lift heavy things, and also your mood, hopefully.', 'You had me at "any pain when I press".'],
    bye: ['Spot me sometime? Or just look at me. That also works.'],
  },
  mochi: {
    'cranial.eom': ['I will chase that finger until I catch it. Then I will keep it.'],
    'llneuro.plantar': ['You touched the sacred beans. By cat law we are now a couple.'],
    'hand.palmar': ['Behold, the beans. Very few people get the palm-side view.'],
    'thyroid.palpate': ['A little higher. Behind the ear. Yes. You are hired.'],
    'spine.paraspinal': ['If you go any lower my tail will give me away.'],
    'amt.talk': ['Ask me who is a good cat. I know that one.'],
    hands: ['Boop. You touched the beans. We are engaged now.'],
    foot: ['Pspsps yourself, doctor.'],
    listen: ['That is the purr. It only does that for you.'],
    any: ['You are the cat’s pyjamas. I should know.', 'I would knock a cup off a table for you.', 'I have nine lives and I would spend them all in this clinic.', 'Scratch behind the ear and I will confess any symptom.'],
    idle: ['*slow blink* That means something, you know.'],
    revive: ['One down, eight to go. Worth it.'],
    bye: ['If I fits, I sits. I choose your clinic.'],
  },
};

/** Outside the first three stations, a joke about these could pass for a sign or an answer. */
const RISKY = /sped up|resting heart|do cardio|\blift\b|chief complaint|symptom|history|under my skin/i;
const SPECIAL = ['greet', 'bye', 'revive'];

const used = new Set<string>();
let last = 0;
export function resetFlirt() { used.clear(); last = 0; }
/** A line for this moment, or null. Keeps a gap between lines so it stays funny. `key` may start with the station: 'ulneuro.biceps', 'badl.idle'. */
export function flirt(who: CharacterId, key: string, now: number, rng: () => number = Math.random): string | null {
  const moment = key.slice(key.indexOf('.') + 1), general = moment !== key;
  const special = SPECIAL.includes(moment);
  if (!special && now - last < 9000) return null;
  const own = OWN[who] ?? {};
  const fresh = (xs: string[] = []) => xs.filter((x) => !used.has(x) && !(general && RISKY.test(x)));
  const at = (b: Book) => fresh(special || moment === 'idle' ? b[moment] : b[key]);
  const here = [...at(own), ...at(own), ...at(SHARED)]; // their own lines come up twice as often
  if (!special && moment !== 'idle' && rng() > (here.length ? 0.75 : 0.3)) return null;
  const pool = here.length || special || moment === 'idle' ? here : [...fresh(own.any), ...fresh(own.any), ...fresh(SHARED.any)];
  if (!pool.length) return null;
  const line = pool[Math.floor(rng() * pool.length)];
  used.add(line); last = now;
  return line;
}
export const ALL_LINES = [SHARED, ...Object.values(OWN)].flatMap((b) => Object.values(b!).flat());
export const linesFor = (who: CharacterId) => ({ own: Object.values(OWN[who] ?? {}).flat(), shared: Object.values(SHARED).flat() });
