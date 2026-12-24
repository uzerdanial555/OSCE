/** The talking stations: throw a card at the patient to ask it, catch his answer, drop it in a tray. */
import { AMT_PICTURE, AMT_WAIT, FEMALE_ONLY, TALKS } from '../content/talk';
import { createTalk, speak, type TalkResult } from '../engine/talk';
import type { AudioAPI, Mode, Report, SceneAPI, TalkStation } from '../types';
import { cast, voice } from './cast';
import { h, icon } from './dom';
import './talk.css';

export interface TalkRoundOptions {
  station: TalkStation; caseId: string; mode: Mode; scene: SceneAPI; audio: AudioAPI;
  /** announces to screen readers */
  say: (text: string) => void;
  /** plays the recording of a line, if there is one */
  aloud?: (who: 'student' | 'patient', text: string) => void;
  done: (report: Report) => void;
  /** adds a leave button when given */
  leave?: () => void;
}

/** Somewhere a dragged paper can land. */
interface Zone { el: HTMLElement; drop: () => void }
type Phase = 'ask' | 'file' | 'confirm' | 'sum' | 'why' | 'dead' | 'stopped';

export function talkRound(o: TalkRoundOptions): { el: HTMLElement; stop(): void } {
  const { station, mode, scene, audio } = o;
  const patient = station.cases.find((c) => c.id === o.caseId) ?? station.cases[0];
  const she = !!cast().she;
  const blind = mode === 'exam', easy = mode === 'practice';
  const isAmt = station.id === 'amt';
  const engine = createTalk({
    station, caseId: patient.id, mode, now: () => performance.now(),
    notNeeded: she ? [] : FEMALE_ONLY, wait: isAmt ? AMT_WAIT : undefined,
  });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const him = voice('him');

  let phase: Phase = 'ask';
  let picked: string | null = null;      // card or summary option that was tapped, waiting for a second tap
  let glowing: string | null = null;
  let busy = false, stopped = false, points = 0, lastMove = performance.now();
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(() => { timers.delete(t); if (!stopped) fn(); }, ms);
    timers.add(t);
  };

  // ---------- frame ----------
  const hearts = h('div', { class: 'life', role: 'img' });
  const score = h('output', { class: 'score', 'aria-label': 'Score' });
  const combo = h('span', { class: 'combo' });
  const clock = h('span', { class: 'clock' });
  const guide = h('section', { class: 't-guide', 'aria-label': 'Guide' });
  const spot = h('div', { class: 't-window' }, h('div', { class: 't-catch', 'aria-hidden': 'true' }, h('span', {}, `Let go to ask ${him}`)));
  const lane = h('section', { class: 't-lane', 'aria-label': 'Conversation' });
  const dock = h('section', { class: 't-dock' });
  const pile = h('button', { type: 'button', class: 'act', 'data-act': 'swap', onclick: () => swap() }, icon('swap'), 'New hand');
  pile.querySelector('svg')!.innerHTML = '<path d="M4 9h13l-3.500-3.500M20 15H7l3.500 3.500"/>';
  const notes = h('button', { type: 'button', class: 'act', 'data-act': 'notes', 'aria-expanded': 'false', onclick: () => toggleNotes() }, icon('notes'), 'Case notes');
  notes.querySelector('svg')!.innerHTML = '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/>';
  const hintButton = h('button', { type: 'button', class: 'act', 'data-act': 'hint', hidden: mode !== 'ward' && mode !== 'drill', onclick: () => hint() }, icon('hint'), 'Hint');
  const finishButton = h('button', { type: 'button', class: 'act', 'data-act': 'finish', onclick: () => confirmEnd() }, icon('done'), 'Finish');
  const acts = h('nav', { class: 't-acts', 'aria-label': 'Actions' }, notes, pile, hintButton, finishButton);
  const sheet = h('button', { type: 'button', class: 't-notes', hidden: true, 'aria-label': `Close case notes. ${voice(patient.stem)}`, onclick: () => toggleNotes(false) },
    h('strong', {}, 'Case notes'), h('span', {}, voice(patient.stem)), h('small', {}, 'Tap to put it away'));
  const hud = h('header', { class: 't-hud' },
    o.leave ? h('button', { type: 'button', class: 'round', 'aria-label': 'Leave and go back to the ward', onclick: o.leave }, icon('close')) : null,
    hearts, h('div', { class: 'tally' }, ...(blind ? [] : [score, combo]), ...(easy || blind ? [h('span', { class: 'mode-tag' }, easy ? 'Easy' : 'Hard')] : [])), clock);
  hearts.hidden = easy;
  guide.hidden = blind;
  const el = h('div', { class: `talk ${easy ? 'easy' : ''}`, role: 'group', 'aria-label': station.title }, hud, guide, spot, lane, dock, acts, sheet);

  // the 3D canvas is laid out to fill the gap, so nothing ever sits on top of the patient
  const root = document.documentElement.style;
  const fit = new ResizeObserver(() => {
    const r = spot.getBoundingClientRect();
    if (!r.height) return;
    root.setProperty('--talk-top', `${r.top}px`);
    root.setProperty('--talk-height', `${r.height}px`);
  });
  fit.observe(spot);
  fit.observe(el);

  scene.setEnabled(false);
  scene.setPose('semi');
  scene.setView('head');

  // ---------- small effects ----------
  const say = (t: string) => o.say(t);
  function restart(node: Element, cls: string) { node.classList.remove(cls); void (node as HTMLElement).offsetWidth; node.classList.add(cls); }
  function pop(text: string, cls = '') {
    const p = h('div', { class: `t-pop ${cls}`, 'aria-hidden': 'true' }, text);
    spot.append(p);
    later(() => p.remove(), 1100);
  }
  /** Shrinks a paper into a place on screen. */
  function throwAt(node: HTMLElement, to: { x: number; y: number }, then: () => void) {
    if (still) { then(); return; }
    const r = node.getBoundingClientRect();
    const from = getComputedStyle(node).transform;
    const base = from === 'none' ? '' : from;
    const dx = to.x - (r.left + r.width / 2), dy = to.y - (r.top + r.height / 2);
    node.style.zIndex = '9';
    node.animate([{ transform: base || 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) ${base} scale(.12) rotate(14deg)`, opacity: 0.2 }],
      { duration: 190, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' });
    later(then, 185);
  }
  const middle = (n: Element) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

  // ---------- dragging: any paper, any set of landing places ----------
  function grab(paper: HTMLElement, zones: () => Zone[], up?: () => void) {
    let from: { x: number; y: number; at: number } | null = null;
    // an answer is wide: shrink it so the trays stay readable underneath
    const [small, big] = paper.classList.contains('t-bubble') ? [0.5, 0.7] : [0.82, 1.04];
    let moved = false, lastX = 0, tilt = 0, over: Zone | undefined;
    const find = (x: number, y: number, dy: number) => zones().find((z) => {
      const r = z.el.getBoundingClientRect();
      // the paper hangs above the finger, so its middle counts too
      return x > r.left && x < r.right && ((y > r.top && y < r.bottom) || (dy < 0 && y - 34 > r.top && y - 34 < r.bottom));
    });
    const mark = (z?: Zone) => { if (z === over) return; over?.el.classList.remove('over'); over = z; over?.el.classList.add('over'); if (z) audio.sfx('tick'); };
    const home = () => { paper.classList.remove('held'); paper.style.transform = ''; el.classList.remove('dragging'); mark(); };
    paper.addEventListener('pointerdown', (e) => {
      if (busy || e.button !== 0) return;
      from = { x: e.clientX, y: e.clientY, at: performance.now() }; moved = false; lastX = e.clientX; tilt = 0;
      paper.setPointerCapture(e.pointerId);
    });
    paper.addEventListener('pointermove', (e) => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!moved && Math.hypot(dx, dy) < 7) return;
      if (!moved) { moved = true; paper.classList.add('held'); el.classList.add('dragging'); toggleNotes(false); }
      tilt = tilt * 0.8 + Math.max(-16, Math.min(16, (e.clientX - lastX) * 1.2)) * 0.2;
      lastX = e.clientX;
      const z = find(e.clientX, e.clientY, dy);
      paper.style.transform = `translate(${dx}px, ${dy - 14}px) rotate(${tilt}deg) scale(${z ? small : big})`;
      mark(z);
    });
    const letGo = (e: PointerEvent, cancel: boolean) => {
      if (!from) return;
      const dy = e.clientY - from.y, speed = -dy / Math.max(1, performance.now() - from.at);
      from = null;
      if (!moved) return;
      const z = over;
      // the click that follows a drag is not a tap
      paper.dataset.dragged = '1';
      setTimeout(() => delete paper.dataset.dragged, 60);
      if (cancel || busy) { home(); return; }
      if (z) { mark(); el.classList.remove('dragging'); z.drop(); } else if (up && dy < -40 && speed > 0.6) { el.classList.remove('dragging'); up(); } else home();
    };
    paper.addEventListener('pointerup', (e) => letGo(e, false));
    paper.addEventListener('pointercancel', (e) => letGo(e, true));
  }
  const tapped = (paper: HTMLElement, fn: () => void) => () => { if (!paper.dataset.dragged && !busy) fn(); };

  // ---------- the lane: whatever is being said ----------
  /** Steps the type down until everything said fits, so the lane keeps its height and the patient never jumps. */
  function squeeze() {
    for (const size of ['', '.92rem', '.86rem', '.81rem', '.75rem']) {
      lane.style.setProperty('--say', size);
      // offsets, not rects: the bubble may be mid-animation
      if (!lane.clientHeight || lane.classList.contains('long') || [...lane.children].every((c) => (c as HTMLElement).offsetTop + (c as HTMLElement).offsetHeight <= lane.clientHeight)) return;
    }
  }
  function line(kind: string, who: string, text: string, extra?: Node | null) {
    lane.className = `t-lane ${kind}`;
    lane.replaceChildren(h('div', { class: 't-bubble' }, h('small', {}, who), h('p', {}, text)), ...(extra ? [extra] : []));
    squeeze();
    return lane.firstElementChild as HTMLElement;
  }
  function note(kind: '' | 'ok' | 'miss', text: string) {
    lane.querySelector('.t-note')?.remove();
    if (text) lane.append(h('p', { class: `t-note ${kind}` }, text));
    squeeze();
  }
  const patientSays = (text: string) => line('him', voice(patient.name), text);

  // ---------- hand of cards ----------
  function showHand(focus = false) {
    phase = 'ask';
    busy = false;
    const { hand } = engine.state;
    dock.className = 't-dock hand';
    dock.setAttribute('aria-label', 'Your question cards');
    dock.replaceChildren(...hand.map((c, i) => {
      const paper: HTMLElement = h('button', { type: 'button', class: 't-card', 'data-card': c.id, 'aria-pressed': 'false', 'aria-keyshortcuts': String(i + 1) }, h('span', {}, voice(c.topic)));
      paper.style.setProperty('--lean', `${[-2.2, 0.8, 2, 1.4, -1, -1.8][i % 6]}deg`);
      paper.addEventListener('click', tapped(paper, () => (picked === c.id ? ask(c.id, paper) : preview(c.id))));
      grab(paper, () => [{ el: spot, drop: () => ask(c.id, paper) }, { el: pile, drop: () => swap(c.id) }], () => ask(c.id, paper));
      return paper;
    }));
    if (!hand.length) dock.append(h('p', { class: 't-empty' }, 'No cards left. Press Finish.'));
    picked = null;
    pile.disabled = finishButton.disabled = false;
    light();
    refresh();
    if (focus) dock.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }
  function light() {
    for (const c of dock.querySelectorAll<HTMLElement>('[data-card]')) c.classList.toggle('pulse', c.dataset.card === glowing);
  }
  function preview(id: string) {
    const c = engine.state.hand.find((x) => x.id === id);
    if (!c) return;
    picked = id;
    audio.sfx('select');
    for (const p of dock.querySelectorAll<HTMLElement>('[data-card]')) p.setAttribute('aria-pressed', String(p.dataset.card === id));
    line('you', 'You would say', voice(c.ask), h('button', { type: 'button', class: 't-go', 'data-ask': true, onclick: () => ask(id) }, `Ask ${him}`));
    say(`${voice(c.ask)} Press again to ask.`);
  }
  function swap(id?: string) {
    if (phase !== 'ask' || busy) return;
    lastMove = performance.now();
    audio.sfx('cloth');
    engine.swap(id);
    showHand();
    restart(dock, 'dealt');
  }

  function ask(id: string, paper = dock.querySelector<HTMLElement>(`[data-card="${id}"]`)) {
    if (busy || phase !== 'ask' || !paper) return;
    busy = true;
    const keys = dock.contains(document.activeElement) || lane.contains(document.activeElement);
    lastMove = performance.now();
    toggleNotes(false);
    const face = scene.screenPos('face'), r = spot.getBoundingClientRect();
    const seen = face.visible && face.y > r.top && face.y < r.bottom;
    const asked = station.cards.find((c) => c.id === id) ?? station.decoys.find((d) => d.id === id);
    if (asked) o.aloud?.('student', speak(asked.ask, she));
    throwAt(paper, seen ? face : middle(spot), () => {
      const before = engine.state.dead;
      const res = engine.ask(id);
      if (glowing === id) glowing = null;
      const text = speak(res.reply ?? '', she);
      patientSays(text);
      say(text);
      o.aloud?.('patient', voice(text));
      react(res);
      busy = false;
      if (!before && engine.state.dead) { die(); return; }
      if (blind && engine.state.over) { halt(); return; }
      if (res.file) showTrays(id, keys); else showHand(keys);
    });
  }

  // ---------- trays ----------
  function showTrays(id: string, focus: boolean) {
    phase = 'file';
    const card = engine.state.pending!;
    const bubble = lane.firstElementChild as HTMLElement;
    bubble.classList.add('loose');
    note('', id === AMT_PICTURE ? 'Mark his answer.' : 'Drag the answer to a tray, or tap the tray.');
    const n = lane.querySelector('.t-note');
    if (n) n.textContent = voice(n.textContent!);
    if (id === AMT_PICTURE) spot.append(picture());
    dock.className = `t-dock trays n${card.judge!.options.length}`;
    dock.setAttribute('aria-label', 'Trays for the answer');
    dock.replaceChildren(...card.judge!.options.map((name, i) => h('button', {
      type: 'button', class: 't-tray', 'data-tray': name, 'aria-keyshortcuts': String(i + 1), onclick: () => { if (!busy) file(name); },
    }, h('span', {}, voice(name)))));
    grab(bubble, () => [...dock.querySelectorAll<HTMLElement>('.t-tray')].map((t) => ({ el: t, drop: () => file(t.dataset.tray!) })));
    pile.disabled = finishButton.disabled = true;
    refresh();
    if (focus) dock.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }
  function file(option: string) {
    if (busy || phase !== 'file') return;
    busy = true;
    lastMove = performance.now();
    toggleNotes(false);
    const keys = dock.contains(document.activeElement);
    const tray = [...dock.querySelectorAll<HTMLElement>('.t-tray')].find((t) => t.dataset.tray === option)!;
    const bubble = lane.firstElementChild as HTMLElement;
    const card = engine.state.pending!;
    const said = bubble.querySelector('p')!.textContent!;
    throwAt(bubble, middle(tray), () => {
      const res = engine.file(option);
      const right = res.right === option;
      if (isAmt && (blind ? option === 'Correct' : res.right === 'Correct')) points++;
      restart(tray, 'gulp');
      if (!blind) { tray.classList.add(right ? 'good' : 'bad'); tray.append(icon(right ? 'tick' : 'cross')); }
      react(res);
      refresh();
      later(() => {
        spot.querySelector('.t-picture')?.remove();
        if (engine.state.dead) { die(); return; }
        if (blind && engine.state.over) { halt(); return; }
        // the correction stays up while the next hand is already in play
        if (right || blind) line('him', voice(patient.name), said);
        else line('red', `Red pen: not ${voice(option).toLowerCase()}`, voice(`${res.right}. ${card.judge!.why}`));
        if (right && !blind) note('ok', `Filed. +${res.points}`);
        if (!right && !blind) say(voice(`It was ${res.right}. ${card.judge!.why}`));
        showHand(keys);
      }, still ? 200 : right || blind ? 330 : 520);
    });
  }

  // ---------- feedback ----------
  function react(r: TalkResult) {
    if (r.reply) scene.react('talk');
    if (blind) { audio.sfx('select'); if (r.kind === 'unsafe') scene.react('shock'); refresh(); return; }
    switch (r.kind) {
      case 'step': {
        const used = Math.max(1, Math.round(r.points / 100));
        audio.sfx(used >= 4 ? 'great' : 'good', used);
        audio.setFlow(r.combo);
        pop(`+${r.points}`, used >= 4 ? 'hot' : '');
        restart(combo, 'bump');
        if (r.reply) note('ok', `+${r.points}`);
        if (used >= 4) scene.react('happy');
        break;
      }
      case 'outOfFlow':
        audio.sfx('tick'); audio.setFlow(1);
        pop(`+${r.points}`, 'late');
        if (r.reply) note('', `+${r.points}. Usually asked earlier.`);
        break;
      case 'progress': audio.sfx('page'); break;
      case 'unsafe':
        audio.sfx(easy ? 'bad' : 'heartLost'); audio.setFlow(0);
        scene.react('shock');
        if (!easy) { restart(hearts, 'hurt'); pop('Heart lost', 'bad'); }
        if (r.reply) note('miss', voice(r.message ?? ''));
        break;
      default:
        if (r.kind !== 'neutral') { audio.sfx('bad'); audio.setFlow(1); if (r.id.startsWith('rude')) scene.react('sigh'); }
        if (r.reply) note(r.kind === 'neutral' ? '' : 'miss', voice(r.message ?? ''));
    }
    refresh();
  }

  let shownHearts = -1, guideKey = '';
  function refresh() {
    const s = engine.state;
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
    // while a paper is in the air the engine is one move ahead of the screen: wait for it to land
    if (blind || !(s.pending ? phase === 'file' : phase === 'ask')) return;
    const g = engine.guide();
    const key = `${phase}|${g?.card.id}|${g?.left}|${points}`;
    if (key === guideKey) return;
    guideKey = key;
    const tally = isAmt ? h('span', { class: 't-amt' }, `AMT so far: ${points}`) : null;
    if (easy) {
      if (g && phase === 'ask') {
        // engine.guide() may have just dealt the wanted card
        if (!dock.querySelector(`[data-card="${g.card.id}"]`)) { glowing = g.card.id; guideKey = ''; showHand(); return; }
        glowing = g.card.id;
        light();
      }
      guide.replaceChildren(...(!g
        ? [h('p', { class: 'g-step' }, 'That is everything.', tally), h('p', { class: 'g-how' }, 'Press Finish.')]
        : phase === 'file'
          ? [h('p', { class: 'g-step' }, 'Which tray?', tally), h('p', { class: 'g-tip' }, voice(g.card.judge!.why))]
          : [h('p', { class: 'g-step' }, `Next: ${voice(g.card.topic)}`, tally), h('p', { class: 'g-how' }, voice(`Drag the glowing card up to him.`)), h('p', { class: 'g-tip' }, voice(g.card.tip))]));
      if (g && phase === 'ask') say(`Next: ${voice(g.card.topic)}`);
    } else {
      guide.replaceChildren(h('p', { class: 't-brief' }, h('b', {}, g ? station.sections[g.section] : 'Nothing left to tick.'),
        tally, g ? h('span', {}, `${g.left} left here`) : null));
    }
  }

  function hint() {
    if (busy || (phase !== 'ask' && phase !== 'file')) return;
    const got = engine.hint();
    if (!got) { line('tip', 'Hint', voice('Nothing left to hint at. Are you done with him?')); return; }
    audio.sfx('page');
    if (phase === 'file') { lane.classList.add('long'); note('', voice(got.text)); refresh(); return; }
    if (got.level === 2) { glowing = got.id; showHand(); }
    line('tip', got.level === 1 ? 'Hint. Press again for more' : 'Hint', voice(got.text));
    say(voice(got.text));
    refresh();
  }
  function toggleNotes(open = sheet.hidden) {
    sheet.hidden = !open;
    notes.setAttribute('aria-expanded', String(open));
  }

  // ---------- endings ----------
  function panel(p: Phase, ...kids: Node[]) {
    phase = p;
    busy = false;
    glowing = null;
    toggleNotes(false);
    dock.className = `t-dock panel ${p}`;
    dock.setAttribute('aria-label', 'What next');
    dock.replaceChildren(...kids);
    acts.hidden = true;
    guide.hidden = true;
    dock.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }
  const button = (text: string, fn: () => void, cls = '', data = 'data-go') => h('button', { type: 'button', class: `btn ${cls}`, [data]: true, onclick: fn }, text);
  function report(summary?: string) {
    if (stopped) return;
    const r = engine.finish(summary);
    stop();
    o.done(r);
  }
  function confirmEnd() {
    if (busy || phase !== 'ask') return;
    line('tip', 'Examiner', voice('Finished with him? There is no coming back.'));
    const left = engine.state.left;
    if (easy && left) note('miss', `${left} ${left === 1 ? 'question' : 'questions'} still to ask.`);
    panel('confirm', h('div', { class: 'row' },
      button('Not yet', () => { acts.hidden = false; guide.hidden = blind; lane.replaceChildren(); idle(); guideKey = ''; showHand(true); }, '', 'data-back'),
      button('I am done', summarise, 'primary', 'data-done')));
  }
  function summarise() {
    engine.end();
    audio.sfx('page');
    const { question, options } = patient.summary;
    const mixed = [...options].sort(() => Math.random() - 0.5);
    const give = (text: string, paper: HTMLElement) => {
      if (busy) return;
      busy = true;
      throwAt(paper, middle(spot), () => {
        const right = text === patient.summary.right;
        if (blind) { report(text); return; }
        audio.sfx(right ? 'win' : 'bad');
        scene.react(right ? 'happy' : 'sigh');
        pop(right ? '+150' : 'Not quite', right ? 'hot' : 'bad');
        lane.replaceChildren();
        lane.className = 't-lane off';
        panel('why',
          h('div', { class: 't-paper' }, h('b', { class: right ? 'ok' : 'miss' }, right ? 'That is the one.' : 'The better answer'), h('p', {}, voice(patient.summary.right)), h('p', { class: 'small' }, voice(patient.summary.why))),
          button('See the mark sheet', () => report(text), 'primary', 'data-sheet'));
        say(`${right ? 'Right.' : `The better answer: ${patient.summary.right}`} ${patient.summary.why}`);
      });
    };
    line('tip', 'Examiner', question);
    panel('sum', ...mixed.map((text) => {
      const paper: HTMLElement = h('button', { type: 'button', class: 't-card wide', 'data-option': text, 'aria-pressed': 'false' }, h('span', {}, voice(text)), h('em', {}, 'Tap again to say it'));
      paper.addEventListener('click', tapped(paper, () => {
        if (picked === text) { give(text, paper); return; }
        picked = text;
        audio.sfx('select');
        for (const p of dock.children) p.setAttribute('aria-pressed', String(p === paper));
      }));
      grab(paper, () => [{ el: spot, drop: () => give(text, paper) }], () => give(text, paper));
      return paper;
    }));
    picked = null;
    say(question);
  }
  function die() {
    if (blind) { halt(); return; }
    busy = true;
    audio.stopMonitor(); audio.flatline(); audio.setFlow(0);
    line('red', 'Flatline', `${voice(patient.name)} has flatlined. Politely.`);
    dock.replaceChildren();
    void scene.die().then(() => {
      if (stopped) return;
      panel('dead',
        h('div', { class: 't-paper' }, h('b', { class: 'miss' }, 'Where the hearts went'), h('ul', {}, ...engine.lost().map((w) => h('li', {}, voice(w)))),
          h('p', { class: 'small' }, 'Resuscitating gives one heart back. This attempt can then score no higher than a C.')),
        h('div', { class: 'row' }, button('Stop here', () => report()), button('Resuscitate', () => {
          if (!engine.resuscitate()) return;
          audio.sfx('defib');
          void scene.revive();
          acts.hidden = false; guide.hidden = false; guideKey = '';
          patientSays('I saw a bright light. It was the ward ceiling.');
          showHand(true);
        }, 'alarm', 'data-resus')));
    });
  }
  function halt() {
    if (phase === 'stopped') return;
    engine.end();
    line('tip', 'Examiner', engine.state.dead ? voice('Stop there, please. The patient cannot take any more.') : 'Time. Eight minutes are up.');
    panel('stopped', button('See the mark sheet', () => report(), 'primary', 'data-sheet'));
  }

  // ---------- clock and keys ----------
  const tick = window.setInterval(() => {
    refresh();
    if (blind && engine.state.over && ['ask', 'file', 'confirm'].includes(phase) && !busy) { halt(); return; }
    if (performance.now() - lastMove > 25_000 && phase === 'ask') { lastMove = performance.now(); scene.react('sigh'); }
  }, 250);
  function keys(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || busy || !el.isConnected || el.closest('[inert]')) return;
    const k = e.key.toLowerCase();
    if (e.key === 'Escape' && !sheet.hidden) { toggleNotes(false); return; }
    if (phase !== 'ask' && phase !== 'file') return;
    const n = Number(k);
    if (n >= 1 && n <= dock.children.length) {
      const b = dock.children[n - 1] as HTMLElement;
      if (b.tagName !== 'BUTTON') return;
      b.focus({ preventScroll: true });
      b.click();
    } else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && dock.querySelector('button')) {
      const all = [...dock.querySelectorAll<HTMLElement>('button')];
      const at = all.indexOf(document.activeElement as HTMLElement);
      all[(at + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length].focus({ preventScroll: true });
      e.preventDefault();
    } else if (e.key === 'ArrowUp' && phase === 'ask') {
      const id = (document.activeElement as HTMLElement | null)?.dataset?.card ?? picked;
      if (id) { e.preventDefault(); ask(id); }
    } else if (k === 'n') swap();
    else if (k === 'c') toggleNotes();
    else if (k === 'h' && !hintButton.hidden) hint();
  }
  addEventListener('keydown', keys);

  function stop() {
    if (stopped) return;
    stopped = true;
    clearInterval(tick);
    timers.forEach((t) => clearTimeout(t));
    fit.disconnect();
    removeEventListener('keydown', keys);
    root.removeProperty('--talk-top');
    root.removeProperty('--talk-height');
  }

  function idle() {
    line('tip', 'How it works', voice(`Drag a card up to him to ask it, or tap it twice. Some cards do not belong here.`));
  }
  idle();
  showHand();
  if (import.meta.env.DEV) Object.assign(window, { __talk: engine, __squeeze: squeeze }); // for the playtest bot
  return { el, stop };
}

export { TALKS };

/** The picture that goes with "What are their jobs?": a doctor with a bag, a nurse with a syringe. */
function picture(): HTMLElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 120 96');
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', 'A drawing of a doctor with a bag and a nurse with a syringe');
  s.innerHTML = `<g fill="none" stroke="#1C2B3A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="34" cy="16" r="8"/><path d="M26 14c1-9 15-9 16 0-5-3-10-1-16 0M31 19q3 2.500 6 0"/>
    <path d="M27 26c-7 2-9 8-10 20l3 1M41 26c7 2 9 8 11 17M27 26l-4 38h22l-4-38M34 26v38M29 25c0 10 2 13 5 13s5-3 5-13"/><circle cx="34" cy="41" r="2.200"/>
    <path d="M29 64v24h-5M39 64v24h5M46 46h18v14H46zM51 46v-4h8v4M55 49v8M51 53h8"/>
    <circle cx="90" cy="18" r="8"/><path d="M82 12l1-8h14l1 8zM90 5.500v5M87.500 8h5M87 21q3 2.500 6 0"/>
    <path d="M83 28l-3 36h20l-3-36zM83 28c-6 1-8 6-7 15l10 4M97 28c6 1 8 6 7 15l-10 5M86 28l4 4 4-4M84 64v24h-4M95 64v24h4"/>
    <path d="M84 40l9 11M82 42l4-4M93 51l3 4"/></g>`;
  const box = h('div', { class: 't-picture' });
  box.append(s);
  return box;
}
