/** Turns the engine's remaining Match into an instruction in game terms (Easy), and says what to light up. */
import { PHRASES } from '../content';
import type { Context, Guide, Match, Pose, Station, Step, Target, Tool, View } from '../types';
import { ACT_POSE, phraseFor, TOOL_NAME } from './kit';
import { partName, VIEWS } from './names';

export interface Todo {
  text: string;
  tool?: Tool; view?: View; speak?: string; // what to pulse; speak = phrase id
  targets: Target[] | null; move?: Pose;    // what the scene should glow
}

const MOVES: Partial<Record<Pose, string>> = {
  supine: 'drag down on the bed until he lies flat',
  semi: 'drag up or down on the bed until the backrest reads 45°',
  sitForward: 'drag up on the bed past 60° so he sits forward',
  leftLateral: 'drag sideways to roll him onto his left',
  rightLateral: 'drag sideways to roll him onto his right',
};
const SPOTS: Partial<Record<string, string>> = {
  aortic: 'aortic area', pulmonary: 'pulmonary area', tricuspid: 'lower left sternal edge', mitral: 'apex', parasternal: 'left sternal edge',
  rhc: 'right hypochondrium', lhc: 'left hypochondrium', rif: 'right iliac fossa', lif: 'left iliac fossa',
  epigastric: 'epigastrium', suprapubic: 'suprapubic area', umbilical: 'umbilical area', lumbarR: 'right lumbar area', lumbarL: 'left lumbar area',
  renalR: 'belly just above and to his right of the umbilicus', renalL: 'belly just above and to his left of the umbilicus', sacrum: 'sacrum', shinR: 'right lower shin', shinL: 'left lower shin',
  parotidR: 'right cheek, in front of the ear', parotidL: 'left cheek, in front of the ear',
  pillowHands: 'pillow on his lap', trachea: 'trachea', sternum: 'breastbone, near the top', back: 'back', occiput: 'back of his head', legs: 'legs', feet: 'feet',
  thyroidR: 'right lobe of the thyroid', thyroidL: 'left lobe of the thyroid', thyroidMid: 'middle of the thyroid',
  spineC: 'neck part of the spine', spineT: 'upper back part of the spine', spineL: 'lower back part of the spine',
  dimples: 'low point on the spine, level with the dimples of Venus', tenAbove: 'point 10 cm higher up the spine',
  lump: 'lump', lumpEdge: 'edge of the lump', scrotum: 'scrotum', pubicTubercle: 'pubic tubercle', asis: 'anterior superior iliac spine', deepRing: 'deep inguinal ring',
  axAnt: 'front wall of the armpit', axPost: 'back wall of the armpit', axMed: 'chest side of the armpit', axLat: 'arm side of the armpit', axApex: 'top of the armpit',
  fieldUR: 'point in the air, up and to his right', fieldUL: 'point in the air, up and to his left', fieldLR: 'point in the air, down and to his right', fieldLL: 'point in the air, down and to his left',
};
const QUARTER: Record<string, string> = { UO: 'upper outer quarter', UI: 'upper inner quarter', LO: 'lower outer quarter', LI: 'lower inner quarter', C: 'centre' };
/** For the sided spots: what follows "right" or "left", or a phrase with % where the side goes. */
const SIDED: Record<string, string> = {
  carotid: 'carotid', flank: 'flank', nodes: 'side of the neck, along the lymph nodes', si: 'sacroiliac joint', para: 'muscles just % of the spine', forehead: '% side of the forehead', palm: 'palm',
  biceps: 'biceps tendon, at the elbow crease', triceps: 'triceps tendon, behind the elbow', supinator: 'supinator tendon, thumb side of the forearm',
  patella: 'patellar tendon, just below the knee', achilles: 'Achilles tendon', mcp: 'knuckles', pip: 'middle finger joints', dip: 'end finger joints',
  c5: 'outer side of the % upper arm (C5)', c6: 'thumb (C6)', c7: 'middle finger (C7)', c8: 'little finger (C8)', t1: 'inner side of the % forearm (T1)',
  l2: 'top of the % thigh (L2)', l3: 'inner side of the % knee (L3)', l4: 'inner side of the % shin (L4)', l5: 'top of the % foot (L5)', s1: 'outer edge of the % foot (S1)',
  femoral: 'femoral pulse, in the groin', popliteal: 'back of the % knee', postTibial: 'posterior tibial pulse, behind the ankle bone', dorsalis: 'dorsalis pedis pulse, on top of the foot',
  gsv: 'great saphenous vein, up the inner leg', ssv: 'small saphenous vein, up the calf', sfj: 'saphenofemoral junction, in the groin', groin: 'groin',
};
export function spotName(t: Target): string {
  const known = SPOTS[t];
  if (known) return known;
  const breast = /^breast([RL])(UO|UI|LO|LI|C)$/.exec(t);
  if (breast) return `${QUARTER[breast[2]]} of the ${breast[1] === 'R' ? 'right' : 'left'} breast`;
  const side = t.endsWith('R') ? 'right' : 'left';
  const base = SIDED[t.replace(/[RL]$/, '')];
  if (base) return base.includes('%') ? base.replace('%', side) : `${side} ${base}`;
  const zone = /^(ant|post|axilla)(Upper|Mid|Lower|Base)?([RL])$/.exec(t);
  if (!zone) return partName(t).toLowerCase();
  if (zone[1] === 'axilla') return `${side} axilla`;
  if (zone[2] === 'Base') return `${side} lung base`;
  return `${side} ${zone[2]!.toLowerCase()} ${zone[1] === 'ant' ? 'front of chest' : 'back'}`;
}

