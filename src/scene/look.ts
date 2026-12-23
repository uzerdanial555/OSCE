/** Per-patient appearance: skin, hair, and the signs that must be visible on the model. */
import { Color } from 'three';
import type { CharacterId, PatientCase } from '../types';

export interface Look {
  skin: Color; blush: Color; lip: Color; tongue: Color; tip: Color; palm: Color; sole: Color; sclera: Color; hair: Color; iris: Color; shorts: Color;
  who: CharacterId;
  style: 'short' | 'side' | 'bald' | 'quiff' | 'crop' | 'swept' | 'waves' | 'none'; moustache: boolean; glasses: boolean;
  brow: number;   // eyebrow weight
  heft: number;   // -1 slim .. 1 heavy
  jaw: number;    // face width
  eye: number;    // eyeball size
  nose: number; chin: number;
  lips: number;   // lip fullness
  limb: number;   // extra limb radius in metres
  shoulder: number; // shoulder joint offset in metres
  muscle: number; // 0..1, chest, abs and arms
  curves: number; // 0..1, waist and hips
  top: Color | null; // full-coverage sports top, always on
  lashes: boolean; stubble: boolean; cat: boolean;
  lid: Color | null;
  ginger: Color; pink: Color;
  /** signs for the newer stations. blank: the skills-lab manikin, no face at all; trainer: which moulded surface it has. */
  goitre: number; goitreR: number; proptosis: boolean; facialR: boolean; ptosisR: boolean; tongueR: boolean; tremor: 'rest' | 'out' | null; ra: boolean; kyphosis: number; pale: [number, number]; blank: boolean; trainer: 'breast' | 'groin' | null;
  distended: number; barrel: number; clubbing: boolean; oedema: boolean; spider: boolean; flap: boolean; nicotine: boolean;
}

const SKINS = ['#EBC7AC', '#CFA07E', '#B07F5F', '#875A43', '#DFB393'];
type Persona = { skin: number | string; iris?: string; shorts?: string; who?: Partial<Look>; hair: string; style: Look['style']; moustache?: boolean; glasses?: boolean; brow?: number; heft?: number; jaw?: number };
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
/** The characters who can act any case. Original designs; adults all. */
const CAST: Record<Exclude<CharacterId, 'regular'>, Persona> = {
  vivian: { skin: '#E0B08E', hair: '#4A2A20', style: 'waves', brow: 0.8, heft: -0.35, jaw: -0.75, iris: '#4F6B3E', shorts: '#23414A',
    who: { eye: 1.18, nose: 0.72, chin: -0.5, lips: 1.75, limb: -0.006, shoulder: -0.014, curves: 1, top: new Color('#2F7F86'), lashes: true, lid: new Color('#A8685E') } },
  marcus: { skin: '#C58F69', hair: '#2A1D18', style: 'swept', brow: 1.35, heft: -0.1, jaw: 0.1, iris: '#7A5426', shorts: '#2B3140',
    who: { eye: 1.05, nose: 0.95, chin: 1.25, limb: 0.013, shoulder: 0.028, muscle: 1, stubble: true } },
  mochi: { skin: '#F0D9B8', hair: '#E59A52', style: 'none', brow: 0.7, heft: 0.9, jaw: 0, iris: '#5FA36A', shorts: '#3E6E8C',
    who: { eye: 1.3, nose: 0, chin: 0, limb: 0.004, cat: true } },
};
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

