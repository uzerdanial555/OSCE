/** Plain body-part names for the tag above the finger. Deliberately vague: landmarks are never named. */
import type { Target, View } from '../types';

const REGIONS: [RegExp, string][] = [
  [/^(aortic|pulmonary|tricuspid|mitral|parasternal|ant[UL]|chest|sternum)/, 'Chest'],
  [/^axilla/, 'Side of chest'],
  [/^(post[UMB]|back$|spineT|para[RL]|scapula)/, 'Back'],
  [/^(sacrum|si[RL]|spineL|dimples|tenAbove)/, 'Lower back'],
  [/^(rhc|epigastric|lhc|lumbar|umbilical|rif|suprapubic|lif|abdomen|renal)/, 'Abdomen'],
  [/^(carotid|neck|trachea|thyroid|nodes|spineC)/, 'Neck'],
  [/^flank/, 'Side'],
  [/^field/, 'In front of the face'],
  [/^breast/, 'Breast'],
  [/^ax(Ant|Post|Med|Lat|Apex)/, 'Armpit'],
  [/^(groin|deepRing|pubicTubercle|femoral|sfj)/, 'Groin'],
  [/^asis/, 'Hip'],
  [/^lump/, 'Lump'],
];
/** These come in pairs: the tag says which side of him it is. */
const SIDED: [RegExp, string][] = [
  [/^eye/, 'eye'], [/^forehead/, 'forehead'], [/^(cheek|parotid)/, 'cheek'], [/^jaw/, 'jaw'], [/^ear/, 'ear'],
  [/^wrist/, 'wrist'], [/^shoulder/, 'shoulder'], [/^(biceps|triceps|upperArm|c5)/, 'upper arm'], [/^elbow/, 'elbow'],
  [/^(supinator|foreArm|t1)/, 'forearm'], [/^(palm|c[678]|mcp)/, 'hand'], [/^(fingers|pip|dip)/, 'fingers'], [/^thumb/, 'thumb'],
  [/^hip/, 'hip'], [/^(knee|patella)/, 'knee'], [/^popliteal/, 'back of knee'], [/^(l2|l3|gsv)/, 'leg'], [/^(shin|l4)/, 'shin'], [/^(ssv|achilles)/, 'calf'],
  [/^(l5|s1|dorsalis)/, 'foot'], [/^(ankle|postTibial)/, 'ankle'], [/^sole/, 'sole'], [/^bigToe/, 'big toe'], [/^toes/, 'toes'], [/^heel/, 'heel'],
];
const NAMED: Partial<Record<Target, string>> = {
  handrub: 'Hand rub', gown: 'Gown', face: 'Face', eyes: 'Eyes', mouth: 'Mouth', hands: 'Hands', clock: 'Wall clock', pillowHands: 'Pillow',
  legs: 'Legs', feet: 'Feet', occiput: 'Head', scrotum: 'Scrotum',
};

export function partName(t: Target): string {
  if (NAMED[t]) return NAMED[t]!;
  for (const [re, name] of REGIONS) if (re.test(t)) return name;
  const side = /[RL]$/.exec(t)?.[0] === 'L' ? 'Left' : 'Right';
  for (const [re, name] of SIDED) if (re.test(t)) return `${side} ${name}`;
  return t;
}

export const VIEWS: [View, string][] = [
  ['side', 'Bedside'], ['foot', 'Foot, standing'], ['footLow', 'Foot, squatting'], ['kneel', 'Kneeling'],
  ['front', 'Face to face'], ['behind', 'From behind'],
  ['head', 'Face and neck'], ['arms', 'Arms'], ['hands', 'Hands'], ['chest', 'Chest'], ['abdomen', 'Abdomen'], ['back', 'Back'], ['legs', 'Legs'], ['feet', 'Feet'],
];
