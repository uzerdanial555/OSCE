/** Shared contract. Every module codes against this file. Do not change it without the lead. */

export type Tool = 'look' | 'hand' | 'percuss' | 'diaphragm' | 'bell' | 'move';
/** The hand-rub dispenser is a scene object: tapping it with any tool emits tool 'hand', target 'handrub'. */

export type View = 'side' | 'foot' | 'footLow' | 'kneel' | 'head' | 'hands' | 'chest' | 'abdomen' | 'back' | 'legs';
/** footLow = squatting at the foot of the bed. kneel = eye level with the abdomen at the bedside. */

export type Pose = 'supine' | 'semi' | 'sitForward' | 'leftLateral' | 'rightLateral';
/** semi = 45 degrees. sitForward = sat up, leaning forward hugging a pillow, back exposed. */

export type Breath = 'normal' | 'deep' | 'in' | 'out' | 'ninetyNine';
/** in / out = held in full inspiration / expiration. ninetyNine = repeats "ninety-nine". */

export const TARGETS = [
  'handrub', 'gown',
  'face', 'eyes', 'mouth', 'parotidR', 'parotidL',
  'neck', 'trachea', 'carotidR', 'carotidL',
  'hands', 'wristR', 'wristL',
  'chest',                                   // whole front of chest, for looking
  'aortic', 'pulmonary', 'tricuspid', 'mitral', // tricuspid = lower left sternal edge; mitral = apex (5th ICS MCL)
  'parasternal',
  'antUpperR', 'antUpperL', 'antLowerR', 'antLowerL', 'axillaR', 'axillaL',
  'back',                                    // whole back, for looking
  'postUpperR', 'postUpperL', 'postMidR', 'postMidL', 'postBaseR', 'postBaseL',
  'sacrum',
  'abdomen',                                 // whole abdomen, for looking
  'rhc', 'epigastric', 'lhc', 'lumbarR', 'umbilical', 'lumbarL', 'rif', 'suprapubic', 'lif',
  'flankR', 'flankL',                        // far lateral / posterior flank
  'renalR', 'renalL',                        // just above and lateral to the umbilicus
  'shinR', 'shinL',
] as const;
export type Target = (typeof TARGETS)[number];
/** R and L are always the PATIENT's right and left. */

export type Gesture = 'tap' | 'hold' | 'drag' | 'link';
/** tap <350 ms, no travel. hold >=350 ms, no travel. drag = travel, ending off any other target (dir set).
 *  link = travel ending on a different target (to set), e.g. wristR -> wristL. */

export interface Context { view: View; pose: Pose; breath: Breath; exposed: boolean; armsOut: boolean }

/** One physical thing the student did, emitted by the scene on pointer up. */
export interface BodyAction {
  kind: 'body';
  tool: Exclude<Tool, 'move'>;
  target: Target;
  gesture: Gesture;
  ms: number;                 // how long it was held, in real milliseconds
  to?: Target;
  dir?: 'up' | 'down' | 'left' | 'right';
  ctx: Context;
}
export interface SpeechAction { kind: 'speech'; phrase: string; ctx: Context }
export interface PoseAction { kind: 'pose'; pose: Pose; ctx: Context }
export type Action = BodyAction | SpeechAction | PoseAction;

/** ---------- station content ---------- */

/** One thing that satisfies (part of) a step. Omitted fields mean "anything". */
export interface Match {
  tool?: Tool | Tool[];
  target?: Target | Target[];
  gesture?: Gesture | Gesture[];
  to?: Target | Target[];      // links match in either direction
  dir?: BodyAction['dir'];
  minMs?: number;
  phrase?: string;
  becomes?: Pose;              // matches a PoseAction
  view?: View | View[];
  pose?: Pose | Pose[];
  breath?: Breath | Breath[];
  armsOut?: boolean;
}