export function lookOf(c: PatientCase, who: CharacterId = 'regular', trainer: Look['trainer'] = null): Look {
  if (trainer) who = 'regular';
  const l = (c.look ?? {}) as NonNullable<PatientCase['look']> & { nicotine?: boolean };
  const h = hash(c.id + c.name);
  const age = c.age, me: Persona = who !== 'regular' ? CAST[who] : PEOPLE[c.id] ?? {
    skin: h % 5, hair: age >= 66 ? WHITE : age >= 58 ? GREY : age >= 48 ? PEPPER : BLACK, style: (['side', 'short', 'crop', age > 50 ? 'bald' : 'quiff'] as const)[(h >> 4) % 4],
    moustache: (h >> 7) % 5 === 0, glasses: (h >> 9) % 4 === 0, heft: ((h >> 11) % 9) / 6 - 0.6, jaw: ((h >> 5) % 7) / 6 - 0.4,
  };
  const skin = new Color(typeof me.skin === 'number' ? SKINS[me.skin] : me.skin);
  if (l.pallor) skin.lerp(new Color('#EFE3D3'), 0.45);
  if (l.icterus) skin.lerp(new Color('#D9B23A'), 0.3);
  if (l.cyanosis) skin.lerp(new Color('#8E93B0'), 0.16);
  const lip = who === 'vivian' ? new Color('#B23A4B') : skin.clone().lerp(new Color('#A8323C'), who === 'mochi' ? 0.7 : 0.45);
  const pink = new Color('#F09A9C');
  if (l.pallor) pink.lerp(new Color('#F3E4DC'), 0.7);
  if (l.cyanosis) pink.lerp(new Color('#6C70B0'), 0.7);
  if (l.pallor) lip.copy(skin).lerp(new Color('#D9A79C'), 0.5);
  if (l.cyanosis) lip.copy(skin).lerp(new Color('#4B4B8C'), 0.65);
  const cat = who === 'mochi';
  const palm = cat ? pink.clone() : skin.clone().lerp(new Color('#FFD2BC'), 0.35);
  const tip = cat ? pink.clone() : l.cyanosis ? skin.clone().lerp(new Color('#5A63A8'), 0.6) : palm.clone();
  const plastic = new Color('#9FB3A5'), out: Look = {
    skin, blush: skin.clone().lerp(new Color('#E2574C'), l.pallor ? 0.05 : 0.3), lip,
    tongue: new Color(l.cyanosis ? '#8272A8' : l.pallor ? '#E8B4AE' : '#E07A78'), tip, sole: palm, palm: l.palmarErythema ? palm.clone().lerp(new Color('#D8323A'), cat ? 0.8 : 0.55) : palm,
    sclera: new Color(l.icterus ? '#F2D24A' : '#FBF8F1'), hair: new Color(me.hair),
    iris: new Color(me.iris ?? ['#4A2E1D', '#3A2418', '#5B3A20'][h % 3]), shorts: new Color(me.shorts ?? ['#2C4A6B', '#3B5550', '#5A3F52', '#3C4250'][h % 4]),
    style: me.style, moustache: !!me.moustache, glasses: !!me.glasses, brow: me.brow ?? 1, heft: me.heft ?? 0, jaw: me.jaw ?? 0,
    who, eye: 1.13, nose: 1, chin: 0, lips: 1, limb: 0, shoulder: 0, muscle: 0, curves: 0, top: null, lashes: false, stubble: false, cat: false, lid: null, ginger: new Color(l.icterus ? '#DDA03A' : '#E59A52'), pink, ...me.who,
    distended: l.distended ? 1 : 0, barrel: l.barrel ? 1 : 0, clubbing: !!l.clubbing, oedema: !!l.oedema, spider: !!l.spiderNaevi, flap: !!l.flap,
    nicotine: !!l.nicotine || c.id === 'resp-copd',
    goitre: l.goitre ? 1 : 0, goitreR: /mng/.test(c.id) ? 1.3 : 1, proptosis: !!l.proptosis, facialR: !!l.facialR, ptosisR: !!l.ptosisR, tongueR: !!l.tongueR, tremor: l.tremor ? (l.goitre || l.proptosis ? 'out' : 'rest') : null, ra: !!l.raHands, kyphosis: l.kyphosis ? 1 : 0,
    pale: l.paleFoot ? (/aortoiliac/.test(c.id) ? [1, 1] : [1, 0]) : [0, 0], blank: !!trainer, trainer,
  };
  if (l.proptosis) out.eye *= 1.12;
  if (trainer) Object.assign(out, { skin: plastic, blush: plastic.clone(), lip: plastic.clone(), tip: plastic.clone(), palm: plastic.clone(), sole: plastic.clone(), hair: plastic.clone(), shorts: new Color('#3F5560'), style: 'none', moustache: false, glasses: false, heft: 0, jaw: 0, distended: 0, barrel: 0, clubbing: false, oedema: false, spider: false, flap: false, nicotine: false, curves: trainer === 'breast' ? 0.45 : 0, shoulder: trainer === 'breast' ? -0.008 : 0 } satisfies Partial<Look>);
  return out;
}
