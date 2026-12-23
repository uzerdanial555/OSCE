/** All sound is synthesised here. Heart and breath sounds are schematic, but their timing is right. */
import type { AudioAPI, PercussNote, Sfx, SoundId } from '../types';

type Curve = [time: number, level: number][];
interface ToneOpts { type?: OscillatorType; to?: number; attack?: number }
interface NoiseOpts { q?: number; to?: number }

/** A group of sounds that can be faded and stopped together without clicking. */
class Voice {
  readonly out: GainNode;
  private sources = new Set<AudioScheduledSourceNode>();
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private ac: AudioContext, dest: AudioNode, private noiseBuf: AudioBuffer, level = 1) {
    this.out = ac.createGain();
    this.out.gain.value = level;
    this.out.connect(dest);
  }

  private envelope(t: number, curve: Curve): GainNode {
    const g = this.ac.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    for (const [dt, v] of curve) g.gain.linearRampToValueAtTime(v, t + dt);
    g.connect(this.out);
    return g;
  }

  private run(src: AudioScheduledSourceNode, g: GainNode, t: number, end: number, offset?: number) {
    this.sources.add(src);
    src.onended = () => { this.sources.delete(src); g.disconnect(); };
    if (offset === undefined) src.start(t);
    else (src as AudioBufferSourceNode).start(t, offset);
    src.stop(end);
  }

  tone(t: number, freq: number, dur: number, peak: number, o: ToneOpts = {}) {
    const osc = this.ac.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const attack = o.attack ?? 0.006;
    const g = this.envelope(t, [[attack, peak], [Math.max(attack + 0.001, dur * 0.5), peak * 0.45], [dur, 0]]);
    osc.connect(g);
    this.run(osc, g, t, t + dur + 0.02);
  }

  /** Band-passed noise following an arbitrary loudness curve. */
  noise(t: number, freq: number, curve: Curve, o: NoiseOpts = {}) {
    const dur = curve[curve.length - 1][0];
    const src = this.ac.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    if (o.to) f.frequency.linearRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q ?? 1;
    const g = this.envelope(t, curve);
    src.connect(f);
    f.connect(g);
    this.run(src, g, t, t + dur + 0.02, Math.random() * 1.5);
  }

  /** Calls `cycle(t)` slightly ahead of time; it returns how long that cycle lasts. */
  loop(cycle: (t: number) => number) {
    let next = this.ac.currentTime + 0.05;
    const pump = () => {
      if (next < this.ac.currentTime) next = this.ac.currentTime + 0.05; // the tab was asleep
      while (next < this.ac.currentTime + 0.3) next += cycle(next);
    };
    pump();
    this.timer = setInterval(pump, 100);
  }

  fade(level: number) {
    this.out.gain.setTargetAtTime(level, this.ac.currentTime, 0.08);
  }

  stop() {
    clearInterval(this.timer);
    const t = this.ac.currentTime;
    const g = this.out.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + 0.06);
    for (const s of this.sources) s.stop(t + 0.08);
    setTimeout(() => this.out.disconnect(), 250);
  }
}

/** ---------- body sounds ---------- */

const beatLength = (bpm: number, irregular?: boolean) =>
  (60 / Math.max(20, bpm)) * (irregular ? 0.65 + Math.random() * 0.75 : 1);

/** Lub and dub. The noise and upper partials are what a phone speaker actually reproduces. */
function heartSound(v: Voice, t: number, which: 1 | 2, level: number) {
  const [f, dur] = which === 1 ? [130, 0.1] : [185, 0.075];
  v.tone(t, f, dur, level * 0.55, { to: f * 0.6 });
  v.tone(t, f * 2.1, dur * 0.7, level * 0.2, { type: 'triangle', to: f * 1.4 });
  v.noise(t, which === 1 ? 260 : 420, [[0.006, level * 0.8], [dur * 0.6, 0]], { q: 1.4 });
}

