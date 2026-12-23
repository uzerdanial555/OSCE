/** The four talking stations on the NUS sheet. */
import type { TalkStation } from '../../types';
import { amt } from './amt';
import { badl } from './badl';
import { history } from './history';
import { iadl } from './iadl';

export { FEMALE_ONLY } from './history';
export { AMT_PICTURE, AMT_WAIT } from './amt';
export const TALKS: TalkStation[] = [history, badl, iadl, amt];
