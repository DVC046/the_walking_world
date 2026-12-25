// The Resonator's state (boons/offer.ts): the bars filled, the offers made, the offer standing.
import type { OfferCard } from '@ww/shared/rules/offer';
import type { Hasher } from '../hash';

export interface ResonatorState {
  /** Bars filled this map. */
  filled: number;
  /** Offers made this map (from bars and shrines; one with nothing left to offer counts too): the `n` of `offer:<n>`. */
  made: number;
  /** The offer standing, the game paused on it; null: none. */
  offer: OfferCard[] | null;
}

export function createResonator(): ResonatorState {
  return { filled: 0, made: 0, offer: null };
}

export function hashResonator(h: Hasher, state: ResonatorState): void {
  h.int(state.filled)
    .int(state.made)
    .int(state.offer?.length ?? -1);
  for (const c of state.offer ?? []) h.str(c.boon).int(c.rank);
}
