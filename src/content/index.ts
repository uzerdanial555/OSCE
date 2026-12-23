/** Every station and every line that can be said, in the order of the ward board. */
import type { Phrase, Station } from '../types';
import { abdo } from './abdo';
import { arterial, ARTERIAL_PHRASES } from './arterial';
import { breast, BREAST_PHRASES } from './breast';
import { cranial, CRANIAL_PHRASES } from './cranial';
import { cvs } from './cvs';
import { hand, HAND_PHRASES } from './hand';
import { hernia, HERNIA_PHRASES } from './hernia';
import { llneuro, LLNEURO_PHRASES } from './llneuro';
import { lumps, LUMPS_PHRASES } from './lumps';
import { PHRASES as BASE_PHRASES } from './phrases';
import { ACT_PHRASES } from './phrases-acts';
import { posturalbp, POSTURALBP_PHRASES } from './posturalbp';
import { resp } from './resp';
import { spine, SPINE_PHRASES } from './spine';
import { thyroid, THYROID_PHRASES } from './thyroid';
import { ulneuro, ULNEURO_PHRASES } from './ulneuro';
import { venous, VENOUS_PHRASES } from './venous';

export { TALKS } from './talk';

export const STATIONS: Station[] = [
  cvs, resp, abdo, thyroid, posturalbp, // medical
  cranial, ulneuro, llneuro,            // neuro
  hand, spine,                          // joints
  breast, arterial, venous, hernia, lumps, // surgical
];

/** One list; if two files define the same id, the first wins. */
export const PHRASES: Phrase[] = [...new Map([
  BASE_PHRASES, ACT_PHRASES, THYROID_PHRASES, POSTURALBP_PHRASES, CRANIAL_PHRASES, ULNEURO_PHRASES, LLNEURO_PHRASES, HAND_PHRASES,
  SPINE_PHRASES, BREAST_PHRASES, ARTERIAL_PHRASES, VENOUS_PHRASES, HERNIA_PHRASES, LUMPS_PHRASES,
].flat().reverse().map((p) => [p.id, p])).values()].reverse();