function heartCycle(v: Voice, t: number, id: SoundId, len: number, bell: boolean) {
  const systole = Math.min(0.34, len * 0.4);
  const s2 = t + systole;
  const diastole = len - systole;
  heartSound(v, t, 1, 0.8);
  heartSound(v, s2, 2, id === 'heartAS' ? 0.4 : 0.8);

  if (id === 'heartAS') {
    // ejection systolic: starts after S1, swells to mid-late systole, gone before S2
    const d = systole - 0.09;
    const curve: Curve = [[d * 0.25, 0.3], [d * 0.6, 0.9], [d * 0.8, 0.45], [d, 0]];
    v.noise(t + 0.06, 380, curve, { q: 1.8 });
    v.noise(t + 0.06, 780, curve.map(([x, y]): Curve[number] => [x, y * 0.4]), { q: 3 });
  } else if (id === 'heartAR') {
    // early diastolic: loudest right after S2, then fades; high and blowing
    const d = diastole * 0.65;
    const k = bell ? 0.4 : 1;
    v.noise(s2 + 0.04, 750, [[0.025, 0.55 * k], [d * 0.45, 0.22 * k], [d, 0]], { q: 1.2, to: 620 });
  } else if (id === 'heartMS') {
    // opening snap, then a low mid-diastolic rumble that fades (no presystolic swell: this patient is in AF); faint without the bell
    const k = bell ? 1 : 0.1;
    v.tone(s2 + 0.08, 420, 0.03, bell ? 0.2 : 0.1, { type: 'triangle' });
    const from = s2 + 0.13;
    const d = Math.max(0.1, t + len - from - 0.01);
    for (let x = 0; x < d - 0.02; x += 0.034) {
      const p = x / d;
      const amp = (0.75 - p * 0.5) * k;
      v.noise(from + x, 230, [[0.012, amp], [0.033, 0]], { q: 2 });
      v.tone(from + x, 105, 0.033, amp * 0.25, { type: 'triangle', attack: 0.012 });
    }
  }
}

function carotidCycle(v: Voice, t: number, id: SoundId) {
  v.noise(t + 0.08, 320, [[0.04, 0.7], [0.16, 0]], { q: 1.5 });
  if (id === 'carotidBruit') v.noise(t + 0.09, 520, [[0.1, 0.65], [0.26, 0]], { q: 2.5, to: 680 });
}

function breathCycle(v: Voice, t: number, id: SoundId, len: number) {
  const bronchial = id === 'breathBronchial';
  const insp = len * (bronchial ? 0.33 : 0.4);
  const gap = bronchial ? len * 0.12 : 0;
  const exp = len * (bronchial ? 0.4 : 0.35);
  const level = id === 'breathReduced' ? 0.09 : bronchial ? 0.6 : 0.4;
  const freq = bronchial ? 850 : 430;
  const q = bronchial ? 1.6 : 0.8;
  const eStart = t + insp + gap;
  v.noise(t, freq, [[insp * 0.5, level], [insp * 0.85, level * 0.75], [insp, 0]], { q, to: freq * 1.2 });
  // vesicular breathing fades early in expiration; bronchial stays as loud all the way
  const expCurve: Curve = bronchial
    ? [[exp * 0.15, level], [exp * 0.85, level * 0.9], [exp, 0]]
    : [[exp * 0.2, level * 0.5], [exp * 0.65, level * 0.12], [exp, 0]];
  v.noise(eStart, freq * 0.85, expCurve, { q, to: freq * 0.7 });

  if (id === 'breathWheeze') {
    for (const [f, a] of [[420, 0.12], [630, 0.07]]) v.tone(eStart, f, exp * 1.15, a, { to: f * 0.88, attack: exp * 0.2 });
  }
  if (id === 'breathCrackles') {
    // fine late-inspiratory crackles
    for (let i = 0; i < 16; i++) {
      v.noise(t + insp * (0.5 + 0.5 * Math.random()), 900 + Math.random() * 900, [[0.001, 0.9], [0.009, 0]], { q: 2 });
    }
  }
}

/** A buzzy "ninety-nine": muffled in normal lung, clearer through consolidation. */
function voiceCycle(v: Voice, t: number, id: SoundId): number {
  const level = id === 'voiceReduced' ? 0.07 : id === 'voiceIncreased' ? 0.5 : 0.25;
  const bright = id === 'voiceIncreased' ? 2.6 : 1;
  [[0, 0.2], [0.24, 0.18], [0.46, 0.38]].forEach(([at, dur], i) => {
    const f = i === 1 ? 135 : 150;
    v.tone(t + at, f, dur, level * 0.5, { to: f * 0.9, attack: 0.04 });
    v.tone(t + at, f * 2, dur, level * 0.45, { type: 'triangle', attack: 0.04 });
    v.tone(t + at, f * 3, dur, level * 0.12 * bright, { type: 'sawtooth', attack: 0.04 });
  });
  return 1.8;
}

function bowelCycle(v: Voice, t: number): number {
  const n = 1 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) {
    const f = 220 + Math.random() * 380;
    v.tone(t + i * 0.09 + Math.random() * 0.05, f, 0.05 + Math.random() * 0.1, 0.22, { to: f * (0.6 + Math.random()) });
  }
  return 0.5 + Math.random() * 1.6;
}

