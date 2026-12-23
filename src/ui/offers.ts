/** The swipe round after Finish: "To complete my examination, I would like to..." Right = offer, left = skip. */
import { PHRASES } from '../content';
import { buildOfferDeck, type Engine } from '../engine';
import type { ActResult, AudioAPI, Context, Mode, Phrase, Station } from '../types';
import { h, icon } from './dom';

const LIMIT: Partial<Record<Mode, number>> = { ward: 5000, exam: 3000 };

export interface OfferRound { el: HTMLElement; stop: () => void; key: (k: string) => void }

export function offerRound(o: {
  station: Station; engine: Engine; mode: Mode; ctx: Context; audio: AudioAPI; say: (t: string) => void; done: () => void;
}): OfferRound {
  const { engine, mode, audio } = o;
  const deck = buildOfferDeck(o.station, PHRASES);
  const limit = LIMIT[mode];
  const blind = mode === 'exam';
  let i = 0, busy = false, timer = 0, advance = 0;

  const face = examiner();
  const count = h('span', { class: 'o-count' });
  const tally = h('output', { class: 'o-score' });
  const bar = h('i', {});
  const stage = h('div', { class: 'o-stage' });
  const note = h('p', { class: 'o-note' });
  const no = h('button', { type: 'button', class: 'o-btn no', 'data-swipe': 'left', onclick: () => choose(false) }, icon('cross'), 'Skip');
  const yes = h('button', { type: 'button', class: 'o-btn yes', 'data-swipe': 'right', onclick: () => choose(true) }, 'Offer', icon('tick'));
  const el = h('div', { class: 'offers' },
    h('div', { class: 'o-top' }, face.el, h('p', { class: 'o-say' }, o.station.swipe?.prompt ?? 'To complete my examination, I would like to…')),
    h('div', { class: 'o-meta' }, count, ...(blind ? [] : [tally])),
    ...(limit ? [h('div', { class: 'o-time', 'aria-hidden': 'true' }, bar)] : []),
    stage, note,
    h('div', { class: 'o-btns' }, no, yes),
    h('p', { class: 'o-keys' }, 'Swipe the card, or use the left and right arrow keys.'));

  const cardFor = (p: Phrase) => h('div', { class: 'o-card', 'data-card': p.id },
    h('p', {}, p.text), h('span', { class: 'o-stamp offer' }, 'Offer'), h('span', { class: 'o-stamp skip' }, 'Skip'));

  let card: HTMLElement;
  function deal() {
    busy = false;
    if (i >= deck.length) { stop(); o.done(); return; }
    card = cardFor(deck[i]);
    const next = deck[i + 1] ? cardFor(deck[i + 1]) : null;
    next?.classList.add('under');
    next?.setAttribute('aria-hidden', 'true');
    stage.replaceChildren(...(next ? [next, card] : [card]));
    drag(card);
    count.textContent = `Card ${i + 1} of ${deck.length}`;
    tally.textContent = `${engine.state.score} points, ×${engine.state.combo}`;
    face.mood('');
    o.say(deck[i].text);
    if (limit) {
      bar.style.animation = 'none';
      void bar.offsetWidth;
      bar.style.animation = `drain ${limit}ms linear forwards`;
      timer = window.setTimeout(() => choose(null), limit);
    }
  }

  function drag(c: HTMLElement) {
    let x0 = 0, dx = 0, at = 0, held = false;
    const [offer, skip] = [c.querySelector<HTMLElement>('.offer')!, c.querySelector<HTMLElement>('.skip')!];
    const tilt = () => {
      c.style.transform = `translateX(${dx}px) rotate(${dx / 16}deg)`;
      offer.style.opacity = String(Math.max(0, Math.min(1, dx / 80)));
      skip.style.opacity = String(Math.max(0, Math.min(1, -dx / 80)));
    };
    c.addEventListener('pointerdown', (e) => { if (busy) return; held = true; x0 = e.clientX; dx = 0; at = performance.now(); c.setPointerCapture(e.pointerId); c.classList.add('held'); });
    c.addEventListener('pointermove', (e) => { if (!held || busy) return; dx = e.clientX - x0; tilt(); });
    const up = (cancel: boolean) => {
      if (!held || busy) return;
      held = false;
      c.classList.remove('held');
      const flick = Math.abs(dx) > 30 && Math.abs(dx) / (performance.now() - at) > 0.5;
      if (!cancel && (Math.abs(dx) > 90 || flick)) choose(dx > 0);
      else { dx = 0; tilt(); }
    };
    c.addEventListener('pointerup', () => up(false));
    c.addEventListener('pointercancel', () => up(true));
  }

  /** true = offer, false = skip, null = ran out of time (nothing is said, so a real one stays missed). */
  function choose(offer: boolean | null) {
    if (busy || i >= deck.length) return;
    busy = true;
    clearTimeout(timer);
    bar.style.animationPlayState = 'paused';
    const phrase = deck[i];
    let r: ActResult | null = null;
    if (offer === true) r = engine.act({ kind: 'speech', phrase: phrase.id, ctx: { ...o.ctx } });
    else if (offer === false) r = engine.skipOffer(phrase.id);
    const right = !!r && (offer ? r.kind === 'step' || r.kind === 'outOfFlow' : r.kind === 'neutral');

    if (offer !== null) {
      const stamp = card.querySelector<HTMLElement>(offer ? '.offer' : '.skip')!;
      stamp.style.opacity = '1';
      card.classList.add(offer ? 'away-right' : 'away-left');
      card.style.transform = '';
    } else card.classList.add('slow');

    if (blind) {
      audio.sfx('select');
      note.textContent = offer === null ? 'Too slow.' : '';
    } else {
      face.mood(right ? 'nod' : 'brow');
      audio.sfx(right ? (r!.combo >= 4 ? 'great' : 'good') : 'bad', r?.combo ?? 1);
      let line: string;
      if (offer === null) line = 'Too slow.';
      else if (right) line = `Right. +${r!.points}`;
      else line = offer ? 'No. That is not an offer on this station’s sheet.' : 'Missed one. This station wants it offered.';
      if (mode === 'practice' && !right) line += ` (“${phrase.text}”)`;
      note.textContent = line;
      note.className = `o-note ${right ? 'ok' : 'miss'}`;
      o.say(line);
    }
    i++;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    advance = window.setTimeout(deal, still ? 250 : mode === 'exam' ? 220 : 380);
  }

  function stop() { clearTimeout(timer); clearTimeout(advance); }
  deal();
  return { el, stop, key: (k) => { if (k === 'ArrowRight') choose(true); else if (k === 'ArrowLeft') choose(false); } };
}

/** The examiner: nods when right, raises an eyebrow when not. */
function examiner(): { el: Element; mood: (m: '' | 'nod' | 'brow') => void } {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 80 80');
  el.setAttribute('class', 'examiner');
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<g class="head">
    <circle cx="40" cy="42" r="28" fill="#D9A782"/>
    <path d="M12 38C12 8 68 8 68 38 58 24 46 24 40 22 30 30 20 28 12 38z" fill="#4A5A66"/>
    <g fill="none" stroke="#1C2B3A" stroke-width="2.5" stroke-linecap="round">
      <path class="brow-l" d="M24 36q6-3 11 0"/><path class="brow-r" d="M45 36q6-3 11 0"/>
      <circle cx="30" cy="45" r="7"/><circle cx="50" cy="45" r="7"/><path d="M37 44h6"/>
      <path class="mouth" d="M32 60h16"/>
    </g>
    <circle cx="30" cy="45" r="2" fill="#1C2B3A"/><circle cx="50" cy="45" r="2" fill="#1C2B3A"/>
  </g>`;
  return { el, mood: (m) => el.setAttribute('class', `examiner ${m}`) };
}
