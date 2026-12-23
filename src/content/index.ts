import type { Station } from '../types';
import { abdo } from './abdo';
import { cvs } from './cvs';
import { resp } from './resp';
export { PHRASES } from './phrases';
export const STATIONS: Station[] = [cvs, resp, abdo];
