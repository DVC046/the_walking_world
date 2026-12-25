// The Resonator and the boon offer (M4.A1): the bar, the controlled rules over 10,000 offers, the pause and the choice as
// a frame, a shrine's offer, and a log with choices replaying to the same hash.
import { Rng } from '@ww/shared';
import {
  drawOffer,
  fragmentsForBars,
  OFFER_SIZE,
  type OfferCard,
  offerCandidates,
  RARITY_WEIGHTS,
  ranksHeld,
  resonatorBar,
  SMALL_BUILD,
} from '@ww/shared/rules/offer';
import type { Boon } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { GAME_CONTENT, PLAYERS, SAMPLE_ENCOUNTER, SAMPLE_START, sampleOptions } from '../golden/sample';
import { hashWorld } from '../hash';
import { NEUTRAL_FRAME } from '../input';
import { run } from '../run';
import { playOut } from '../scripted';
import { step } from '../step';
import { createWorld, type World } from '../world';

const GAME_BOONS = Object.values(GAME_CONTENT.boons) as Boon[];

/** The game's boons and two that need a structure, so the structure rule is tested before the data has one. */
const BOONS: Boon[] = [
  ...GAME_BOONS,
  {
    ...(GAME_BOONS[0] as Boon),
    id: 'test_turret_a',
    target: 'colossus',
    tags: ['turret'],
    needsStructure: 'test_turret',
  },
  {
    ...(GAME_BOONS[0] as Boon),
    id: 'test_turret_b',
    target: 'wayfarer',
    tags: ['beam'],
    needsStructure: 'test_turret',
  },
];
const BY_ID = new Map(BOONS.map((b) => [b.id, b]));

function boon(id: string): Boon {
  const b = BY_ID.get(id);
  if (!b) throw new Error(id);
  return b;
}

/** A random build: some boons held at some rank, in a shuffled order. */
function randomHeld(rng: Rng): string[] {
  const held: string[] = [];
  const count = rng.int(0, BOONS.length);
  for (const b of rng.shuffle(BOONS).slice(0, count))
    for (let r = rng.int(1, b.ranks.length); r > 0; r--) held.push(b.id);
  return rng.shuffle(held);
}

const disjoint = (ids: readonly string[]) =>
  ids.every((a, i) => ids.slice(i + 1).every((b) => !boon(a).tags.some((t) => boon(b).tags.includes(t))));

/** Every candidate set of the largest size there is, by brute force (the rules' check, not their code). */
function bestSets(cands: readonly { boon: Boon; rank: number }[]): { boon: Boon; rank: number }[][] {
  const all: { boon: Boon; rank: number }[][] = [[]];
  for (const c of cands) {
    const n = all.length;
    for (let k = 0; k < n; k++) {
      const s = all[k] as { boon: Boon; rank: number }[];
      if (s.length < OFFER_SIZE && disjoint([...s.map((x) => x.boon.id), c.boon.id])) all.push([...s, c]);
    }
  }
  const size = Math.max(...all.map((s) => s.length));
  return all.filter((s) => s.length === size);
}

describe('the Resonator', () => {
  it('needs 10 fragments, then 6 more each time', () => {
    expect([0, 1, 2, 3, 4].map(fragmentsForBars)).toEqual([0, 10, 26, 48, 76]);
    expect(resonatorBar(0)).toEqual({ filled: 0, into: 0, size: 10 });
    expect(resonatorBar(9)).toEqual({ filled: 0, into: 9, size: 10 });
    expect(resonatorBar(10)).toEqual({ filled: 1, into: 0, size: 16 });
    expect(resonatorBar(30)).toEqual({ filled: 2, into: 4, size: 22 });
  });
});