/** ---------- instruments ---------- */

/** A tendon hammer on a thumb: a soft rubbery knock. */
function hammerTap(v: Voice, t: number) {
  v.tone(t, 240, 0.07, 0.45, { to: 150, attack: 0.002 });
  v.tone(t, 640, 0.035, 0.18, { type: 'triangle', attack: 0.002 });
  v.noise(t, 900, [[0.002, 0.35], [0.03, 0]], { q: 1 });
}

/** 128 Hz is below a phone speaker, so the octaves above carry it. It dies away like a real fork. */
function forkHum(v: Voice, t: number) {
  v.noise(t, 2600, [[0.002, 0.25], [0.02, 0]], { q: 3 });
  for (const [f, a] of [[128, 0.2], [256, 0.14], [384, 0.07]]) v.tone(t, f, 8, a, { attack: 0.02 });
}

function velcroRip(v: Voice, t: number) {
  for (let i = 0; i < 22; i++) {
    v.noise(t + i * 0.016 + Math.random() * 0.008, 2200 + Math.random() * 1800, [[0.002, 0.3], [0.012, 0]], { q: 1.5 });
  }
}

/** One squeeze of the bulb and the puff of air into the cuff. */
function cuffPump(v: Voice, t: number) {
  v.noise(t, 500, [[0.05, 0.3], [0.2, 0.1], [0.26, 0]], { q: 1.2, to: 900 });
  v.tone(t, 95, 0.1, 0.12, { to: 70 });
}

/** A happy cat: low pulses, fast, swelling with each breath. */
function purrCycle(v: Voice, t: number): number {
  for (let x = 0; x < 1.5; x += 0.042) {
    const swell = 0.35 + 0.65 * Math.sin((Math.PI * x) / 1.5);
    v.noise(t + x, 190, [[0.008, 0.5 * swell], [0.034, 0]], { q: 2.5 });
    v.tone(t + x, 140, 0.03, 0.1 * swell, { type: 'triangle' });
  }
  return 1.7;
}

/** How loud each Korotkoff sound is as the cuff comes down. `p` runs from 0 at systolic to 1 at diastolic. */
function korotkoff(v: Voice, t: number, p: number) {
  if (p < 0.2) { // I: clear tapping
    v.tone(t, 190, 0.06, 0.4, { to: 130 });
    v.noise(t, 700, [[0.004, 0.45], [0.04, 0]], { q: 1.5 });
  } else if (p < 0.45) { // II: softer, swishing
    v.tone(t, 180, 0.06, 0.25, { to: 130 });
    v.noise(t + 0.02, 520, [[0.03, 0.35], [0.14, 0]], { q: 2 });
  } else if (p < 0.8) { // III: crisp and loud
    v.tone(t, 210, 0.07, 0.55, { to: 140 });
    v.noise(t, 800, [[0.004, 0.55], [0.05, 0]], { q: 1.5 });
  } else { // IV: muffled, fading
    v.tone(t, 150, 0.08, 0.3 * (1.3 - p), { to: 110, attack: 0.02 });
  }
}

/** ---------- effects ---------- */

function playSfx(v: Voice, t: number, s: Sfx, level: number) {
  const up = 2 ** (((Math.min(5, Math.max(1, level)) - 1) * 2) / 12);
  const notes = (fs: number[], step: number, dur: number, peak: number, type: OscillatorType = 'triangle') =>
    fs.forEach((f, i) => v.tone(t + i * step, f * up, dur, peak, { type }));
  switch (s) {
    case 'tick': v.tone(t, 1500, 0.03, 0.12); break;
    case 'select': v.tone(t, 520, 0.07, 0.18, { type: 'triangle', to: 780 }); break;
    case 'good': notes([660, 880], 0.07, 0.14, 0.22); break;
    case 'great': notes([660, 880, 1320], 0.065, 0.18, 0.22); break;
    case 'bad': v.tone(t, 220, 0.22, 0.2, { type: 'sawtooth', to: 150 }); break;
    case 'heartLost':
      v.tone(t, 440, 0.18, 0.2, { type: 'square', to: 330 });
      v.tone(t + 0.18, 300, 0.4, 0.18, { type: 'square', to: 150 });
      break;
    case 'wash':
      for (let i = 0; i < 4; i++) v.noise(t + i * 0.13, 2600, [[0.05, 0.2], [0.11, 0]], { q: 0.8 });
      break;
    case 'cloth': v.noise(t, 1200, [[0.08, 0.25], [0.3, 0]], { q: 0.6, to: 700 }); break;
    case 'bed':
      v.tone(t, 90, 0.5, 0.1, { type: 'sawtooth', to: 120, attack: 0.08 });
      v.noise(t, 320, [[0.08, 0.15], [0.5, 0]], { q: 3 });
      break;
    case 'star': notes([1047, 1319, 1568, 2093], 0.055, 0.2, 0.16, 'sine'); break;
    case 'defib':
      v.tone(t, 300, 0.7, 0.12, { type: 'sawtooth', to: 1600, attack: 0.3 });
      v.noise(t + 0.72, 500, [[0.004, 0.8], [0.2, 0]], { q: 0.5 });
      v.tone(t + 0.72, 110, 0.25, 0.5, { to: 50 });
      break;
    case 'page': for (let i = 0; i < 3; i++) v.tone(t + i * 0.16, 1180, 0.1, 0.12, { type: 'square' }); break;
    case 'win': notes([523, 659, 784, 1047, 784, 1047], 0.11, 0.3, 0.2); break;
  }
}

