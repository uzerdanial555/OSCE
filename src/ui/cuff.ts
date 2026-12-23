/** The BP cuff: hold to pump, let go and listen while the needle falls. The numbers come only at the end. */
import { deflationPlan, type GameAudio } from '../audio';
import type { PatientCase, Pose } from '../types';
import { h } from './dom';

const MAX = 240;
const PUMP_MS = 260, PUMP_STEP = 22;

export function createCuff(stage: HTMLElement, audio: GameAudio) {
  let el: HTMLElement | null = null, needle: SVGElement, label: HTMLElement;
  let timer = 0, frame = 0, pressure = 0;
  let token = 0;

  function show() {
    if (!el) {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('aria-hidden', 'true');
      const at = (v: number, r: number) => { const a = ((v / MAX) * 270 - 225) * Math.PI / 180; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`; };
      let marks = '';
      for (let v = 0; v <= MAX; v += 20) marks += `<path d="M${at(v, 44)}L${at(v, v % 40 ? 40 : 36)}"/>`;
      s.innerHTML = `<circle cx="50" cy="50" r="48" fill="#F1F3EC" stroke="#1C2B3A" stroke-width="3"/><g stroke="#1C2B3A" stroke-width="2">${marks}</g>`
        + [0, 40, 80, 120, 160, 200, 240].map((v) => { const [x, y] = at(v, 27).split(' '); return `<text x="${x}" y="${+y + 3.500}" text-anchor="middle" font-size="10" font-weight="700" fill="#1C2B3A">${v}</text>`; }).join('')
        + '<g class="needle"><path d="M50 56L50 12" stroke="#B4232C" stroke-width="3" stroke-linecap="round"/></g><circle cx="50" cy="50" r="5" fill="#1C2B3A"/>';
      needle = s.querySelector<SVGElement>('.needle')!;
      label = h('span', {});
      el = h('div', { class: 'gauge', 'data-gauge': true }, s, label);
      stage.append(el);
    }
    draw();
  }
  const draw = () => needle.setAttribute('transform', `rotate(${(pressure / MAX) * 270 - 135} 50 50)`);

  /** Stops whatever it is doing. The reading is lost. */
  function cancel() {
    token++;
    clearInterval(timer); cancelAnimationFrame(frame);
    audio.stopDeflate();
    el?.remove(); el = null; pressure = 0;
  }
  function pump(systolic: number) {
    cancel();
    show();
    label.textContent = 'Pumping';
    audio.velcro();
    timer = window.setInterval(() => {
      if (pressure >= systolic + 20) return;
      pressure = Math.min(systolic + 20, pressure + PUMP_STEP);
      audio.pump(); draw();
    }, PUMP_MS / 2);
  }
  /** Lets it down; `done` gets called when the needle has passed the last sound. */
  function release([systolic, diastolic, bpm]: [number, number, number], done: () => void) {
    clearInterval(timer);
    const mine = ++token;
    show();
    label.textContent = 'Letting it down';
    const plan = deflationPlan(systolic, diastolic);
    audio.deflate(systolic, diastolic, bpm);
    const start = performance.now();
    const fall = () => {
      if (mine !== token) return;
      const t = performance.now() - start;
      pressure = Math.max(plan.to, plan.from - (t / 1000) * plan.mmHgPerSecond);
      // the needle twitches with each beat that can be heard
      if (pressure < systolic && pressure > diastolic && !still) pressure += Math.max(0, Math.sin((t / 60_000) * bpm * 2 * Math.PI)) * 1.6;
      draw();
      if (t < plan.durationMs) frame = requestAnimationFrame(fall);
      else { cancel(); done(); }
    };
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    fall();
  }
  return { pump, release, cancel, get busy() { return !!el; } };
}

/** The reading for the way he is lying or standing now, if this patient has one. */
export const bpFor = (c: PatientCase, pose: Pose): [number, number, number] | undefined =>
  (pose === 'supine' ? c.bp?.supine : pose === 'standing' ? c.bp?.standing : undefined);
