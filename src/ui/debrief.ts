/** The examiner's mark sheet: ticks, red-pen misses, a stamped grade. */
import { prof, PROF_NAME } from './profs';
import type { PatientCase, Report, Station } from '../types';
import { h, icon } from './dom';

export function debrief(
  station: Station, patient: PatientCase, r: Report,
  go: { again: () => void; drill?: () => void; ward: () => void },
): HTMLElement {
  const done = new Set(r.done), missed = new Set(r.missed), late = new Set(r.outOfFlow);
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const secs = Math.round(r.ms / 1000);
  const verdict = r.unsafe.length && r.grade === 'F' ? 'The patient would like a different student.'
    : r.mode === 'practice' && r.completion >= 0.95 ? 'Every step done. Now try it on Normal.'
    : ({ S: 'Examiner has nothing to add. Rare.', A: 'Clean. A few small things.', B: 'A pass with homework.', C: 'Survivable. Read the red ink.', F: 'Read the red ink, then go again.' } as const)[r.grade];

  const sections = station.sections.map((name, i) => {
    const rows = station.steps.filter((s) => s.section === i && (done.has(s.id) || missed.has(s.id) || (s.optional && r.mode !== 'drill')));
    if (!rows.length) return null;
    return h('section', {}, h('h3', {}, name), h('ul', { class: 'marks' }, ...rows.map((s) => {
      const ok = done.has(s.id), extra = !!s.optional;
      return h('li', { class: ok ? 'ok' : extra ? 'extra' : 'miss' },
        h('span', { class: 'no' }, s.no),
        h('span', { class: 'what' }, s.label.replace(/^\(Optional\) /, ''), extra ? h('b', { class: 'bonus' }, 'Optional') : null,
          s.critical && !ok ? h('em', {}, ' Critical step.') : null,
          ok && late.has(s.id) ? h('em', {}, ' Done, but later than the routine puts it.') : null,
          ok ? null : extra ? h('span', { class: 'small' }, ' Not done. It costs nothing.') : h('span', { class: 'pen' }, s.tip)),
        ok || !extra ? h('span', { class: 'mark', role: 'img', 'aria-label': ok ? 'Done' : 'Missed' }, icon(ok ? 'tick' : 'cross')) : h('span', { class: 'mark' }, '–'));
    })));
  });

  const note = prof(r.grade, performance.now());
  const f = r.findings, talk = station.group === 'talk';
  const lines = (title: string, items: string[], cls: string) =>
    items.length ? [h('h4', {}, title), h('ul', { class: `found ${cls}` }, ...items.map((x) => h('li', {}, x)))] : [];

  return h('div', { class: 'sheet tall report' },
    h('div', { class: 'head' },
      h('div', {},
        h('h2', {}, `${station.short}${r.mode === 'drill' ? ' drill' : ''}`),
        h('p', {}, `${patient.name}, ${patient.age}`),
        h('p', { class: 'total' }, h('b', { 'data-total': true }, String(r.score)), ' points')),
      h('span', { class: `stamp g-${r.grade}`, role: 'img', 'aria-label': `Grade ${r.grade}` }, r.grade)),
    h('p', { class: 'verdict' }, verdict),
    note ? h('p', { class: 'prof-note' }, h('img', { src: `/patients/prof-${note.who}.png`, alt: '', width: '52', height: '52' }), h('span', {}, h('b', {}, `${PROF_NAME[note.who]}: `), note.line)) : null,
    h('dl', { class: 'stats' },
      ...([['Completion', pct(r.completion)], ['Technique', pct(r.technique)], ['Flow', pct(r.flow)], ['Comfort', pct(r.comfort)],
        ['Best combo', `×${r.bestCombo}`], ['Time', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`]] as const)
        .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
    r.unsafe.length ? h('section', {}, h('h3', {}, 'Unsafe'), h('ul', { class: 'why' }, ...r.unsafe.map((u) => h('li', {}, icon('cross'), u.message)))) : null,
    f ? h('section', {}, h('h3', {}, talk ? 'Your summary' : 'Your presentation'),
      h('p', { class: f.diagnosisRight ? 'dx ok' : 'dx miss' }, talk ? (f.diagnosisRight ? 'You picked the right summary.' : 'A better summary was available.') : f.diagnosisRight ? `Diagnosis correct: ${patient.diagnosis}.` : `The diagnosis was ${patient.diagnosis}.`),
      ...lines('Right', f.right, 'ok'), ...lines('Not there', f.wrong, 'miss'), ...lines('Left out', f.missed, 'miss')) : null,
    ...sections,
    h('div', { class: 'row sticky' },
      h('button', { type: 'button', class: 'btn', 'data-ward': true, onclick: go.ward }, 'Ward'),
      go.drill ? h('button', { type: 'button', class: 'btn', onclick: go.drill }, 'Drill weak steps') : null,
      h('button', { type: 'button', class: 'btn primary', onclick: go.again }, 'Try again')));
}
