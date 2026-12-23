/** The swipe round: which steps are offers, and which cards to deal. */
import type { Phrase, Station, Step } from '../types';

export const isOffer = (s: Step): boolean => s.need.length === 1 && !!s.need[0].phrase?.startsWith('offer');

/** Not on the sheet, but sensible enough that calling them wrong would be unfair. */
export const NOT_DECOY: Record<string, string[]> = {
  cvs: ['offerABPI', 'offerBruits'],
  resp: ['offerHepatomegaly', 'offerPleural', 'offerChestExpansion'],
  abdo: ['offerHepatomegaly', 'offerAbdoMass', 'offerBruits'],
  cranial: ['offerVitals'],
  ulneuro: ['offerNeurovascular', 'offerFundoscopy'],
  llneuro: ['offerFundoscopy', 'offerPR', 'offerSpinePercussion'],
  hand: ['offerPsoriasis', 'offerEntheses', 'offerNeuro'],
  spine: ['offerOtherJoints', 'offerSpinePercussion'],
};

/** Every offer this station wants plus decoys it does not, 10 to 12 cards, shuffled. Empty if it wants none. */
export function buildOfferDeck(station: Station, phrases: Phrase[], rng: () => number = Math.random): Phrase[] {
  const shuffle = <T>(xs: T[]): T[] => {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const wanted = new Set(station.steps.filter(isOffer).map((s) => s.need[0].phrase));
  const offers = phrases.filter((p) => p.id.startsWith('offer'));
  const real = offers.filter((p) => wanted.has(p.id));
  if (!real.length) return [];
  const fair = [...(NOT_DECOY[station.id] ?? []), ...((station as { fairOffers?: string[] }).fairOffers ?? [])];
  const size = 10 + Math.floor(rng() * 3);
  const decoys = shuffle(offers.filter((p) => !wanted.has(p.id) && !fair.includes(p.id))).slice(0, Math.max(2, size - real.length));
  return shuffle([...real, ...decoys]);
}