describe('the boon offer', () => {
  it('holds every controlled rule over 10,000 offers', () => {
    const rng = new Rng('offer-property');
    const counts = new Map<string, number>();
    let ranked = 0;
    let both = 0;
    for (let n = 0; n < 10_000; n++) {
      const held = randomHeld(rng);
      const structures = new Set(rng.chance(0.5) ? ['test_turret'] : []);
      const offer = drawOffer(rng.shuffle(BOONS), held, structures, rng.fork(`offer:${n}`));
      const ids = offer.map((c) => c.boon);
      const ranks = ranksHeld(held);
      const cands = offerCandidates(BOONS, held, structures);
      const best = bestSets(cands);

      // As many cards as the tags allow, up to three; distinct, no two of one tag.
      expect(offer.length).toBe(best[0]?.length ?? 0);
      expect(new Set(ids).size).toBe(ids.length);
      expect(disjoint(ids)).toBe(true);
      for (const c of offer) {
        const b = boon(c.boon);
        // The next rank of a boon with one left; a structure boon only when the structure stands.
        expect(c.rank).toBe((ranks.get(b.id) ?? 0) + 1);
        expect(c.rank).toBeLessThanOrEqual(b.ranks.length);
        if (b.needsStructure !== undefined) expect(structures.has(b.needsStructure)).toBe(true);
        counts.set(b.id, (counts.get(b.id) ?? 0) + 1);
      }
      // One for each target when a full offer can hold both.
      const covers = (s: readonly { boon: Boon }[]) =>
        s.some((c) => c.boon.target === 'wayfarer') && s.some((c) => c.boon.target === 'colossus');
      const targetsHold = best.some(covers);
      if (targetsHold) {
        expect(covers(offer.map((c) => ({ boon: boon(c.boon) })))).toBe(true);
        both++;
      }
      // A rank of a held boon when the build is small and an offer that keeps the target rules can hold one.
      let left = best;
      for (const target of ['wayfarer', 'colossus']) {
        const kept = left.filter((s) => s.some((c) => c.boon.target === target));
        if (kept.length > 0) left = kept;
      }
      const rankFits = left.some((s) => s.some((c) => c.rank > 1));
      if (ranks.size < SMALL_BUILD && rankFits) {
        expect(offer.some((c: OfferCard) => c.rank > 1)).toBe(true);
        ranked++;
      }
    }
    // The rules were met often, not only vacuously.
    expect(both).toBeGreaterThan(5_000);
    expect(ranked).toBeGreaterThan(500);
    // Rarity weighs: the rare boon is drawn far less than a common one of its target.
    const rare = GAME_BOONS.filter((b) => b.rarity === 'rare' && b.target === 'wayfarer');
    const common = GAME_BOONS.filter((b) => b.rarity === 'common' && b.target === 'wayfarer');
    const mean = (list: Boon[]) => list.reduce((s, b) => s + (counts.get(b.id) ?? 0), 0) / list.length;
    expect(RARITY_WEIGHTS.rare).toBeLessThan(RARITY_WEIGHTS.common);
    expect(mean(rare)).toBeLessThan(mean(common) * 0.6);
  });

  it('is the same for the same stream, and empty when nothing is left', () => {
    const a = drawOffer(BOONS, [], new Set(), new Rng('x'));
    expect(drawOffer([...BOONS].reverse(), [], new Set(), new Rng('x'))).toEqual(a);
    const all = BOONS.flatMap((b) => b.ranks.map(() => b.id));
    expect(drawOffer(BOONS, all, new Set(['test_turret']), new Rng('x'))).toEqual([]);
  });
});

describe('the offer in the step', () => {
  const options = sampleOptions('offer-step', SAMPLE_START);
  const fill = (world: World, n: number) => {
    world.pickups.taken[world.pickups.fragment] = n;
  };

  it('opens when the bar fills, pauses the step until a card is chosen, and holds the boon', () => {
    const world = createWorld(options);
    fill(world, 9);
    step(world, NEUTRAL_FRAME);
    expect(world.resonator.offer).toBeNull();
    fill(world, 10);
    step(world, NEUTRAL_FRAME);
    const offer = world.resonator.offer;
    expect(offer).toHaveLength(OFFER_SIZE);
    expect(world.events.some((e) => e.type === 'resonator_full' && e.amount === 3)).toBe(true);

    // Paused: the step count, the colossus and the world stand still (only the frame held changes); no choice waits.
    const at = world.step;
    const where = world.colossus.distance;
    const paused = { ...NEUTRAL_FRAME, x: 127 };
    step(world, paused);
    const hash = hashWorld(world);
    for (let i = 0; i < 30; i++) step(world, paused);
    expect(world.step).toBe(at);
    expect(world.colossus.distance).toBe(where);
    expect(hashWorld(world)).toBe(hash);

    step(world, { ...NEUTRAL_FRAME, choose: 1 });
    expect(world.resonator.offer).toBeNull();
    expect(world.boons).toEqual([offer?.[1]?.boon]);
    expect(world.events).toContainEqual(
      expect.objectContaining({ type: 'boon_chosen', subject: 1, amount: 1, ref: offer?.[1]?.boon }),
    );
    expect(world.step).toBe(at);
    step(world, NEUTRAL_FRAME);
    expect(world.step).toBe(at + 1);
    expect(world.resonator.offer).toBeNull();
  });

  it('offers once per bar, a shrine once more, never while the map has ended', () => {
    const world = createWorld(options);
    fill(world, 26); // two bars at once: two offers, one after the other
    world.sites.boonOffers = 1; // and a shrine's
    let offers = 0;
    for (let i = 0; i < 10; i++) {
      step(world, NEUTRAL_FRAME);
      if (world.resonator.offer) {
        offers++;
        step(world, { ...NEUTRAL_FRAME, choose: 0 });
      }
    }
    expect(offers).toBe(3);
    expect(world.boons).toHaveLength(3);
    world.ended = true;
    fill(world, 48);
    step(world, NEUTRAL_FRAME);
    expect(world.resonator.offer).toBeNull();
  });

  it('replays a log with choices to the same hash', () => {
    const sample = sampleOptions('offer-replay', SAMPLE_START, SAMPLE_ENCOUNTER);
    const played = playOut(sample, PLAYERS.guardian('offer-replay'), 12_000);
    expect(played.world.boons.length).toBeGreaterThan(0);
    const replayed = run({ ...sample, log: played.log });
    expect(replayed.world.boons).toEqual(played.world.boons);
    expect(replayed.hash).toBe(hashWorld(played.world));
  });
});
