/** Tiny DOM helpers. */
import { voice } from './cast';

export type Kid = Node | string | number | false | null | undefined;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...kids: (Kid | Kid[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false || v === null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat()) if (kid !== false && kid !== null && kid !== undefined) el.append(kid instanceof Node ? kid : voice(String(kid)));
  return el;
}

const PATHS: Record<string, string> = {
  look: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  hand: '<path d="M8 12V5a1.5 1.5 0 013 0v5-6.5a1.5 1.5 0 013 0V10 5a1.5 1.5 0 013 0v7-4a1.5 1.5 0 013 0v6c0 4.5-3 7.500-7 7.500-3 0-4.500-1.200-6-3.500L4 14.500c-1-1.600.8-3 2.200-1.700L8 14.500z"/>',
  percuss: '<path d="M4 17h11a2 2 0 000-4H9M13 13V5.500a1.800 1.800 0 013.600 0V11M5 6l3 3M3 11h3.500M10 3v3.500"/>',
  diaphragm: '<circle cx="15" cy="15" r="6"/><circle cx="15" cy="15" r="2"/><path d="M10 12C6 11 4 8 4 3"/>',
  bell: '<path d="M9 19c0-5 2-9 6-9s6 4 6 9z"/><path d="M15 10C15 6 12 4 4 3"/>',
  move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  hammer: '<path d="M4 4h6l3 4.500L10 13H4z"/><path d="M12 9.500l8.500 10.500"/>',
  torch: '<path d="M3 9.500h9l4-3v11l-4-3H3z"/><path d="M7 9.500v-1.500M19.500 12H22M19 8l2-1.500M19 16l2 1.500"/>',
  cotton: '<path d="M8 13.500a3.500 3.500 0 01-1-6.800 4.200 4.200 0 017.800-1.700 3.800 3.800 0 014.200 5.600 3.300 3.300 0 01-4 3.900 3.600 3.600 0 01-7-1z"/><path d="M11 15.500L5.500 21"/>',
  pin: '<circle cx="17" cy="7" r="3.500"/><path d="M14.500 9.500L4 20"/>',
  fork: '<path d="M8 3v7a4 4 0 008 0V3M12 14v7"/><path d="M4 5v4M20 5v4"/>',
  tape: '<circle cx="9" cy="10" r="6"/><circle cx="9" cy="10" r="1.800"/><path d="M9 16h12v4M13 16v2M17 16v2"/>',
  cuff: '<path d="M3 5h11v8H3zM14 7h3M8 13v3"/><path d="M8 16a4 4 0 004 4h2"/><circle cx="17.500" cy="18" r="3.500"/><path d="M17.500 18l1.500-1.500"/>',
  tourniquet: '<path d="M7 2.500c1 6-1 13 0 19M17 2.500c-1 6 1 13 0 19"/><path d="M5.500 10h13v4h-13zM18.500 11l3-2M18.500 13l3 2"/>',
  speak: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>',
  view: '<path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4"/><circle cx="12" cy="12" r="3"/>',
  hint: '<path d="M9 18h6M10 21h4M8.500 15C6 13 5.500 11.500 5.500 9.500a6.500 6.500 0 0113 0c0 2-.5 3.500-3 5.500v3h-7z"/>',
  done: '<path d="M5 3h14v18H5zM8.500 12.500l2.500 2.500 4.500-6"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11"/>',
  muted: '<path d="M4 9v6h4l5 4V5L8 9zM16 9.500l5 5M21 9.500l-5 5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  tick: '<path d="M4 13.500l5 5L20 5"/>',
  cross: '<path d="M6 5.500c3 4 8 9 12 13M18 5c-4 4-8 9-12 14"/>',
  heart: '<path d="M12 20.500S3 15 3 8.800C3 5.900 5.200 4 7.600 4c1.900 0 3.500 1 4.400 2.600C12.900 5 14.500 4 16.400 4 18.800 4 21 5.900 21 8.800c0 6.200-9 11.700-9 11.700z"/>',
};

export function icon(name: keyof typeof PATHS | string, cls = 'ico'): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = PATHS[name] ?? '';
  return s;
}