export interface Step {
  id: string;
  no: string;                  // number on the NUS sheet, e.g. "17"
  label: string;               // wording used in the debrief
  section: number;             // soft order: finishing a later section first still counts, for half points
  need: Match[];               // ALL must be met, in any order
  pairs?: [Target, Target][];  // side-to-side comparison: each pair must be done back to back
  after?: string[];            // hard prerequisites (step ids)
  critical?: boolean;          // missing it caps the grade at B
  tip: string;                 // technique tip for hints and the debrief
  nudge: string;               // first-level hint: hints at the region only
}

export interface Phrase { id: string; category: 'Talk' | 'Instruct' | 'Ask' | 'Offer'; text: string; reply: string; effect?: Breath | 'armsOut' }

export type SoundId =
  | 'heartNormal' | 'heartAS' | 'heartAR' | 'heartMS' | 'carotidNormal' | 'carotidBruit'
  | 'breathNormal' | 'breathReduced' | 'breathBronchial' | 'breathWheeze' | 'breathCrackles'
  | 'voiceNormal' | 'voiceReduced' | 'voiceIncreased'
  | 'bowelNormal' | 'silence';
export type PercussNote = 'resonant' | 'dull' | 'stonyDull' | 'hyper' | 'tympanic';

export interface PatientCase {
  id: string;
  name: string;                // fictional
  age: number;
  stem: string;                // what the examiner's card says
  heartRate: number; irregular?: boolean; respRate: number;
  diagnosis: string;
  /** Sign text revealed when the action is done. Key = `${tool}:${target}`; optional suffix `@pose`, then `#breath`.
   *  The most specific key wins. Percuss and steth keys normally come from notes/sounds instead. */
  signs: Record<string, string>;
  sounds: Partial<Record<string, SoundId>>;   // same key scheme without the tool, e.g. 'mitral@leftLateral'
  notes: Partial<Record<string, PercussNote>>; // e.g. 'postBaseR', 'flankL@rightLateral'
  tender?: Target;             // pressing it hurts: the face winces
  look?: { pallor?: boolean; icterus?: boolean; cyanosis?: boolean; clubbing?: boolean; distended?: boolean; barrel?: boolean; spiderNaevi?: boolean; palmarErythema?: boolean; oedema?: boolean; flap?: boolean };
  findings: string[];          // correct findings to present, taken from the station's findingPool
}

export interface Station {
  id: 'cvs' | 'resp' | 'abdo';
  title: string; tagline: string; sections: string[];
  steps: Step[]; cases: PatientCase[];
  findingPool: string[]; diagnosisPool: string[];
  parMs: number;
}

/** ---------- engine ---------- */

export type Mode = 'practice' | 'ward' | 'exam' | 'drill';
/** Shown to the student as Easy / Normal / Hard.
 *  practice = EASY: guided. Next step, how-to and glowing target always shown. No hearts lost. Grade capped at B.
 *  ward = NORMAL: shows current section name and steps left in it. Hint button (nudge, then the step + glow). Hearts, death, resuscitate.
 *  exam = HARD: no hints, no sections, no per-action feedback, 8 min timer, examiner stops you.
 *  drill: a short run that starts mid-routine on weak steps. */

export type UnsafeCode = 'touchBeforeWash' | 'touchBeforeIntro' | 'exposeBeforeIntro' | 'bothCarotids' | 'pressedTender' | 'palpateNoPainAsk';

export interface ActResult {
  kind: 'step' | 'progress' | 'outOfFlow' | 'notYet' | 'repeat' | 'stray' | 'unsafe' | 'neutral';
  /** step: completed. outOfFlow: completed, late section, half points. progress: part of a multi-part step.
   *  notYet: right idea, prerequisite missing or hold too short. stray: not in this station. neutral: moving about. */
  stepId?: string; points: number; combo: number; hearts: number; score: number;
  unsafe?: UnsafeCode; message?: string; sign?: string; dead?: boolean;
}

