/** The ward board: every station in five short groups, with the best grade so far at each difficulty. */
import { STATIONS, TALKS } from '../content';
import { asStation } from '../engine/talk';
import { getBest, pickDrill, type Drill } from '../engine/storage';
import type { Mode, Station } from '../types';
import { h } from './dom';

export const TALKING = TALKS.map(asStation);
const GROUPS: [Station['group'], string][] = [['medical', 'Medical'], ['neuro', 'Neuro'], ['msk', 'Joints'], ['surgical', 'Surgical'], ['talk', 'Talking']];
const LEVELS: [Mode, string][] = [['practice', 'Easy'], ['ward', 'Normal'], ['exam', 'Hard']];
const PAGES = 3;

function bests(id: string): HTMLElement | null {
  const tried = LEVELS.flatMap(([mode, name]) => { const b = getBest(id, mode); return b ? [[name, b.grade] as const] : []; });
  return tried.length ? h('span', { class: 'bests' }, ...tried.map(([name, grade]) => h('span', {}, `${name} `, h('b', { class: `g-${grade}` }, grade)))) : null;
}

export function board(go: { open: (s: Station) => void; drill: (s: Station, d: Drill) => void }): HTMLElement[] {
  const groups = GROUPS.map(([g, name]) => h('section', { class: 'group', 'aria-labelledby': `g-${g}` },
    h('h3', { id: `g-${g}` }, name),
    h('ul', { class: 'beds' }, ...[...STATIONS, ...TALKING].filter((s) => s.group === g).map((s) => h('li', {},
      h('button', { type: 'button', class: 'bed', 'data-station': s.id, onclick: () => go.open(s) }, h('strong', {}, s.short), bests(s.id)))))));
  const pages = STATIONS.flatMap((s) => { const d = pickDrill(s); return d ? [{ s, d }] : []; }).sort((a, b) => b.d.weak.length - a.d.weak.length);
  const paging = pages.length ? h('section', { class: 'paging', 'aria-label': 'Weak steps to practise' },
    h('p', {}, pages.length === 1 ? 'A patient is paging you' : `${pages.length} patients are paging you`),
    h('div', {}, ...pages.slice(0, PAGES).map(({ s, d }) => h('button', { type: 'button', class: 'pager', 'data-drill': s.id, onclick: () => go.drill(s, d) },
      h('strong', {}, s.short), h('span', {}, `${d.weak.length} weak ${d.weak.length === 1 ? 'step' : 'steps'}`))))) : null;
  return [...(paging ? [paging] : []), ...groups];
}
