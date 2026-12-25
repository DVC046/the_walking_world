// The Resonator and the boon offer (docs/game/09-progression.md#boons, ADR 0022). Pure rules, headless: the
// simulation draws an offer from its stream `offer:<n>` (game-core boons/offer.ts) and the client reads the bar. The
// controlled rules live here in one place: rarity weights, never two of one tag, one card for each target when both
// have any left, a rank of a held boon when the build is small, structure boons only when the structure stands.
import type { Rng } from '../rng';
import type { Boon, Rarity } from '../schemas/content';

/** Fragments the first bar needs; each later bar needs `RESONATOR_GROWTH` more than the one before (10, 16, 22, …). */
export const RESONATOR_FIRST = 10;
export const RESONATOR_GROWTH = 6;
/** Cards in a full offer. */
export const OFFER_SIZE = 3;
/** A build of fewer distinct boons than this is small: its offer holds a rank of one of them when it can. */
export const SMALL_BUILD = 4;
/** How likely a boon is drawn, by rarity (they need not sum to anything). */
export const RARITY_WEIGHTS: Readonly<Record<Rarity, number>> = { common: 6, uncommon: 3, rare: 1 };

/** The fragments the bar numbered `bar` (0 the first) needs. */
export function barSize(bar: number): number {
  return RESONATOR_FIRST + RESONATOR_GROWTH * bar;
}

/** Fragments taken in all before `bars` bars are full: 0, 10, 26, 48, … */
export function fragmentsForBars(bars: number): number {
  return RESONATOR_FIRST * bars + (RESONATOR_GROWTH * bars * (bars - 1)) / 2;
}

/** The Resonator for this many fragments taken: the bars filled, and the one filling (its fragments so far, its size). */
export function resonatorBar(fragments: number): { filled: number; into: number; size: number } {
  let filled = 0;
  while (fragmentsForBars(filled + 1) <= fragments) filled++;
  return { filled, into: fragments - fragmentsForBars(filled), size: barSize(filled) };
}

/** One card of an offer: a boon and the rank taking it gives (1 new, 2 or 3 a rank of one held). */
export interface OfferCard {
  readonly boon: string;
  readonly rank: number;
}

/** The rank held of each boon: a boon's id appears in the held list once per rank taken. */
export function ranksHeld(held: readonly string[]): Map<string, number> {
  const ranks = new Map<string, number>();
  for (const id of held) ranks.set(id, (ranks.get(id) ?? 0) + 1);
  return ranks;
}

interface Candidate {
  readonly boon: Boon;
  readonly rank: number;
}

/** What may be offered: every boon with a rank left whose structure stands (or that needs none), in id order. */
export function offerCandidates(
  boons: readonly Boon[],
  held: readonly string[],
  structures: ReadonlySet<string>,
): Candidate[] {
  const ranks = ranksHeld(held);
  return boons
    .filter((b) => (ranks.get(b.id) ?? 0) < b.ranks.length)
    .filter((b) => b.needsStructure === undefined || structures.has(b.needsStructure))
    .map((b) => ({ boon: b, rank: (ranks.get(b.id) ?? 0) + 1 }))
    .sort((a, b) => (a.boon.id < b.boon.id ? -1 : a.boon.id > b.boon.id ? 1 : 0));
}

function shareTag(a: Boon, b: Boon): boolean {
  return a.tags.some((t) => b.tags.includes(t));
}

/** Every set of `size` candidates (as indices, ascending) no two of which share a tag. */
function disjointSets(list: readonly Candidate[], size: number): number[][] {
  const out: number[][] = [];
  const pick: number[] = [];
  const walk = (from: number) => {
    if (pick.length === size) {
      out.push(pick.slice());
      return;
    }
    for (let i = from; i < list.length; i++) {
      const c = list[i] as Candidate;
      if (pick.some((j) => shareTag((list[j] as Candidate).boon, c.boon))) continue;
      pick.push(i);
      walk(i + 1);
      pick.pop();
    }
  };
  walk(0);
  return out;
}

/**
 * Draws an offer: as many cards as can be (up to `OFFER_SIZE`) with no two sharing a tag; among those sets, the ones
 * with a card for the Wayfarer, then one for the colossus, then a rank of a held boon when the build is small
 * (each rule gives way when no set left can hold it). The cards are drawn one by one by rarity weight from those that still
 * complete such a set. `boons` in any order; `held` the boon ids held, once per rank; empty when nothing is left.
 */
export function drawOffer(
  boons: readonly Boon[],
  held: readonly string[],
  structures: ReadonlySet<string>,
  rng: Rng,
): OfferCard[] {
  const list = offerCandidates(boons, held, structures);
  let sets: number[][] = [];
  for (let size = Math.min(OFFER_SIZE, list.length); size > 0 && sets.length === 0; size--)
    sets = disjointSets(list, size);
  if (sets.length === 0) return [];

  // Each rule, in this order, keeps the sets that hold it, unless none would: then it gives way.
  const keep = (test: (c: Candidate) => boolean) => {
    const kept = sets.filter((s) => s.some((i) => test(list[i] as Candidate)));
    if (kept.length > 0) sets = kept;
  };
  keep((c) => c.boon.target === 'wayfarer');
  keep((c) => c.boon.target === 'colossus');
  if (ranksHeld(held).size < SMALL_BUILD) keep((c) => c.rank > 1);

  const cards: OfferCard[] = [];
  const size = (sets[0] as number[]).length;
  while (cards.length < size) {
    const pool = [...new Set(sets.flat())]
      .filter((i) => !cards.some((c) => c.boon === (list[i] as Candidate).boon.id))
      .sort((a, b) => a - b);
    const i = rng.weighted(
      pool,
      pool.map((k) => RARITY_WEIGHTS[(list[k] as Candidate).boon.rarity]),
    );
    const c = list[i] as Candidate;
    cards.push({ boon: c.boon.id, rank: c.rank });
    sets = sets.filter((s) => s.includes(i));
  }
  return cards;
}