export interface Report {
  stationId: string; caseId: string; mode: Mode;
  score: number; bestCombo: number; hearts: number; ms: number;
  completion: number; technique: number; flow: number; comfort: number; // 0..1
  grade: 'S' | 'A' | 'B' | 'C' | 'F'; stars: 0 | 1 | 2 | 3;
  done: string[]; missed: string[]; outOfFlow: string[]; order: string[];
  unsafe: { code: UnsafeCode; message: string }[];
  findings?: { right: string[]; wrong: string[]; missed: string[]; diagnosisRight: boolean };
}

/** What the engine knows about where the student should be. The UI decides how much of it to show per mode. */
export interface Guide {
  step: Step;                  // first unfinished step whose prerequisites are met, in sheet order
  remaining: Match[];          // the parts of it still to do, most useful first
  section: number;             // index into station.sections
  sectionDone: number; sectionTotal: number;
}
/** engine.guide(): Guide | null */

/** ---------- characters ---------- */

/** Who plays the patient. 'regular' = the look that comes with the case. */
export type CharacterId = 'regular' | 'vivian' | 'marcus' | 'mochi';

export type ProfId = 'checks' | 'stripes' | 'redtie';

/** ---------- scene ---------- */

export interface PressInfo { tool: Exclude<Tool, 'move'>; target: Target; ctx: Context; screen: { x: number; y: number } }
export type Reaction = 'wince' | 'relief' | 'giggle' | 'sigh' | 'shiver' | 'happy' | 'shock' | 'talk';

export interface SceneEvents {
  action: (a: BodyAction | PoseAction) => void;
  pressStart: (p: PressInfo) => void;           // finger settled on a target; start sounds / hold clock
  pressEnd: () => void;
  hover: (t: Target | null, screen: { x: number; y: number }) => void; // for the name tag shown while touching
  view: (v: View) => void;
}

export interface SceneAPI {
  readonly ctx: Context;
  on<K extends keyof SceneEvents>(k: K, fn: SceneEvents[K]): () => void;
  load(c: PatientCase, who?: CharacterId): void;                   // resets patient, gown on, supine, view 'side'
  setTool(t: Tool): void;
  setView(v: View): void;
  setPose(p: Pose): void;                       // used by drills to start mid-routine
  setExposed(b: boolean): void;
  applyEffect(e: NonNullable<Phrase['effect']>): void; // breath effects time out after about 12 s
  react(r: Reaction): void;
  setGuide(t: Target[] | null, move?: Pose): void; // soft pulsing glow on these targets, or an arrow for a pose change; null clears
  setEnabled(b: boolean): void;                 // ignore input while a panel is open
  die(): Promise<void>;                         // cartoon: monitor flatlines, a little soul floats up
  revive(): Promise<void>;                      // defib jolt
  cheer(level: 1 | 2 | 3, who?: ProfId): void;  // the professors at the back: nod, clap, jump
  profPos(who: ProfId): { x: number; y: number; visible: boolean };
  screenPos(t: Target): { x: number; y: number; visible: boolean }; // client px; used by tests and FX
  start(): void; stop(): void; dispose(): void;
}
/** src/scene/index.ts must export: createScene(canvas: HTMLCanvasElement): SceneAPI */

/** ---------- audio ---------- */

export type Sfx = 'tick' | 'good' | 'great' | 'bad' | 'heartLost' | 'wash' | 'cloth' | 'bed' | 'select' | 'star' | 'defib' | 'page' | 'win';
export interface AudioAPI {
  unlock(): void;                                // call from the first user gesture
  sfx(s: Sfx, level?: number): void;             // level = combo 1..5, raises pitch
  startMonitor(bpm: number, irregular?: boolean): void; stopMonitor(): void; flatline(): void;
  auscultate(id: SoundId, o: { bpm: number; irregular?: boolean; rr: number; bell: boolean }): void; stopAuscultate(): void;
  percuss(n: PercussNote): void;
  setFlow(combo: number): void;                  // music layers, 0 = quiet
  setMuted(b: boolean): void; readonly muted: boolean;
}
/** src/audio/index.ts must export: createAudio(): AudioAPI */
