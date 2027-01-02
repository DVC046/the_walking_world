// Maps by seed (M2.A6; the module set is M2.B3's): every map whose roles all have modules assembles from 100 seeds
// with no problem and at the first try (the modules join whatever the choice, so a retry means a module is wrong), the
// same seed gives the same map whatever order the modules come in, and three seeds print as in the snapshot. A
// thousand seeds of each map: `seeds.slow.test.ts`.
import { COLOSSI, MAPS, MODULES, WAYFARERS } from '@ww/game-data';
import type { MapDef, MapModule } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { assembleMap, MAP_TRIES, printMap } from './index';

const bodies = {
  wayfarer: WAYFARERS[0] as (typeof WAYFARERS)[number],
  colossus: COLOSSI[0] as (typeof COLOSSI)[number],
};
const SEEDS = 100;
const END_ROLES: readonly MapModule['role'][] = ['pocket', 'clearing'];

const ofRole = (map: MapDef, roles: readonly MapModule['role'][]) =>
  MODULES.filter((m) => m.region === map.region && roles.includes(m.role));
const missing = (map: MapDef) =>
  [...new Set([...map.slots, 'canyon' as const, ...END_ROLES])].filter((r) => !ofRole(map, [r]).length);
const complete = MAPS.filter((m) => missing(m).length === 0);

describe('maps by seed', () => {
  it('every available map has all its roles', () => {
    for (const map of MAPS.filter((m) => m.available)) expect(missing(map), map.id).toEqual([]);
    expect(complete.length).toBeGreaterThanOrEqual(2);
  });

  for (const map of complete) {
    it(`${map.id}: every role it uses has two modules or more`, () => {
      for (const role of new Set([...map.slots, 'canyon' as const, ...END_ROLES]))
        expect(ofRole(map, [role]).length, role).toBeGreaterThanOrEqual(2);
    });

    it(`${map.id}: ${SEEDS} seeds assemble with no problem and no retry`, () => {
      const failed: string[] = [];
      for (let seed = 0; seed < SEEDS; seed++) {
        const built = assembleMap({ map, modules: MODULES, seed, ...bodies });
        if (!built.map || built.problems.length || built.tries !== 1)
          failed.push(`seed ${seed}: ${[...built.retried, ...built.problems].join('; ')}`);
        else expect(built.map.sites).toHaveLength(map.sites.length);
      }
      expect(failed).toEqual([]);
    });
  }

  const causeway = complete.find((m) => m.id === 'broken_causeway') ?? (complete[0] as MapDef);

  it('gives the same map for the same seed, whatever order the modules come in', () => {
    const a = assembleMap({ map: causeway, modules: MODULES, seed: 'same', ...bodies });
    const b = assembleMap({ map: causeway, modules: [...MODULES].reverse(), seed: 'same', ...bodies });
    expect(a.map && printMap(a.map)).toBe(b.map && printMap(b.map));
    expect(b.map?.modules).toEqual(a.map?.modules);
    expect(b.map?.route).toEqual(a.map?.route);
    expect(b.map?.id).toBe(causeway.id);
  });

  it('varies with the seed: modules, mirroring and the sides of the sites', () => {
    const maps = Array.from({ length: 20 }, (_, seed) =>
      assembleMap({ map: causeway, modules: MODULES, seed, ...bodies }),
    );
    const prints = new Set(maps.map((m) => m.map && printMap(m.map)));
    expect(prints.size).toBeGreaterThan(10);
    const placed = maps.flatMap((m) => m.map?.modules ?? []);
    expect(new Set(placed.map((p) => p.mirrored)).size).toBe(2);
    expect(new Set(maps.flatMap((m) => m.map?.sites.map((s) => s.side) ?? [])).size).toBe(2);
  });

  it('repeats no module before every other of its role has come, but where a site needs a door', () => {
    for (const map of complete)
      for (let seed = 0; seed < 20; seed++) {
        const { map: built } = assembleMap({ map, modules: MODULES, seed, ...bodies });
        const beside = new Set(map.sites.map((s) => s.slot));
        for (const role of new Set(map.slots)) {
          const all = ofRole(map, [role]).length;
          const own = built?.slots.flatMap((s, i) =>
            s.role === role && !beside.has(i) ? [built.modules[s.module]?.id] : [],
          );
          const most = Math.ceil(map.slots.filter((r) => r === role).length / all);
          for (const id of new Set(own))
            expect(own?.filter((x) => x === id).length, `${map.id} ${seed}: ${id}`).toBeLessThanOrEqual(most);
        }
      }
  });

  it('prints three seeds the same', () => {
    for (const seed of ['one', 'two', 'three']) {
      const { map } = assembleMap({ map: causeway, modules: MODULES, seed, ...bodies });
      if (!map) throw new Error(`no map for seed ${seed}`);
      expect(`\n${printMap(map)}\n`).toMatchSnapshot(seed);
    }
  });

  it('retries a failing seed with the next fork, then falls back to the fixed layout, and reports it', () => {
    // Every arena is walled off here, so no try can pass; the fixed layout is built and its problems kept.
    const walled = MODULES.map((m) =>
      m.role === 'arena' ? { ...m, cells: m.cells.map((r, i) => (i === 12 ? '#'.repeat(r.length) : r)) } : m,
    );
    const built = assembleMap({ map: causeway, modules: walled, seed: 1, ...bodies });
    expect(built.tries).toBe(MAP_TRIES);
    expect(built.fixed).toBe(true);
    expect(built.retried).toHaveLength(MAP_TRIES);
    expect(built.retried[0]).toMatch(/^try 0: /);
    expect(built.problems.length).toBeGreaterThan(0);
  });

  it('builds the fixed layout without a seed', () => {
    const built = assembleMap({ map: causeway, modules: MODULES, ...bodies });
    expect(built.tries).toBe(0);
    expect(built.fixed).toBe(true);
    expect(built.problems).toEqual([]);
    expect(built.map?.modules.filter((m) => m.kind === 'route').every((m) => !m.mirrored)).toBe(true);
  });
});
