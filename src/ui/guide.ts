/** Turns the engine's remaining Match into an instruction in game terms (Easy), and says what to light up. */
import { PHRASES } from '../content';
import type { Context, Match, Pose, Target, Tool, View } from '../types';
import { partName, VIEWS } from './names';

export interface Todo {
  text: string;
  tool?: Tool; view?: View; speak?: string; // what to pulse; speak = phrase id
  targets: Target[] | null; move?: Pose;    // what the scene should glow
}

const TOOL_NAME: Record<Tool, string> = { look: 'Look', hand: 'Hand', percuss: 'Percuss', diaphragm: 'Diaphragm', bell: 'Bell', move: 'Move' };
const MOVES: Record<Pose, string> = {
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
  carotidR: 'right carotid', carotidL: 'left carotid', flankR: 'right flank', flankL: 'left flank', renalR: 'belly just above and to his right of the umbilicus', renalL: 'belly just above and to his left of the umbilicus', sacrum: 'sacrum', shinR: 'lower shin', shinL: 'lower shin',
  parotidR: 'right cheek, in front of the ear', parotidL: 'left cheek, in front of the ear', wristR: 'right wrist', wristL: 'left wrist',
};
export function spotName(t: Target): string {
  const known = SPOTS[t];
  if (known) return known;
  const zone = /^(ant|post|axilla)(Upper|Mid|Lower|Base)?([RL])$/.exec(t);
  if (!zone) return partName(t).toLowerCase();
  const side = zone[3] === 'R' ? 'right' : 'left';
  if (zone[1] === 'axilla') return `${side} axilla`;
  if (zone[2] === 'Base') return `${side} lung base`;
  return `${side} ${zone[2]!.toLowerCase()} ${zone[1] === 'ant' ? 'front of chest' : 'back'}`;
}

const list = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const phraseText = (id: string) => PHRASES.find((p) => p.id === id)?.text ?? id;
const viewName = (v: View) => VIEWS.find((x) => x[0] === v)![1];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function todo(
  m: Match, ctx: Context, tool: Tool,
  see: { visible: (t: Target) => boolean; bestView: (t: Target, p: Pose) => View },
): Todo {
  const speak = (id: string): Todo => ({ text: `Press Speak and choose “${phraseText(id)}”.`, speak: id, targets: null });
  const move = (pose: Pose): Todo => ({ text: `Pick Move, then ${MOVES[pose]}.`, tool: 'move', move: pose, targets: null });
  if (m.phrase) return speak(m.phrase);
  if (m.becomes) return move(m.becomes);

  // the position and instructions come before the hands-on part
  const poses = list(m.pose);
  if (poses.length && !poses.includes(ctx.pose)) return move(poses[0]);
  if (m.armsOut && !ctx.armsOut) return speak('armsOut');
  const breaths = list(m.breath);
  if (breaths.length && !breaths.includes(ctx.breath)) {
    const by = { in: 'breatheInHold', out: 'breatheOutHold', deep: 'deepBreaths', ninetyNine: 'sayNinetyNine', normal: 'breatheNormally' } as const;
    return speak(by[breaths[0]]);
  }

  const targets = list(m.target);
  const t: Target = targets[0] ?? 'chest';
  const tools = list(m.tool);
  const gestures = list(m.gesture);
  const views = list(m.view);
  let view: View | undefined;
  if (views.length) { if (!views.includes(ctx.view)) view = views[0]; }
  else {
    const best = see.bestView(t, ctx.pose);
    if (best !== ctx.view && (ctx.view === 'side' || !see.visible(t))) view = best;
  }
  const first = view ? `Open View and choose ${viewName(view)}. ` : '';

  if (t === 'handrub') return { text: `${first}Tap the hand-rub dispenser by the bed.`, view, targets: ['handrub'] };
  if (t === 'gown') return { text: `${first}Pick the Hand and drag the gown off him.`, view, tool: 'hand', targets: ['gown'] };

  const use: Tool = tools.includes(tool) ? tool : tools[0] ?? 'hand';
  const pick = `${first}Pick ${use === 'look' || use === 'percuss' ? '' : 'the '}${TOOL_NAME[use]}, then `;
  const where = `the ${spotName(t)}`;
  let how: string;
  if (gestures.includes('link') || m.to) how = `drag from ${where} to the ${spotName(list(m.to)[0])}.`;
  else if (gestures.includes('drag')) how = `drag ${m.dir ?? 'along'}${m.dir ? 'wards from' : ''} ${where}.`;
  else if (gestures.includes('tap') && !gestures.includes('hold')) how = `tap ${where}.`;
  else if (use === 'percuss') how = `tap ${where}.`;
  else {
    const ms = m.minMs ?? 0;
    const fast = t.startsWith('wrist') || (use === 'look' && t === 'chest');
    how = fast && ms >= 1500 ? `hold on ${where} until the clock reads ${Math.ceil((ms * 10) / 1000)} s.`
      : ms >= 1500 ? `hold on ${where} for ${Math.ceil(ms / 1000)} s or more.`
      : `press and hold on ${where}.`;
  }
  const to = list(m.to);
  return { text: cap(pick + how), tool: use, view, targets: [...targets, ...to] };
}
