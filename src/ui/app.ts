/** Screens and game flow. The rules live in ../engine; this file only shows what happened. */
import type { GameAudio } from '../audio';
import { PHRASES, STATIONS, TALKS } from '../content';
import { createEngine, isOffer, resolveNote, resolveSign, resolveSound, type Engine } from '../engine';
import { getStreak, pickDrill, saveReport, type Drill } from '../engine/storage';
import type {
  Act, Action, Pose, ActResult, BodyAction, Mode, PatientCase, Phrase, PressInfo, Report, SceneAPI, CharacterId, Station, Target, Tool, View,
} from '../types';
import { board } from './board';
import { CAST, cast, reply, setCast, voice } from './cast';
import { bpFor, createCuff } from './cuff';
import { STUDENT_SAYS } from './student';
import { hasVoices, hushVoice, loadVoices, sayAloud, unlockVoices, type Speaker } from './voices';
import { flirt, resetFlirt } from './flirt';
import { ACT_POSE, actOf, drawerFor, TOOL_NAME, weakSide } from './kit';
import { prof, PROF_NAME, resetProfs, type Moment } from './profs';
import { FAKE, loadDeps } from './deps';
import { h, icon } from './dom';
import { partName, VIEWS } from './names';
import { debrief } from './debrief';
import { nextPart, otherWays, pace, reads, todo, type Todo } from './guide';
import { offerRound, type OfferRound } from './offers';
import { talkRound } from './talk';

type Level = Exclude<Mode, 'drill'>;
const LEVELS: [Level, string, string][] = [
  ['practice', 'Easy', 'A guide shows each next step and how to do it. No hearts lost. Best grade B.'],
  ['ward', 'Normal', 'You see the section and steps left. Hints in two stages. Three hearts.'],
  ['exam', 'Hard', 'No hints, no feedback. Eight minutes and three hearts.'],
];
const TENDON = /^(biceps|triceps|supinator|patella|achilles)/;
const READING = /\d+\/\d+ mmHg/;
const CRUMB = 'three-hearts-ui';

interface Prefs { level: Level; muted: boolean; coached: boolean; who: CharacterId; flirty: boolean; voices: boolean }
const prefs: Prefs = { level: 'practice', muted: false, coached: false, who: 'regular', flirty: true, voices: true };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(CRUMB) ?? '{}')); } catch { /* optional */ }
setCast(prefs.who);
const keep = () => { try { localStorage.setItem(CRUMB, JSON.stringify(prefs)); } catch { /* optional */ } };

interface Run {
  station: Station; patient: PatientCase; mode: Mode; drill?: Drill;
  engine: Engine | null; round?: OfferRound; said: Set<string>; dx: string; lost: string[]; maxed?: boolean; fumbles: number;
}