/** How many times faster than real life the hold clock runs here. */
export const pace = (tool: Tool, t: Target): number => (t === 'clock' ? 60 : t.startsWith('wrist') || (tool === 'look' && t === 'chest') ? 10 : 1);
export const reads = (seconds: number, t: Target): string =>
  (t === 'clock' ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` : `${Math.floor(seconds)} s`);

const list = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const phraseText = (id: string) => PHRASES.find((p) => p.id === id)?.text ?? id;
const viewName = (v: View) => VIEWS.find((x) => x[0] === v)![1];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const SPOKEN: Partial<Record<Pose, string>> = { sitEdge: 'sitEdge', standing: 'standUp', supine: 'lieDown' };
/** Balance is at stake: stand beside him before asking. */
const NEAR: Record<string, View[]> = { romberg: ['front', 'side', 'behind'], walkForMe: ['front', 'side', 'behind'], tandemWalk: ['front', 'side', 'behind'] };
const GOWN: Record<Station['exposure'], string> = {
  gown: 'drag the gown aside', sleeves: 'drag on the gown to roll the sleeves up', legs: 'drag the gown up to bare the legs', none: 'drag the gown aside',
};

/** The part to do now. The engine only hears about a movement at the next action, so while he is still doing one, use it. */
export function nextPart(g: Guide, ctx: Context): Match {
  const live = ctx.act && g.remaining.find((m) => list(m.act).includes(ctx.act!) && (!m.pose || list(m.pose).includes(ctx.pose)));
  return live || (g.remaining[0] ?? g.step.need[0]);
}

export function todo(
  m: Match, ctx: Context, tool: Tool,
  see: { visible: (t: Target) => boolean; bestView: (t: Target, p: Pose) => View },
  at: { station: Station; step?: Step },
): Todo {
  const { station, step } = at;
  const go = (v: View): string => `Open View and choose ${viewName(v)}. `;
  const speak = (id: string): Todo => {
    const near = list(m.phrase === id ? m.view : undefined).concat(NEAR[id] ?? []);
    if (near.length && !near.includes(ctx.view)) return { text: `${go(near[0])}Be beside him before you ask.`, view: near[0], targets: null };
    return { text: `Press Speak and choose “${phraseText(id)}”.`, speak: id, targets: null };
  };
  const move = (pose: Pose): Todo => {
    const up = ctx.pose === 'sitEdge' || ctx.pose === 'standing';
    if (pose === 'sitEdge' || pose === 'standing') return speak(SPOKEN[pose]!);
    if (up || !station.kit.includes('move')) return speak('lieDown'); // off his feet first, then the bed
    return { text: `Pick Move, then ${MOVES[pose]}.`, tool: 'move', move: pose, targets: null };
  };
  if (m.phrase) return speak(m.phrase);
  if (m.becomes) return move(m.becomes);

  // the position and instructions come before the hands-on part
  const poses = list(m.pose), acts = list(m.act);
  const asked = acts.length && !(ctx.act && acts.includes(ctx.act)) ? phraseFor(acts[0], station, step) : undefined;
  const wrongPose = poses.length > 0 && !poses.includes(ctx.pose);
  if (wrongPose && !(asked && poses.includes(ACT_POSE[acts[0]]!))) return move(poses[0]);
  if (asked) return speak(asked);
  if (m.armsOut && !ctx.armsOut) return speak('armsOut');
  const breaths = list(m.breath);
  if (breaths.length && !breaths.includes(ctx.breath)) {
    const by = { in: 'breatheInHold', out: 'breatheOutHold', deep: 'deepBreaths', ninetyNine: 'sayNinetyNine', normal: 'breatheNormally' } as const;
    return speak(by[breaths[0]]);
  }

  const through = m.through ?? [];
  const tools = list(m.tool), gestures = list(m.gesture), views = list(m.view);
  const options = through.length ? through : list(m.target);
  let view: View | undefined;
  let t: Target = options[0] ?? 'chest';
  if (views.length) { if (!views.includes(ctx.view)) view = views[0]; }
  if (!view) {
    // any of these will do, so prefer one that is on show
    t = options.find((x) => see.visible(x)) ?? t;
    if (!views.length) {
      const best = see.bestView(t, ctx.pose);
      if (best !== ctx.view && (ctx.view === 'side' || !see.visible(t))) view = best;
    }
  }
  const first = view ? go(view) : '';

  if (t === 'handrub') return { text: `${first}Tap the hand-rub dispenser by the bed.`, view, targets: ['handrub'] };
  if (t === 'gown') {
    const how = ctx.exposed ? 'drag the gown to cover him again' : station.manikin ? 'drag the cover aside' : GOWN[station.exposure];
    return { text: `${first}Pick the Hand and ${how}.`, view, tool: 'hand', targets: ['gown'] };
  }

  const use: Tool = tools.includes(tool) ? tool : tools.find((x) => station.kit.includes(x)) ?? (tools[0] || tool);
  const where = `the ${spotName(t)}`;
  const real = (m.minMs ?? 0) / 1000, secs = real * pace(use, t);
  if (t === 'clock') return { text: `${first}Hold the wall clock until it reads ${reads(secs, t)}.`, view, targets: ['clock'] };

  const pick = `${first}Pick ${use === 'look' || use === 'percuss' ? '' : 'the '}${TOOL_NAME[use]}, then `;
  const to = list(m.to)[0];
  let how: string;
  if (through.length) how = 'draw one line through all four glowing points in front of his face, without letting go.';
  else if (to) how = use === 'torch' ? `press on ${where} and swing the light across to the ${spotName(to)}.` : `drag from ${where} to the ${spotName(to)}.`;
  else if (gestures.includes('drag') && !gestures.includes('hold')) {
    how = t.startsWith('sole') ? `stroke along ${where}: drag from the heel towards the toes.`
      : m.dir ? `drag ${m.dir}wards from ${where}.`
      : gestures.includes('wiggle') ? `press on ${where} and drag it somewhere new.`
      : t.startsWith('ankle') ? `press on ${where} and give one quick drag.` : `drag along ${where}.`;
  } else if (gestures.length === 1 && gestures[0] === 'wiggle') how = `press on ${where} and move back and forth.`;
  else if (use === 'cuff' && /^(upperArm|biceps)/.test(t)) {
    how = gestures.includes('tap') ? `tap ${where} to wrap it on.` : `hold it on ${where} to pump it up, then let go and listen. The reading comes at the end.`;
  } else if ((gestures.includes('tap') && !m.minMs) || use === 'percuss' || (!gestures.length && t !== 'pillowHands')) how = `tap ${where}.`;
  else if (t === 'pillowHands') how = 'tap the pillow on his lap, so his hands can rest on it.';
  else {
    how = pace(use, t) > 1 && real >= 1 ? `hold on ${where} until the clock reads ${reads(Math.ceil(secs), t)}.`
      : real >= 0.9 ? `hold on ${where} for ${Math.ceil(real)} s or more.`
      : `press and hold on ${where}.`;
  }
  // light up only what this line talks about; a choice of spots stays a choice
  return { text: cap(pick + how), tool: use, view, targets: through.length ? through : [...options, ...list(m.to)] };
}

/** One short line on the other ways to earn a step, for Easy. Different ways of moving him are not worth a line. */
export function otherWays(step: Step, station: Station): string {
  const ways = [step.need, ...(step.alt ?? [])], keys = ways.map((w) => w.map((m) => JSON.stringify(m)));
  const names = ways.flatMap((way, i) => {
    const m = way.find((_, k) => !keys.some((other, j) => j !== i && other.includes(keys[i][k]))); // what sets this way apart
    if (!m || m.becomes || PHRASES.find((p) => p.id === m.phrase)?.pose) return [];
    if (m.phrase) return [`asking “${phraseText(m.phrase)}”`];
    if (list(m.act).includes('eyesShut')) return ['moving the joint while his eyes are closed'];
    if (list(m.gesture).includes('drag')) return [`dragging ${m.dir ?? 'it'} with the Hand`];
    return [`the ${TOOL_NAME[list(m.tool).find((x) => station.kit.includes(x)) ?? 'hand']}`];
  });
  return names.length > 1 ? `Any one of these counts: ${names.join(', ')}.` : '';
}
