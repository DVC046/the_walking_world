// Every map whose roles all have modules, assembled from 100 seeded choices of its modules (card M2.B3): any module of
// a role in any slot, mirrored by a coin, sites on either side with any chain of canyons and any pocket or clearing,
// must join with no problem, so the seeded assembly (M2.A6) never needs a retry for the modules themselves. The choice
// here stands in for M2.A6's: when `assembleMap` takes a seed, this test calls it and expects no retry.
import { COLOSSI, MAPS, MODULES, WAYFARERS } from '@ww/game-data';
import { Rng } from '@ww/shared';
import type { MapDef, MapModule } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { assembleLayout, doorsOf, type Layout, type Placement, type Side, type SideChain } from './index';

const bodies = {
  wayfarer: WAYFARERS[0] as (typeof WAYFARERS)[number],
  colossus: COLOSSI[0] as (typeof COLOSSI)[number],
};
const SEEDS = 100;
const END_ROLES: readonly MapModule['role'][] = ['pocket', 'clearing'];

const inRegion = (map: MapDef) => MODULES.filter((m) => m.region === map.region);
const ofRole = (map: MapDef, roles: readonly MapModule['role'][]) =>
  inRegion(map).filter((m) => roles.includes(m.role));
const pick = (rng: Rng, from: readonly MapModule[]): MapModule =>
  rng.weighted(
    from,
    from.map((m) => m.weight),
  );

/** One seeded choice of a map's modules, or why there is none. */
function choose(map: MapDef, seed: number): Layout | string {
  const rng = new Rng(`seeds/${map.id}/${seed}`);
  const slots: Placement[] = map.slots.map((role, i) => {
    const r = rng.fork(`slot:${i}`);
    return { module: pick(r, ofRole(map, [role])), mirrored: r.chance(0.5) };
  });
  const sides: SideChain[] = [];
  for (const [index, site] of map.sites.entries()) {
    const r = rng.fork(`site:${index}`);
    const doors = doorsOf(slots[site.slot] as Placement);
    const wanted: Side = site.side === 'either' ? (r.chance(0.5) ? 'e' : 'w') : site.side;
    const side: Side | undefined = [wanted, wanted === 'e' ? 'w' : 'e'].find(
      (d): d is Side => doors.includes(d as Side) && (site.side === 'either' || d === site.side),
    );
    if (!side) return `site ${index}: slot ${site.slot}'s module opens no door to the ${site.side}`;
    // Each side module faces the route: its door towards the route is the one opposite the side.
    const facing = side === 'e' ? 'w' : 'e';
    const face = (module: MapModule): Placement => {
      const plain = { module, mirrored: false };
      return doorsOf(plain).includes(facing) ? plain : { module, mirrored: true };
    };
    const chain = [
      ...Array.from({ length: site.depth - 1 }, () => face(pick(r, ofRole(map, ['canyon'])))),
      face(pick(r, ofRole(map, END_ROLES))),
    ];
    sides.push({ slot: site.slot, side, modules: chain, site: { index, discovery: site.discovery } });
  }
  return { id: `${map.id}/${seed}`, slots, sides };
}

const missing = (map: MapDef) =>
  [...new Set([...map.slots, 'canyon' as const, ...END_ROLES])].filter((r) => !ofRole(map, [r]).length);
const complete = MAPS.filter((m) => missing(m).length === 0);

describe('maps from seeded choices of their modules', () => {
  it('every available map has all its roles', () => {
    for (const map of MAPS.filter((m) => m.available)) expect(missing(map), map.id).toEqual([]);
    expect(complete.length).toBeGreaterThanOrEqual(2);
  });

  for (const map of complete) {
    it(`${map.id}: every role it uses has two modules or more`, () => {
      for (const role of new Set([...map.slots, 'canyon' as const, ...END_ROLES]))
        expect(ofRole(map, [role]).length, role).toBeGreaterThanOrEqual(2);
    });

    it(`${map.id}: ${SEEDS} seeds assemble with no problem`, () => {
      const failed: string[] = [];
      for (let seed = 0; seed < SEEDS; seed++) {
        const layout = choose(map, seed);
        if (typeof layout === 'string') {
          failed.push(`seed ${seed}: ${layout}`);
          continue;
        }
        const { map: built, problems } = assembleLayout(layout, bodies);
        if (!built || problems.length) failed.push(`seed ${seed}: ${problems.join('; ')}`);
        else expect(built.sites).toHaveLength(map.sites.length);
      }
      expect(failed).toEqual([]);
    });
  }
});