const NOTES: Record<PercussNote, { f: number; dur: number; tone: number; noise: number; nf: number }> = {
  resonant: { f: 150, dur: 0.24, tone: 0.55, noise: 0.35, nf: 320 },
  hyper: { f: 115, dur: 0.42, tone: 0.65, noise: 0.3, nf: 250 },
  tympanic: { f: 310, dur: 0.3, tone: 0.6, noise: 0.1, nf: 620 },
  dull: { f: 210, dur: 0.075, tone: 0.3, noise: 0.6, nf: 500 },
  stonyDull: { f: 290, dur: 0.035, tone: 0.2, noise: 1, nf: 1100 },
};

/** Pentatonic layers that build with the combo. */
const LAYERS: ((v: Voice, t: number) => number)[] = [
  (v, t) => { for (const f of [220, 330]) v.tone(t, f, 4, 0.02, { attack: 1.5 }); return 3.2; },
  (v, t) => { v.tone(t, 110, 0.3, 0.035, { type: 'triangle' }); v.tone(t, 220, 0.2, 0.02); return 0.8; },
  (v, t) => { [440, 523, 659, 587].forEach((f, i) => v.tone(t + i * 0.4, f, 0.28, 0.02, { type: 'triangle' })); return 1.6; },
  (v, t) => { [1319, 1568, 1760].forEach((f, i) => v.tone(t + i * 0.27, f, 0.2, 0.01)); return 1.6; },
];

/** Cuff pressure over one deflation, so the gauge on screen can follow the sound. */
export interface Deflation { from: number; to: number; mmHgPerSecond: number; durationMs: number }
export const DEFLATE_RATE = 6;
export function deflationPlan(systolic: number, diastolic: number): Deflation {
  const from = systolic + 20;
  const to = Math.max(0, diastolic - 15);
  return { from, to, mmHgPerSecond: DEFLATE_RATE, durationMs: ((from - to) / DEFLATE_RATE) * 1000 };
}

/** AudioAPI plus the instruments of the later stations. All are silent until unlock(). */
export interface GameAudio extends AudioAPI {
  hammer(): void;
  /** Strikes the tuning fork; it rings for 8 s or until forkStop(). */
  fork(): void; forkStop(): void;
  velcro(): void;
  pump(): void;
  /** Lets the cuff down with a hiss. Korotkoff sounds are heard between systolic and diastolic. */
  deflate(systolic: number, diastolic: number, bpm: number): Deflation;
  stopDeflate(): void;
  purr(): void; stopPurr(): void;
}

