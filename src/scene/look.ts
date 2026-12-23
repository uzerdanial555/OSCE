/** Per-patient appearance: skin, hair, and the signs that must be visible on the model. */
import { Color } from 'three';
import type { PatientCase } from '../types';

export interface Look {
  skin: Color; blush: Color; lip: Color; tongue: Color; tip: Color; palm: Color; sole: Color; sclera: Color; hair: Color; iris: Color; shorts: Color;
  style: 'short' | 'side' | 'bald' | 'quiff' | 'crop'; moustache: boolean; glasses: boolean;
  brow: number;   // eyebrow weight
  heft: number;   // -1 slim .. 1 heavy
  jaw: number;    // face width
  distended: number; barrel: number; clubbing: boolean; oedema: boolean; spider: boolean; flap: boolean; nicotine: boolean;
}

const SKINS = ['#EBC7AC', '#CFA07E', '#B07F5F', '#875A43', '#DFB393'];
type Persona = { skin: number; hair: string; style: Look['style']; moustache?: boolean; glasses?: boolean; brow?: number; heft?: number; jaw?: number };
const BLACK = '#211D1F', BROWN = '#3A2A22', PEPPER = '#6E6A69', GREY = '#A9ACAB', WHITE = '#E4E5E0';
/** Drawn independently of their names; unknown ids fall back to a hash. */
const PEOPLE: Record<string, Persona> = {
  'cvs-as': { skin: 0, hair: WHITE, style: 'bald', glasses: true, brow: 1.1, heft: -0.2 },
  'cvs-ar': { skin: 2, hair: PEPPER, style: 'side', moustache: true, brow: 1.2, heft: 0.3, jaw: 0.4 },
  'cvs-ms': { skin: 1, hair: GREY, style: 'short', brow: 1, heft: -0.3 },
  'cvs-normal': { skin: 4, hair: BLACK, style: 'side', heft: 0.4, jaw: 0.6 },
  'resp-eff': { skin: 1, hair: GREY, style: 'side', glasses: true, heft: -0.5, jaw: -0.4 },
  'resp-cons': { skin: 3, hair: BLACK, style: 'crop', brow: 1.25, heft: 0 },
  'resp-copd': { skin: 4, hair: WHITE, style: 'short', moustache: true, brow: 1.3, heft: -0.4, jaw: -0.2 },
  'resp-normal': { skin: 0, hair: BLACK, style: 'quiff', heft: -0.5, jaw: -0.3 },
  'abdo-cld': { skin: 2, hair: PEPPER, style: 'bald', brow: 1.1, heft: -0.3 },
  'abdo-pkd': { skin: 0, hair: PEPPER, style: 'crop', brow: 0.9, heft: 0.2, jaw: 0.3 },
  'abdo-gb': { skin: 4, hair: BROWN, style: 'side', glasses: true, heft: 1, jaw: 0.9 },
  'abdo-normal': { skin: 3, hair: BLACK, style: 'quiff', brow: 1.1, heft: 0.1 },
};
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

export function lookOf(c: PatientCase): Look {
  const l = (c.look ?? {}) as NonNullable<PatientCase['look']> & { nicotine?: boolean };
  const h = hash(c.id + c.name);
  const age = c.age, me: Persona = PEOPLE[c.id] ?? {
    skin: h % 5, hair: age >= 66 ? WHITE : age >= 58 ? GREY : age >= 48 ? PEPPER : BLACK, style: (['side', 'short', 'crop', age > 50 ? 'bald' : 'quiff'] as const)[(h >> 4) % 4],
    moustache: (h >> 7) % 5 === 0, glasses: (h >> 9) % 4 === 0, heft: ((h >> 11) % 9) / 6 - 0.6, jaw: ((h >> 5) % 7) / 6 - 0.4,
  };
  const skin = new Color(SKINS[me.skin]);
  if (l.pallor) skin.lerp(new Color('#EFE3D3'), 0.45);
  if (l.icterus) skin.lerp(new Color('#D9B23A'), 0.3);
  if (l.cyanosis) skin.lerp(new Color('#8E93B0'), 0.16);
  const lip = skin.clone().lerp(new Color('#A8323C'), 0.45);
  if (l.pallor) lip.copy(skin).lerp(new Color('#D9A79C'), 0.5);
  if (l.cyanosis) lip.copy(skin).lerp(new Color('#4B4B8C'), 0.65);
  const palm = skin.clone().lerp(new Color('#FFD2BC'), 0.35);
  const tip = l.cyanosis ? skin.clone().lerp(new Color('#5A63A8'), 0.6) : palm.clone();
  return {
    skin, blush: skin.clone().lerp(new Color('#E2574C'), l.pallor ? 0.05 : 0.3), lip,
    tongue: new Color(l.cyanosis ? '#8272A8' : l.pallor ? '#E8B4AE' : '#E07A78'), tip, sole: palm, palm: l.palmarErythema ? palm.clone().lerp(new Color('#D8323A'), 0.55) : palm,
    sclera: new Color(l.icterus ? '#F2D24A' : '#FBF8F1'), hair: new Color(me.hair),
    iris: new Color(['#4A2E1D', '#3A2418', '#5B3A20'][h % 3]), shorts: new Color(['#2C4A6B', '#3B5550', '#5A3F52', '#3C4250'][h % 4]),
    style: me.style, moustache: !!me.moustache, glasses: !!me.glasses, brow: me.brow ?? 1, heft: me.heft ?? 0, jaw: me.jaw ?? 0,
    distended: l.distended ? 1 : 0, barrel: l.barrel ? 1 : 0, clubbing: !!l.clubbing, oedema: !!l.oedema, spider: !!l.spiderNaevi, flap: !!l.flap,
    nicotine: !!l.nicotine || c.id === 'resp-copd',
  };
}
