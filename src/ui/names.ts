/** Plain body-part names for the tag above the finger. Deliberately vague: landmarks are never named. */
import type { Target, View } from '../types';

export function partName(t: Target): string {
  if (/^(aortic|pulmonary|tricuspid|mitral|parasternal|ant|chest)/.test(t)) return 'Chest';
  if (t.startsWith('axilla')) return 'Side of chest';
  if (/^(post|back)/.test(t)) return 'Back';
  if (/^(rhc|epigastric|lhc|lumbar|umbilical|rif|suprapubic|lif|abdomen)/.test(t)) return 'Abdomen';
  if (/^(carotid|neck|trachea)/.test(t)) return 'Neck';
  if (/^renal/.test(t)) return 'Abdomen';
  if (t.startsWith('flank')) return 'Side';
  const named: Partial<Record<Target, string>> = {
    handrub: 'Hand rub', gown: 'Gown', face: 'Face', eyes: 'Eyes', mouth: 'Mouth', hands: 'Hands',
    parotidR: 'Cheek', parotidL: 'Cheek', wristR: 'Right wrist', wristL: 'Left wrist', sacrum: 'Lower back',
  };
  const other = String(t);
  if (named[t]) return named[t]!;
  if (other.startsWith('shin')) return 'Shin';
  const words = other.replace(/[RL]$/, '').replace(/([A-Z])/g, ' $1').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const VIEWS: [View, string][] = [
  ['side', 'Bedside'], ['foot', 'Foot, standing'], ['footLow', 'Foot, squatting'], ['kneel', 'Kneeling'],
  ['head', 'Face and neck'], ['hands', 'Hands'], ['chest', 'Chest'], ['abdomen', 'Abdomen'], ['back', 'Back'], ['legs', 'Legs'],
];