export async function startApp(root: HTMLElement): Promise<void> {
  // ---------- frame ----------
  const canvas = h('canvas', { 'aria-label': 'The patient on the bed' });
  const stage = h('main', { class: 'stage' }, canvas);
  const strip = h('section', { class: 'guide', 'aria-label': 'Guide', hidden: true });
  const hud = h('header', { class: 'hud' });
  const dock = h('nav', { class: 'dock', 'aria-label': 'Examination tools' });
  const fx = h('div', { class: 'fx', 'aria-hidden': 'true' });
  const live = h('div', { class: 'sr', 'aria-live': 'polite' });
  const slips = h('div', { class: 'slips' });
  const layer = h('div', { class: 'layer' });
  const drawer = h('div', { class: 'drawer-wrap' });
  stage.append(slips);
  root.append(hud, strip, stage, dock, drawer, layer, fx, live);

  let scene: SceneAPI, audio: GameAudio;
  let bestView: (t: Target, p: Pose) => View;
  try {
    ({ scene, audio, bestView } = await loadDeps(canvas));
  } catch (e) {
    console.warn(e);
    layer.append(h('div', { class: 'screen' }, h('div', { class: 'sheet' },
      h('h1', {}, 'The ward will not open'),
      h('p', {}, 'This game needs WebGL. Turn on hardware acceleration or try another browser, then reload.'))));
    return;
  }
  audio.setMuted(prefs.muted);
  void loadVoices();
  addEventListener('pointerdown', unlockVoices, { passive: true });
  scene.setStation({ exposure: STATIONS[0].exposure });
  scene.load(STATIONS[0].cases[0]);
  const cuff = createCuff(stage, audio);
  scene.setEnabled(false);
  scene.start();
  addEventListener('pointerdown', () => audio.unlock(), { once: true });
  addEventListener('keydown', () => audio.unlock(), { once: true });
  if (FAKE || import.meta.env.DEV) Object.assign(window, { // hooks for the playtest bot
    __scene: scene,
    __next: () => {
      const g = run?.engine?.guide();
      return g ? { id: g.step.id, ctx: { ...scene.ctx }, match: nextPart(g, scene.ctx), todo: todo(nextPart(g, scene.ctx), scene.ctx, tool, see, { station: run!.station, step: g.step }) } : null;
    },
  });

  let run: Run | null = null;
  let talking: { el: HTMLElement; stop: () => void } | null = null;
  let tool: Tool = 'look';
  let ticking = 0, lastActed = 0, lastPatient = '';
  let pointer = { x: 0, y: 0 };
  let press: { at: number; timer: number; el: HTMLElement } | null = null;
  let tag: HTMLElement | null = null;
  let taps: number[] = [];
  addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; movePress(); }, { passive: true });
  addEventListener('pointerdown', (e) => { pointer = { x: e.clientX, y: e.clientY }; }, { capture: true, passive: true });

  const quiet = () => run?.mode === 'exam';
  const say = (text: string) => { live.textContent = ''; live.textContent = voice(text); };

  // ---------- panels ----------
  function screen(kind: string, label: string, ...kids: Node[]): HTMLElement {
    const el = h('div', { class: `screen ${kind}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': label, tabindex: '-1' }, ...kids);
    layer.replaceChildren(el);
    for (const p of fx.querySelectorAll('.pop')) p.remove(); // a late score must not land on the panel
    root.classList.add('has-panel');
    scene.setEnabled(false);
    for (const n of [hud, strip, stage, dock]) n.inert = true;
    if (talking) talking.el.inert = true;
    el.focus({ preventScroll: true });
    return el;
  }
  function closePanel() {
    layer.replaceChildren();
    root.classList.remove('has-panel');
    for (const n of [hud, strip, stage, dock]) n.inert = false;
    if (talking) talking.el.inert = false; // the cards do the talking: the scene stays hands-off
    else scene.setEnabled(true);
  }
  const muteButton = (cls: string) => {
    const b = h('button', {
      class: cls, type: 'button', 'aria-label': 'Mute sound', 'aria-pressed': String(audio.muted), 'data-mute': true,
      onclick: () => toggleMute(),
    }, icon(audio.muted ? 'muted' : 'sound'));
    return b;
  };
  function toggleMute() {
    audio.setMuted(!audio.muted);
    if (audio.muted) hushVoice();
    prefs.muted = audio.muted;
    keep();
    for (const b of root.querySelectorAll('[data-mute]')) {
      b.setAttribute('aria-pressed', String(audio.muted));
      b.replaceChildren(icon(audio.muted ? 'muted' : 'sound'));
    }
  }

  // ---------- ward (home) ----------
  function home() {
    endRun();
    root.dataset.phase = 'home';
    const streak = getStreak();
    screen('home', 'Ward',
      h('div', { class: 'board' },
        h('div', { class: 'clip', 'aria-hidden': 'true' }),
        h('div', { class: 'title' },
          h('h1', {}, 'Three Hearts'),
          h('span', { class: 'hearts', 'aria-hidden': 'true' }, icon('heart'), icon('heart'), icon('heart'))),
        h('h2', { class: 'ask' }, 'Which system today?'),
        ...board({ open: level, drill: (s, d) => { audio.sfx('page'); card(s, d); } }),
        h('div', { class: 'foot' },
          h('p', {}, streak > 0 ? `${streak}-day streak` : 'No streak yet'),
          h('button', { type: 'button', class: 'link', onclick: about }, 'About'),
          muteButton('round paper'))));
  }

  function about() {
    screen('centre', 'About',
      h('div', { class: 'sheet' },
        h('h2', {}, 'About'),
        h('p', {}, 'Three Hearts is for rehearsing the order and completeness of a physical examination OSCE.'),
        h('ul', {},
          h('li', {}, 'The gestures rehearse the routine, not real technique.'),
          h('li', {}, 'The sounds are schematic.'),
          h('li', {}, 'The checklist is NUS FCP AY25.'),
          h('li', {}, 'Breast and hernia are practised on a plain skills-lab manikin.')),
        h('p', {}, 'Keys: 1 to 8 tools, S speak, H hint, V change view, M mute.'),
        h('button', { type: 'button', class: 'btn primary', onclick: home }, 'Back to the ward')));
  }

  // ---------- difficulty ----------
  function level(station: Station) {
    root.dataset.phase = 'card';
    const drill = station.group === 'talk' ? null : pickDrill(station);
    const panel = screen('centre', 'How hard?',
      h('div', { class: 'sheet' },
        h('h2', {}, station.title),
        h('p', {}, station.tagline),
        ...LEVELS.map(([id, name, blurb]) => h('button', {
          type: 'button', class: 'pick', 'data-level': id, 'aria-current': String(prefs.level === id),
          onclick: () => { prefs.level = id; keep(); card(station); },
        }, h('strong', {}, name), h('span', {}, blurb))),
        drill ? h('button', { type: 'button', class: 'pager wide', 'data-drill': station.id, onclick: () => { audio.sfx('page'); card(station, drill); } },
          h('strong', {}, 'Just the weak steps'), h('span', {}, `${drill.weak.length} from last time`)) : null,
        h('button', { type: 'button', class: 'btn', onclick: home }, 'Back')));
    panel.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true });
  }

  // ---------- examiner's card ----------
  function card(station: Station, drill?: Drill, same?: PatientCase) {
    const pool = station.cases.filter((c) => c.id !== lastPatient);
    const patient = same ?? pool[Math.floor(Math.random() * pool.length)] ?? station.cases[0];
    lastPatient = patient.id;
    const mode = (): Mode => (drill ? 'drill' : prefs.level);
    root.dataset.phase = 'card';
    const rules = drill
      ? `You walk in halfway through. ${drill.weak.length === 1 ? 'One thing is' : `${drill.weak.length} things are`} still to be done well. Do them, then press Finish.`
      : `${LEVELS.find((l) => l[0] === prefs.level)![1]}. ${LEVELS.find((l) => l[0] === prefs.level)![2]}`;
    const lab = !!station.manikin;
    setCast(lab ? 'regular' : prefs.who);
    const talk = station.group === 'talk';
    const go = () => (talk ? converse(station, patient, prefs.level) : begin(station, patient, mode(), drill));
    screen('centre', 'Examiner’s card',
      h('div', { class: 'index-card' },
        h('h2', {}, `${station.title}${drill ? ' drill' : ''}`),
        h('p', { class: 'stem' }, patient.stem),
        lab ? h('p', { class: 'lab' }, 'You are in the skills lab, working on a manikin.') : h('fieldset', { class: 'cast' },
          h('legend', {}, 'Who plays the patient?'),
          h('div', { class: 'faces' }, ...CAST.map((c) => h('button', {
            type: 'button', class: 'face', 'data-who': c.id, 'aria-pressed': String(c.id === prefs.who),
            onclick: () => {
              prefs.who = c.id; keep(); setCast(c.id); audio.sfx('select');
              card(station, drill, patient);
              layer.querySelector<HTMLElement>(`[data-who=${c.id}]`)?.focus({ preventScroll: true });
            },
          }, h('img', { src: `/patients/${c.id}.png`, alt: '', width: '72', height: '72' }), h('span', {}, c.name)))),
          h('p', { class: 'blurb' }, cast().blurb),
          h('label', { class: 'flirty' },
            h('input', { type: 'checkbox', checked: prefs.flirty, onchange: (e: Event) => { prefs.flirty = (e.target as HTMLInputElement).checked; keep(); } }),
            h('span', {}, 'Patient flirts back')),
          hasVoices() ? h('label', { class: 'flirty' },
            h('input', { type: 'checkbox', checked: prefs.voices, onchange: (e: Event) => { prefs.voices = (e.target as HTMLInputElement).checked; if (!prefs.voices) hushVoice(); keep(); } }),
            h('span', {}, 'Voices')) : null),
        h('p', { class: 'rules' }, rules),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn', onclick: () => (drill ? home() : level(station)) }, 'Back'),
          h('button', { type: 'button', class: 'btn primary', 'data-begin': true, onclick: () => (prefs.coached || talk ? go() : coach(go)) }, 'Begin'))));
  }

  // ---------- first-run coach: gestures only, never the order ----------
  function coach(then: () => void) {
    const tips: [string, string, string][] = [
      ['look', 'Hold', 'Pick a tool, then press and hold on the patient to look, feel or listen. The clock shows how long.'],
      ['percuss', 'Tap', 'A tap is a tap. Percussion wants nothing more.'],
      ['hand', 'Drag', 'With the hand you can drag too: along him, or from one side to the other.'],
      ['hammer', 'Back and forth', 'Press on a joint and move back and forth to bend it, or to test how strong it is.'],
      ['move', 'Move him', 'With Move, drag up, down or sideways to change how he lies.'],
      ['speak', 'Talk', 'Speak opens everything you can say, and he will do what you ask. View walks you around the bed.'],
    ];
    let i = 0, timer = 0;
    const done = () => { clearTimeout(timer); prefs.coached = true; keep(); then(); };
    // one panel, updated in place, so focus and the buttons stay put while it advances
    const art = h('div', { class: 'coach-art' }), title = h('h2', {}), text = h('p', { 'aria-live': 'polite' });
    const pips = h('div', { class: 'pips', 'aria-hidden': 'true' }, ...tips.map(() => h('i', {})));
    const forward = h('button', { type: 'button', class: 'btn primary', onclick: () => next() }, 'Next');
    const next = () => (++i < tips.length ? show() : done());
    const show = () => {
      const [ic, name, body] = tips[i];
      art.replaceChildren(icon(ic, 'ico big'));
      title.textContent = name;
      text.textContent = voice(body);
      [...pips.children].forEach((p, n) => p.classList.toggle('on', n <= i));
      forward.textContent = i < tips.length - 1 ? 'Next' : 'Start';
      clearTimeout(timer);
      timer = window.setTimeout(next, 4000);
    };
    screen('centre', 'How to play', h('div', { class: 'sheet coach' }, art, title, text, pips,
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: done }, 'Skip'), forward)));
    show();
  }

  // ---------- the bedside ----------
  function begin(station: Station, patient: PatientCase, mode: Mode, drill?: Drill) {
    root.dataset.phase = 'bedside';
    scene.setStation({ exposure: station.exposure, manikin: station.manikin });
    scene.load(patient, station.manikin ? 'regular' : prefs.who);
    scene.setAct(null);
    scene.showLump(patient.look?.lump ?? null);
    scene.setPose(drill?.pose ?? station.startPose);
    if (drill?.exposed) scene.setExposed(true);
    if (drill?.view) scene.setView(drill.view);
    run = {
      station, patient, mode, drill, said: new Set(), dx: '', lost: [], fumbles: 0,
      engine: createEngine({ station, patient, mode, now: () => performance.now(), ...(drill ? { startAt: drill.startAt } : {}) }),
    };
    lastActed = performance.now();
    slips.replaceChildren();
    resetFlirt(); resetProfs();
    buildHud();
    buildDock();
    guideKey = ''; wanted = null;
    strip.hidden = true;
    scene.setGuide(null);
    setTool('look');
    closePanel();
    refreshGuide();
    audio.startMonitor(patient.heartRate, patient.irregular);
    ticking = window.setInterval(tick, 250);
    updateHud();
  }

  function endRun() {
    clearInterval(ticking);
    run?.round?.stop();
    talking?.stop(); talking?.el.remove(); talking = null;
    cuff.cancel(); audio.forkStop(); hush(); hushVoice();
    endPress();
    hideTag();
    closeDrawer();
    slips.replaceChildren();
    fx.replaceChildren();
    audio.stopMonitor(); audio.stopAuscultate(); audio.setFlow(0);
    run = null;
    wanted = null;
    strip.hidden = true;
    scene.setGuide(null);
  }

  // HUD
  const hearts = h('div', { class: 'life', role: 'img' });
  const score = h('output', { class: 'score', 'aria-label': 'Score' });
  const combo = h('span', { class: 'combo' });
  const clock = h('span', { class: 'clock' });
  function ecg(): SVGElement {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'ecg'); s.setAttribute('aria-hidden', 'true');
    s.setAttribute('viewBox', '0 0 400 16'); s.setAttribute('preserveAspectRatio', 'none');
    let d = 'M0 10';
    for (let x = 0; x < 800; x += 100) d += ` L${x + 30} 10 l5-3 5 3 8 0 4 3 5-12 5 14 4-5 14 0 8-4 8 4 L${x + 100} 10`;
    s.innerHTML = `<path d="${d}" vector-effect="non-scaling-stroke"/>`;
    return s;
  }
  const trace = ecg();
  function buildHud() {
    const exam = run!.mode === 'exam', practice = run!.mode === 'practice';
    hearts.hidden = practice;
    score.hidden = combo.hidden = exam;
    hud.replaceChildren(
      h('button', { type: 'button', class: 'round', 'aria-label': 'Leave and go back to the ward', onclick: leave }, icon('close')),
      hearts,
      h('div', { class: 'tally' }, score, combo, ...(exam ? [h('span', { class: 'mode-tag' }, 'Hard')] : practice ? [h('span', { class: 'mode-tag' }, 'Easy')] : [])),
      clock, muteButton('round'), trace);
  }
  let shownHearts = -1;
  function updateHud() {
    if (!run?.engine) return;
    const s = run.engine.state;
    if (s.hearts !== shownHearts) {
      shownHearts = s.hearts;
      hearts.replaceChildren(...[0, 1, 2].map((i) => icon('heart', i < s.hearts ? 'ico full' : 'ico gone')));
      hearts.setAttribute('aria-label', `${s.hearts} of 3 hearts`);
    }
    score.textContent = String(s.score);
    combo.textContent = `×${s.combo}`;
    combo.dataset.n = String(s.combo);
    const t = Math.floor((s.msLeft ?? s.ms) / 1000);
    clock.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    clock.classList.toggle('low', s.msLeft !== null && s.msLeft < 60_000);
    trace.classList.toggle('flat', s.dead);
  }
  function tick() {
    if (!run?.engine) return;
    updateHud();
    const s = run.engine.state;
    refreshGuide();
    if (s.over) { stopped(); return; }
    if (performance.now() - lastActed > 25_000 && !root.classList.contains('has-panel')) {
      lastActed = performance.now();
      scene.react(scene.ctx.exposed ? 'shiver' : 'sigh');
      chat('idle', 1200);
    }
  }

  // Dock
  const viewLabel = h('span', {});
  const tray = h('div', { class: 'tray', id: 'views', hidden: true });
  let viewButton: HTMLButtonElement, hintButton: HTMLButtonElement;
  function buildDock() {
    tray.replaceChildren(...VIEWS.map(([v, name]) => h('button', {
      type: 'button', 'data-view': v, 'aria-pressed': String(scene.ctx.view === v),
      onclick: () => { scene.setView(v); toggleTray(false); viewButton.focus(); },
    }, name)));
    viewButton = h('button', { type: 'button', class: 'act', 'data-act': 'view', 'aria-expanded': 'false', 'aria-controls': 'views', onclick: () => toggleTray() }, icon('view'), viewLabel);
    hintButton = h('button', { type: 'button', class: 'act', 'data-act': 'hint', onclick: hint }, icon('hint'), 'Hint');
    hintButton.hidden = run!.mode !== 'ward';
    dock.replaceChildren(
      h('div', { class: 'belt', role: 'group', 'aria-label': 'Tools' }, ...run!.station.kit.map((t, i) => h('button', {
        type: 'button', class: 'tool', 'data-tool': t, 'aria-pressed': 'false', 'aria-keyshortcuts': String(i + 1), onclick: () => setTool(t),
      }, icon(t), h('span', {}, TOOL_NAME[t])))),
      h('div', { class: 'acts' },
        viewButton,
        h('button', { type: 'button', class: 'act speak', 'data-act': 'speak', onclick: openDrawer }, icon('speak'), 'Speak'),
        hintButton,
        h('button', { type: 'button', class: 'act', 'data-act': 'finish', onclick: finishTapped }, icon('done'), 'Finish')),
      tray);
    showView(scene.ctx.view);
  }
  function toggleTray(open = tray.hidden) {
    tray.hidden = !open;
    viewButton?.setAttribute('aria-expanded', String(open));
  }
  function showView(v: View) {
    viewLabel.textContent = VIEWS.find((x) => x[0] === v)?.[1] ?? 'View';
    for (const b of tray.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.view === v));
    refreshGuide();
  }
  function setTool(t: Tool) {
    tool = t;
    scene.setTool(t);
    for (const b of dock.querySelectorAll<HTMLElement>('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === t));
    refreshGuide();
  }

  function leave() {
    const resume = () => closePanel();
    screen('centre', 'Leave this patient?',
      h('div', { class: 'sheet' },
        h('h2', {}, 'Leave this patient?'),
        h('p', {}, 'Nothing from this attempt is saved.'),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn', onclick: home }, 'Leave'),
          h('button', { type: 'button', class: 'btn primary', onclick: resume }, 'Keep going'))));
  }

  // ---------- the guide strip: everything on Easy, a section count on Normal, nothing on Hard ----------
  let wanted: Todo | null = null;
  let guideKey = '';
  let glows = 0;
  const see = { visible: (t: Target) => scene.screenPos(t).visible, bestView: (t: Target, p: Pose) => bestView(t, p) };
  function refreshGuide() {
    if (!run?.engine) return;
    const mode = run.mode;
    const g = mode === 'exam' ? null : run.engine.guide();
    wanted = mode === 'practice' && g ? todo(nextPart(g, scene.ctx), scene.ctx, tool, see, { station: run.station, step: g.step }) : null;
    for (const b of dock.querySelectorAll('.pulse')) b.classList.remove('pulse');
    if (wanted) {
      if (wanted.tool && wanted.tool !== tool) dock.querySelector(`[data-tool="${wanted.tool}"]`)?.classList.add('pulse');
      if (wanted.view) for (const b of dock.querySelectorAll(`[data-act="view"], [data-view="${wanted.view}"]`)) b.classList.add('pulse');
      if (wanted.speak) dock.querySelector('[data-act="speak"]')?.classList.add('pulse');
    }
    const key = `${mode}|${g?.step.id}|${g ? g.sectionTotal - g.sectionDone : ''}|${wanted?.text}`;
    if (key === guideKey) return;
    guideKey = key;
    if (mode === 'practice') scene.setGuide(wanted?.targets ?? null, wanted?.move);
    strip.hidden = mode === 'exam';
    strip.className = `guide ${mode === 'practice' ? 'full' : 'brief'}`;
    if (mode === 'practice') {
      strip.scrollTop = 0;
      strip.replaceChildren(...(g && wanted
        ? [h('p', { class: 'g-step' }, g.step.optional ? h('b', { class: 'bonus' }, 'Bonus') : null, g.step.label.replace(/^\(Optional\) /, '')), h('p', { class: 'g-how' }, wanted.text),
          h('p', { class: 'g-tip' }, [otherWays(g.step, run.station), g.step.tip].filter(Boolean).join(' '))]
        : [h('p', { class: 'g-step' }, 'That is everything.'), h('p', { class: 'g-how' }, 'Press Finish.')]));
      if (g && wanted) say(`${g.step.label}. ${wanted.text}`);
    } else if (g) {
      const left = g.sectionTotal - g.sectionDone;
      strip.replaceChildren(h('p', {}, h('b', {}, run.station.sections[g.section]), h('span', {}, `${left} ${left === 1 ? 'step' : 'steps'} left here`)));
    } else strip.replaceChildren(h('p', {}, 'Nothing left to tick.'));
  }
  /** Second-stage hint: light up the hinted step for a few seconds. Returns its label. */
  function glow(stepId: string): string {
    const step = run!.station.steps.find((x) => x.id === stepId);
    if (!step) return '';
    const g = run!.engine!.guide();
    const t = todo(g?.step.id === stepId ? nextPart(g, scene.ctx) : step.need[0], scene.ctx, tool, see, { station: run!.station, step });
    scene.setGuide(t.targets, t.move);
    const mine = ++glows;
    setTimeout(() => { if (run && glows === mine) scene.setGuide(null); }, 7000);
    return step.label;
  }

  // ---------- finger furniture ----------
  function place(el: HTMLElement, x: number, y: number, lift: number) {
    const w = el.offsetWidth / 2 + 6;
    el.style.left = `${Math.min(innerWidth - w, Math.max(w, x))}px`;
    const roof = stage.getBoundingClientRect().top + el.offsetHeight + 4;
    // too near the top: go under the finger instead
    el.style.top = `${y - lift >= roof ? y - lift : Math.max(roof, y + lift + el.offsetHeight)}px`;
  }
  function showTag(t: Target, at: { x: number; y: number }) {
    tag ??= fx.appendChild(h('div', { class: 'tag' }));
    tag.textContent = partName(t);
    place(tag, at.x, at.y, 44);
  }
  function hideTag() { tag?.remove(); tag = null; }
  function movePress() {
    if (!press) return;
    place(press.el, pointer.x, pointer.y, 84);
    if (tag) place(tag, pointer.x, pointer.y, 44);
  }
  function endPress() {
    if (!press) return;
    clearInterval(press.timer);
    press.el.remove();
    press = null;
  }

  function onPressStart(p: PressInfo) {
    if (!run) return;
    endPress();
    lastActed = performance.now();
    toggleTray(false);
    showTag(p.target, p.screen);
    if (p.target === 'handrub' || p.target === 'gown') return;
    if (p.tool === 'fork') audio.fork();
    const bp = p.tool === 'cuff' && measures(p) ? bpFor(run.patient, p.ctx.pose) : undefined;
    if (bp) { audio.stopMonitor(); cuff.pump(bp[0]); }
    if (p.tool === 'diaphragm' || p.tool === 'bell') {
      const sound = resolveSound(run.patient, p);
      cuff.cancel(); hush();
      audio.stopMonitor();
      hushVoice(); // nobody talks over a stethoscope
      audio.auscultate(sound ?? 'silence', { bpm: run.patient.heartRate, irregular: run.patient.irregular, rr: run.patient.respRate, bell: p.tool === 'bell' });
    }
    if (p.tool === 'percuss') return;
    const speed = pace(p.tool, p.target);
    const face = h('b', {}, reads(0, p.target));
    const el = fx.appendChild(h('div', { class: 'hold' }, face));
    el.hidden = true;
    pointer = { ...p.screen };
    const started = performance.now();
    press = {
      at: started, el,
      timer: window.setInterval(() => {
        const real = (performance.now() - started) / 1000;
        if (real < 0.3) return;
        el.hidden = false;
        face.textContent = reads(real * speed, p.target);
        el.style.setProperty('--turn', `${(real % 1) * 360}deg`);
        movePress();
      }, 80),
    };
  }
  function onPressEnd() {
    endPress();
    hideTag();
    audio.stopAuscultate();
    audio.forkStop();
    monitor();
  }
  /** The bedside monitor, unless the student is listening for something else. */
  function monitor() {
    if (run?.engine && !run.engine.state.dead && !cuff.busy) audio.startMonitor(run.patient.heartRate, run.patient.irregular);
  }
  /** True where the cuff gives a pressure, not where it only touches him. */
  const measures = (p: Pick<BodyAction, 'tool' | 'target' | 'ctx'>) =>
    !!run && READING.test(resolveSign(run.patient, { ...p, gesture: 'hold' }) ?? '') && !!bpFor(run.patient, p.ctx.pose);
  /** Pump on the press, listen after it. The numbers wait until the cuff is down. */
  function useCuff(a: BodyAction, reading: string) {
    const bp = bpFor(run!.patient, a.ctx.pose)!;
    if (a.gesture !== 'hold' || a.ms < 1000) {
      cuff.cancel(); audio.velcro(); monitor();
      slip('sign', 'The cuff is on. To take a pressure, hold it for longer.', 2800);
      return;
    }
    cuff.release(bp, () => { monitor(); slip('sign', reading, 7000); });
  }

  let purring = 0;
  function hush() { clearTimeout(purring); audio.stopPurr(); }
  /** Mochi only. */
  function purr(ms = 2600) {
    if (prefs.who !== 'mochi' || run?.station.manikin || cuff.busy) return;
    hush();
    audio.purr();
    purring = window.setTimeout(() => audio.stopPurr(), ms);
  }
  function react(r: Parameters<SceneAPI['react']>[0]) {
    scene.react(r);
    if (r === 'giggle' || r === 'happy') purr();
  }

  // ---------- acting and reacting ----------
  function slip(kind: string, text: string, ms = 4500) {
    const el = h('p', { class: `slip ${kind}` }, text); // never takes the touch: he may be underneath
    for (const old of slips.querySelectorAll(`.${kind}`)) old.remove();
    slips.append(el);
    while (slips.children.length > 2) slips.firstElementChild!.remove();
    setTimeout(() => el.remove(), ms);
    say(text);
  }
  /** The patient says it: bubble, and voice when there is a recording. The manikin has none. */
  function utter(text: string, ms: number) {
    slip('bubble', text, ms);
    if (!run?.station.manikin) aloud(prefs.who, voice(text));
  }
  function aloud(who: Speaker, text: string, fresh = false) {
    if (prefs.voices && !audio.muted && !press) void sayAloud(who, text, fresh);
  }
  /** One of the professors at the back says something kind. */
  function pep(m: Moment, delay = 500) {
    if (quiet()) return;
    const who = run, p = prof(m, performance.now());
    if (!p) return;
    setTimeout(() => {
      if (run !== who || !run?.engine) return;
      scene.cheer(m === 'max' || m === 'revive' ? 3 : m === 'roll' || m === 'half' ? 2 : 1, p.who);
      const el = h('p', { class: 'slip prof' }, h('img', { src: `/patients/prof-${p.who}.png`, alt: '', width: '34', height: '34' }), h('span', {}, h('b', {}, `${PROF_NAME[p.who]}: `), p.line));
      for (const old of slips.querySelectorAll('.prof')) old.remove();
      slips.append(el);
      while (slips.children.length > 2) slips.firstElementChild!.remove();
      setTimeout(() => el.remove(), 4200);
      say(`${PROF_NAME[p.who]}: ${p.line}`);
      aloud(p.who, p.line);
    }, delay);
  }
  /** The patient tries their luck. Waits a beat so it never covers a clinical sign for long. */
  function chat(key: string, delay = 900) {
    const who = run;
    if (!prefs.flirty || !who || who.station.manikin) return;
    const line = flirt(prefs.who, ['cvs', 'resp', 'abdo'].includes(who.station.id) ? key : `${who.station.id}.${key}`, performance.now());
    if (!line) return;
    setTimeout(() => {
      if (run !== who || !run?.engine || run.engine.state.dead || press) return;
      scene.react('talk'); purr();
      utter(line, Math.max(3800, line.length * 75));
    }, delay);
  }
  function pop(kind: string, text: string) {
    const el = fx.appendChild(h('div', { class: `pop ${kind}` }, text));
    const inStage = stage.getBoundingClientRect();
    const y = pointer.y > inStage.top && pointer.y < inStage.bottom ? pointer.y : inStage.top + inStage.height * 0.35;
    place(el, pointer.y > inStage.top && pointer.y < inStage.bottom ? pointer.x : innerWidth / 2, Math.max(y, inStage.top + 110), 30); // it rises 40px
    setTimeout(() => el.remove(), 1100);
  }
  function breakHeart() {
    const el = fx.appendChild(h('div', { class: 'break' }, icon('heart', 'ico l'), icon('heart', 'ico r')));
    setTimeout(() => el.remove(), 1200);
    hearts.classList.remove('hurt');
    void hearts.offsetWidth;
    hearts.classList.add('hurt');
  }

  function perform(a: Action): ActResult | null {
    if (!run?.engine) return null;
    lastActed = performance.now();
    const before = run.engine.state;
    const r = run.engine.act(a);
    const after = run.engine.state;
    if (r.kind === 'unsafe') run.lost.push(r.message ?? 'Unsafe move.');

    if (a.kind === 'pose') audio.sfx('bed');
    else if (a.kind === 'body') {
      if (a.target === 'handrub') { audio.sfx('wash'); react('happy'); }
      else if (a.target === 'gown') audio.sfx('cloth');
      else if (a.tool === 'percuss') {
        const note = resolveNote(run.patient, a);
        if (note) audio.percuss(note);
      } else if (a.tool === 'hammer' && (a.gesture === 'tap' || a.gesture === 'hold')) {
        audio.hammer();
        if (TENDON.test(a.target)) scene.jerk(a.target, run.patient.reflexes?.[a.target] ?? 'normal');
      } else if (a.target.startsWith('sole') && (a.gesture === 'drag' || a.gesture === 'link') && ['hand', 'hammer', 'cotton'].includes(a.tool)) {
        scene.jerk(a.target, run.patient.reflexes?.[a.target] ?? 'normal');
      }
    }
    if (a.kind === 'body' && a.tool === 'cuff' && measures(a)) useCuff(a, r.sign ?? resolveSign(run.patient, a)!);
    else if (r.sign) slip('sign', r.sign);
    if (!quiet()) feedback(r, a, after.done.length - before.done.length);
    updateHud();
    refreshGuide();
    if ((r.kind === 'step' || r.kind === 'outOfFlow') && r.stepId && a.kind !== 'speech') chat(r.stepId);

    if (after.dead) { if (run.mode !== 'exam') flatline(); else stopped(); }
    else if (run.drill && run.drill.weak.every((id) => after.done.includes(id))) conclude();
    return r;
  }

  const isDead = () => !!run?.engine?.state.dead;
  function feedback(r: ActResult, a: Action, completed: number) {
    switch (r.kind) {
      case 'step': {
        const used = Math.max(1, r.combo - 1);
        audio.sfx(used >= 4 ? 'great' : 'good', used);
        audio.setFlow(r.combo);
        pop(used >= 4 ? 'good hot' : 'good', `+${r.points}${completed > 1 ? ' double' : used >= 4 ? ' on a roll' : ''}`);
        combo.classList.remove('bump'); void combo.offsetWidth; combo.classList.add('bump');
        say(`Plus ${r.points}`);
        if (used >= 5 && !run!.maxed) { run!.maxed = true; pep('max'); }
        else if (run!.engine!.state.done.length === Math.floor(run!.station.steps.length / 2)) pep('half');
        else if (used === 3) pep('roll');
        run!.fumbles = 0;
        break;
      }
      case 'outOfFlow':
        audio.sfx('tick'); audio.setFlow(1);
        pop('late', `+${r.points} late`);
        break;
      case 'progress':
        audio.sfx('tick');
        break;
      case 'notYet':
        audio.setFlow(1);
        if (r.message) slip('nope', r.message, 2600);
        if (++run!.fumbles === 3) pep('stumble', 1500);
        break;
      case 'unsafe':
        audio.sfx(run!.mode === 'practice' ? 'bad' : 'heartLost');
        audio.setFlow(0);
        scene.react(r.unsafe === 'pressedTender' ? 'wince' : 'shock');
        if (run!.mode !== 'practice') breakHeart();
        slip('unsafe', r.message ?? 'That was unsafe.', 5000);
        if (!isDead()) pep('heart', 2600);
        break;
      case 'stray':
        audio.setFlow(1);
        if (a.kind === 'body' && a.tool === 'hand' && /^(axilla|sole)/.test(a.target) && !run!.station.manikin) react('giggle');
        else if (a.kind === 'body') {
          const now = performance.now();
          taps = [...taps.filter((t) => now - t < 3000), now];
          if (taps.length >= 4) { scene.react('sigh'); taps = []; }
        }
        break;
    }
  }

  function speak(p: Phrase) {
    closeDrawer();
    if (!run?.engine) return;
    const r = perform({ kind: 'speech', phrase: p.id, ctx: { ...scene.ctx } });
    if (!r || r.dead || !run) return; // `run` is gone once the last step of a drill is done
    if (p.effect) scene.applyEffect(p.effect);
    const act = actOf(p);
    comply(p.pose ?? (act && ACT_POSE[act]), act);
    if (!run) return;
    refreshGuide();
    scene.react('talk');
    aloud('student', STUDENT_SAYS[p.id] ?? '', true);
    utter(reply(p, run.patient, run.station.manikin), 3800);
    if (p.id === 'introduce') chat('greet', 4000); else if (p.id === 'thank' || (p.id === 'comfortable' && run.engine!.state.stepsLeft < 3)) chat('bye', 4000);
    if (p.id === 'comfortable') purr();
  }

  /** He does as he is told: moves first if he has to, then acts. */
  function comply(pose: Pose | undefined, act: Act | undefined) {
    if (pose && pose !== scene.ctx.pose) {
      scene.setPose(pose);
      perform({ kind: 'pose', pose, ctx: { ...scene.ctx } });
    }
    if (!act || !run) return;
    const side = weakSide(run.patient, act);
    scene.setAct(act, side ? { weakSide: side } : undefined);
  }

  function hint() {
    const hn = run?.engine?.hint();
    if (!hn) { slip('hint', 'No hint for that. You may be done.', 3000); return; }
    if (hn.level === 1) slip('hint', hn.text, 6000);
    else slip('hint', `${glow(hn.stepId)}. ${hn.text}`, 9000);
    updateHud();
  }

  // ---------- phrase drawer: the same for every station of a group ----------
  function openDrawer() {
    if (!run) return;
    toggleTray(false);
    scene.setEnabled(false);
    const list = h('div', { class: 'phrases' });
    const lines = drawerFor(run.station.group);
    const fill = (q: string) => {
      const find = q.trim().length >= 3 ? q.trim().toLowerCase() : '';
      const groups = (['Talk', 'Instruct', 'Ask'] as const).map((cat) => {
        const items = lines.filter((p) => p.category === cat && (!find || p.text.toLowerCase().includes(find)));
        return items.length
          ? h('section', {}, h('h3', {}, cat), ...items.map((p) => h('button', { type: 'button', 'data-phrase': p.id, class: wanted?.speak === p.id ? 'wanted' : '', onclick: () => speak(p) }, p.text)))
          : null;
      });
      list.replaceChildren(...groups.filter((g): g is HTMLElement => !!g));
      if (!list.children.length) list.append(h('p', {}, 'Nothing you can say matches that. Try another word.'));
    };
    fill('');
    setTimeout(() => drawer.querySelector('.wanted')?.scrollIntoView({ block: 'center' }), 250);
    const search = h('input', {
      type: 'search', placeholder: 'Search, from 3 letters', 'aria-label': 'Search things to say', autocomplete: 'off',
      oninput: (e: Event) => fill((e.target as HTMLInputElement).value),
    });
    drawer.replaceChildren(
      h('button', { type: 'button', class: 'shade', 'aria-label': 'Close', tabindex: '-1', onclick: closeDrawer }),
      h('div', { class: 'drawer', role: 'dialog', 'aria-label': 'Say something', tabindex: '-1' },
        h('div', { class: 'drawer-head' }, search,
          h('button', { type: 'button', class: 'round paper', 'aria-label': 'Close', onclick: closeDrawer }, icon('close'))),
        list));
    for (const n of [hud, strip, stage, dock]) n.inert = true;
    drawer.querySelector<HTMLElement>('.drawer')!.focus();
  }
  function closeDrawer() {
    if (!drawer.firstChild) return;
    drawer.replaceChildren();
    for (const n of [hud, strip, stage, dock]) n.inert = false;
    if (!root.classList.contains('has-panel')) {
      scene.setEnabled(true);
      dock.querySelector<HTMLElement>('[data-act="speak"]')?.focus();
    }
  }

  // ---------- dying, being stopped, finishing ----------
  function flatline() {
    endPress(); hideTag(); closeDrawer(); cuff.cancel(); hush();
    scene.setEnabled(false);
    audio.stopAuscultate(); audio.stopMonitor(); audio.flatline(); audio.setFlow(0);
    const current = run!;
    void scene.die().then(() => {
      if (run !== current) return;
      const why = current.lost;
      screen('low', 'Flatline',
        h('div', { class: 'sheet' },
          h('h2', {}, `${current.patient.name} has flatlined`),
          h('p', {}, 'Where the hearts went:'),
          h('ul', { class: 'why' }, ...why.map((w) => h('li', {}, icon('cross'), w))),
          h('p', { class: 'small' }, 'Resuscitating gives you one heart back. This attempt can then score no higher than a C.'),
          h('div', { class: 'row' },
            h('button', { type: 'button', class: 'btn', onclick: conclude }, 'Stop here'),
            h('button', {
              type: 'button', class: 'btn alarm', 'data-resus': true,
              onclick: () => {
                if (!current.engine!.resuscitate()) return;
                audio.sfx('defib');
                closePanel();
                void scene.revive().then(() => { pep('revive', 200); chat('revive', 3500); });
                audio.startMonitor(current.patient.heartRate, current.patient.irregular);
                updateHud();
              },
            }, 'Resuscitate'))));
    });
  }

  function stopped() {
    clearInterval(ticking);
    endPress(); hideTag(); closeDrawer(); cuff.cancel(); hush();
    audio.stopAuscultate(); audio.stopMonitor();
    screen('centre', 'The examiner stops you',
      h('div', { class: 'sheet' },
        h('h2', {}, 'The examiner stops you'),
        h('p', {}, run!.engine!.state.timeUp ? 'Eight minutes are up.' : 'The patient cannot take any more.'),
        h('button', { type: 'button', class: 'btn primary', onclick: conclude }, 'See the mark sheet')));
  }

  function finishTapped() {
    if (!run?.engine) return;
    toggleTray(false);
    if (run.drill) { conclude(); return; }
    const left = run.engine.state.stepsLeft;
    const title = run.station.manikin ? 'Finished?' : 'Finished with him?';
    screen('centre', title,
      h('div', { class: 'sheet' },
        h('h2', {}, title),
        h('p', {}, `There is no coming back to the bedside. Next, you ${run.station.steps.some(isOffer) ? 'tell the examiner what else you would offer' : 'present what you found'}.`),
        run.mode === 'practice' && left > 0 ? h('p', { class: 'verdict' }, `The guide still has ${left} ${left === 1 ? 'step' : 'steps'} for you.`) : '',
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn', onclick: closePanel }, 'Not yet'),
          h('button', { type: 'button', class: 'btn primary', 'data-done': true, onclick: swipe }, 'I am done'))));
  }

  function swipe() {
    const r = run!;
    clearInterval(ticking);
    audio.stopMonitor(); audio.stopAuscultate(); audio.setFlow(0);
    fx.replaceChildren();
    slips.replaceChildren();
    cuff.cancel(); hush();
    r.engine!.startOffers();
    if (!r.station.steps.some(isOffer)) { present(); return; }
    r.round = offerRound({ station: r.station, engine: r.engine!, mode: r.mode, ctx: scene.ctx, audio, say, done: present });
    screen('full', 'What would you offer?', r.round.el);
  }

  function present() {
    const r = run!;
    r.round = undefined;
    const { findingPool, diagnosisPool } = r.station;
    const findings = h('fieldset', {}, h('legend', {}, 'What did you find?'), h('div', { class: 'chips' }, ...findingPool.map((f) => h('label', {},
      h('input', { type: 'checkbox', checked: r.said.has(f), onchange: (e: Event) => { (e.target as HTMLInputElement).checked ? r.said.add(f) : r.said.delete(f); } }),
      h('span', {}, f)))));
    const dx = h('fieldset', {}, h('legend', {}, 'Your diagnosis'), h('div', { class: 'chips' }, ...diagnosisPool.map((d) => h('label', {},
      h('input', { type: 'radio', name: 'dx', checked: r.dx === d, onchange: () => { r.dx = d; } }),
      h('span', {}, d)))));
    screen('full', 'Present your findings',
      h('div', { class: 'sheet tall' },
        h('h2', {}, `Present ${r.patient.name}`),
        h('p', {}, 'Right findings and the right diagnosis earn a bonus. Wrong findings cost some of it.'),
        findings, dx,
        h('div', { class: 'row sticky' },
          h('button', { type: 'button', class: 'btn primary', 'data-submit': true, onclick: conclude }, 'Submit'))));
  }

  function conclude() {
    const r = run;
    if (!r?.engine) return;
    const report: Report = r.drill || (!r.said.size && !r.dx) ? r.engine.finish() : r.engine.finish([...r.said], r.dx);
    saveReport(report);
    endRun();
    root.dataset.phase = 'debrief';
    scene.setView('side');
    audio.sfx(report.stars ? 'win' : 'select');
    const drill = pickDrill(r.station);
    screen('full', 'Mark sheet', debrief(r.station, r.patient, report, {
      again: () => card(r.station),
      drill: drill ? () => card(r.station, drill) : undefined,
      ward: home,
    }));
    stars(report);
  }
  function stars(report: Report) {
    if (report.stars) for (let i = 0; i < report.stars; i++) setTimeout(() => audio.sfx('star', i + 1), 500 + i * 250);
  }

  // ---------- the talking stations ----------
  function converse(station: Station, patient: PatientCase, mode: Level) {
    const talk = TALKS.find((t) => t.id === station.id)!;
    root.dataset.phase = 'talk';
    scene.setStation({ exposure: 'none' });
    scene.load(patient, prefs.who);
    scene.setAct(null); scene.showLump(null);
    slips.replaceChildren();
    resetFlirt(); resetProfs();
    layer.replaceChildren();
    if (import.meta.env.DEV) Object.assign(window, { __case: patient.id });
    const mine = talking = talkRound({
      station: talk, caseId: patient.id, mode, scene, audio,
      aloud: (who, text) => (who === 'student' ? aloud('student', text, true) : aloud(prefs.who, text)),
      say: (text) => { say(text); aside(); },
      leave,
      done: (report) => {
        saveReport(report);
        endRun();
        root.dataset.phase = 'debrief';
        audio.sfx(report.stars ? 'win' : 'select');
        screen('full', 'Mark sheet', debrief(station, patient, report, { again: () => card(station), ward: home }));
        stars(report);
      },
    });
    closePanel();
    root.insertBefore(mine.el, layer);
    /** A cheeky word between questions, once the answer has been read. */
    function aside() {
      setTimeout(() => {
        if (!mine || talking !== mine || mine.el.inert || mine.el.classList.contains('dragging') || !mine.el.querySelector('.t-dock.hand')) return;
        const line = prefs.flirty ? flirt(prefs.who, `${station.id}.talk`, performance.now()) : null;
        if (!line) return;
        scene.react('talk'); purr();
        utter(line, Math.max(3800, line.length * 75));
      }, 2600);
    }
  }

  // ---------- wiring ----------
  scene.on('action', (a) => { perform(a); });
  scene.on('pressStart', onPressStart);
  scene.on('pressEnd', onPressEnd);
  scene.on('hover', (t, at) => { if (!t) hideTag(); else if (run) showTag(t, at); });
  scene.on('view', showView);

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (drawer.firstChild) closeDrawer();
      else if (!tray.hidden) toggleTray(false);
      return;
    }
    if (e.target instanceof HTMLInputElement && e.target.type === 'search') return;
    const k = e.key.toLowerCase();
    if (k === 'm') { toggleMute(); return; }
    if (run?.round && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); if (!e.repeat) run.round.key(e.key); return; }
    if (!run || root.classList.contains('has-panel') || drawer.firstChild) return;
    const n = Number(k);
    if (n >= 1 && n <= run.station.kit.length) setTool(run.station.kit[n - 1]);
    else if (k === 's') { e.preventDefault(); openDrawer(); }
    else if (k === 'h' && !hintButton.hidden) hint();
    else if (k === 'v') {
      const i = VIEWS.findIndex((v) => v[0] === scene.ctx.view);
      scene.setView(VIEWS[(i + 1) % VIEWS.length][0]);
    }
  });

  home();
}