export function createAudio(): GameAudio {
  let ac: AudioContext | undefined;
  let master: GainNode;
  let noiseBuf: AudioBuffer;
  let muted = false;
  let monitor: Voice | undefined;
  let ausc: Voice | undefined;
  const layers: (Voice | undefined)[] = [];
  let ringing: Voice | undefined;
  let cuff: Voice | undefined;
  let cat: Voice | undefined;

  const voice = (level = 1) => new Voice(ac!, master, noiseBuf, level);

  function unlock() {
    if (!ac) {
      const Ctor = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ac = new Ctor();
      const limiter = ac.createDynamicsCompressor();
      limiter.connect(ac.destination);
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(limiter);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') void ac.resume();
  }

  /** Monitor and music step back while the stethoscope is on. */
  function duck(on: boolean) {
    monitor?.fade(on ? 0.12 : 1);
    for (const l of layers) l?.fade(on ? 0.15 : 1);
  }

  function stopMonitor() { monitor?.stop(); monitor = undefined; }
  function stopAuscultate() {
    if (!ausc) return;
    ausc.stop();
    ausc = undefined;
    duck(false);
  }
  /** A one-shot voice that is thrown away once it has finished. */
  function oneShot(ms: number, play: (v: Voice, t: number) => void) {
    if (!ac) return;
    const v = voice();
    play(v, ac.currentTime + 0.02);
    setTimeout(() => v.stop(), ms);
  }

  function forkStop() { ringing?.stop(); ringing = undefined; }
  function stopDeflate() { cuff?.stop(); cuff = undefined; }
  function stopPurr() { cat?.stop(); cat = undefined; }

  return {
    forkStop, stopDeflate, stopPurr,
    hammer: () => oneShot(300, hammerTap),
    velcro: () => oneShot(700, velcroRip),
    pump: () => oneShot(500, cuffPump),
    fork() {
      if (!ac) return;
      forkStop();
      ringing = voice();
      forkHum(ringing, ac.currentTime + 0.02);
    },
    deflate(systolic, diastolic, bpm) {
      const plan = deflationPlan(systolic, diastolic);
      if (!ac) return plan;
      stopDeflate();
      const v = (cuff = voice());
      const start = ac.currentTime + 0.05;
      const secs = plan.durationMs / 1000;
      v.noise(start, 3200, [[0.1, 0.05], [secs - 0.1, 0.02], [secs, 0]], { q: 0.7, to: 2400 });
      v.loop((t) => {
        const pressure = plan.from - (t - start) * plan.mmHgPerSecond;
        if (pressure <= systolic && pressure >= diastolic) korotkoff(v, t, (systolic - pressure) / Math.max(1, systolic - diastolic));
        return beatLength(bpm);
      });
      return plan;
    },
    purr() {
      if (!ac) return;
      stopPurr();
      const v = (cat = voice(0.7));
      v.loop((t) => purrCycle(v, t));
    },
    unlock,
    get muted() { return muted; },
    setMuted(b) {
      muted = b;
      if (ac) master.gain.setTargetAtTime(b ? 0 : 0.9, ac.currentTime, 0.02);
    },
    sfx: (s, level = 1) => oneShot(1600, (v, t) => playSfx(v, t, s, level)),
    percuss: (n) => oneShot(800, (v, t) => {
      const p = NOTES[n];
      v.noise(t, 2200, [[0.002, 0.3], [0.014, 0]], { q: 0.7 }); // finger on finger
      v.tone(t, p.f, p.dur, p.tone, { to: p.f * 0.8, attack: 0.003 });
      v.tone(t, p.f * 2.02, p.dur * 0.7, p.tone * 0.35, { attack: 0.003 });
      v.noise(t, p.nf, [[0.003, p.noise], [p.dur * 0.6, 0]], { q: 1.2 });
    }),
    startMonitor(bpm, irregular) {
      if (!ac) return;
      stopMonitor();
      const v = (monitor = voice(ausc ? 0.12 : 1));
      v.loop((t) => {
        v.tone(t, 880, 0.09, 0.06);
        return beatLength(bpm, irregular);
      });
    },
    stopMonitor,
    flatline() {
      if (!ac) return;
      stopMonitor();
      monitor = voice();
      monitor.tone(ac.currentTime + 0.02, 880, 3.2, 0.14, { attack: 0.05 });
    },
    auscultate(id, o) {
      if (!ac) return;
      stopAuscultate();
      if (id === 'silence') return;
      const v = (ausc = voice());
      duck(true);
      const breath = 60 / Math.min(40, Math.max(6, o.rr));
      v.loop((t) => {
        if (id === 'bowelNormal') return bowelCycle(v, t);
        if (id.startsWith('voice')) return voiceCycle(v, t, id);
        if (id.startsWith('breath')) { breathCycle(v, t, id, breath); return breath; }
        const len = beatLength(o.bpm, o.irregular);
        if (id.startsWith('carotid')) carotidCycle(v, t, id);
        else heartCycle(v, t, id, len, o.bell);
        return len;
      });
    },
    stopAuscultate,
    setFlow(combo) {
      if (!ac) return;
      LAYERS.forEach((cycle, i) => {
        const want = combo >= (i === 0 ? 1 : i + 1);
        const have = layers[i];
        if (want && !have) {
          const v = (layers[i] = voice(ausc ? 0.15 : 1));
          v.loop((t) => cycle(v, t));
        } else if (!want && have) {
          have.stop();
          layers[i] = undefined;
        }
      });
    },
  };
}
