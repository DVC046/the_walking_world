import { COLOSSI, MAPS, MODULES, REGIONS, WAYFARERS } from '@ww/game-data';
import { MapModule, MODULE_SIZE } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import {
  assembleLayout,
  assembleMap,
  blockedAt,
  causeway,
  type Layout,
  lengthsOf,
  type Placement,
  printMap,
  routeAt,
  routeXAt,
  type SideChain,
  startProblems,
} from './index';

const bodies = {
  wayfarer: WAYFARERS[0] as (typeof WAYFARERS)[number],
  colossus: COLOSSI[0] as (typeof COLOSSI)[number],
};
const region = (REGIONS[0] as (typeof REGIONS)[number]).id;
const N = MODULE_SIZE;
const route = MODULES.filter((m) => m.kind === 'route');
const ends = MODULES.filter((m) => m.role === 'pocket' || m.role === 'clearing');
const canyons = MODULES.filter((m) => m.role === 'canyon');
const flat = (module: MapModule, mirrored = false): Placement => ({ module, mirrored });
const chain = (slot: number, side: 'e' | 'w', modules: MapModule[]): SideChain => ({
  slot,
  side,
  modules: modules.map((m) => flat(m, side === 'w')),
  site: { index: 0, discovery: 'test_site' },
});
/** A copy of a module with some rows replaced (row index → the new row). */
const edited = (m: MapModule, rows: Record<number, string>, extra: Partial<MapModule> = {}): MapModule =>
  MapModule.parse({ ...m, ...extra, id: `${m.id}_edited`, cells: m.cells.map((r, y) => rows[y] ?? r) });

describe('every module', () => {
  it('the data has every kind the tests below need', () => {
    expect(route.length).toBeGreaterThan(0);
    expect(ends.length).toBeGreaterThan(0);
    expect(canyons.length).toBeGreaterThan(0);
  });

  for (const m of route)
    for (const mirrored of [false, true])
      it(`${m.id}${mirrored ? ' (mirrored)' : ''}: its route joins itself and its doors meet a second copy`, () => {
        const layout: Layout = { id: 'stack', slots: [flat(m, mirrored), flat(m, mirrored)], sides: [] };
        const { map, problems } = assembleLayout(layout, bodies);
        expect(problems).toEqual([]);
        expect(map?.route[0]?.z).toBe(0);
        expect(map?.route.at(-1)?.z).toBe(2 * N);
        // Its side doors meet nothing here: each is sealed, and nothing else is.
        const sides = m.doors.filter((d) => d === 'e' || d === 'w').length;
        expect(map?.sealed.length).toBe(2 * sides);
      });

  for (const m of route)
    for (const door of m.doors.filter((d): d is 'e' | 'w' => d === 'e' || d === 'w'))
      for (const end of ends)
        for (const depth of [1, 2])
          it(`${m.id}'s ${door} door joins ${depth === 2 ? `${canyons[0]?.id} and ` : ''}${end.id}`, () => {
            const side = [...(depth === 2 ? [canyons[0] as MapModule] : []), end];
            const layout: Layout = { id: 'side', slots: [flat(m)], sides: [chain(0, door, side)] };
            const { map, problems } = assembleLayout(layout, bodies);
            expect(problems).toEqual([]);
            expect(map?.sites).toHaveLength(1);
            expect(map?.sites[0]?.depth).toBe(depth);
            expect(map?.sites[0]?.side).toBe(door);
            expect(map?.sealed.filter((s) => s.module === 0 && s.door === door)).toEqual([]);
          });
});

describe('the sample causeway', () => {
  const { map, problems } = causeway(region, MODULES, bodies);

  it('joins its modules with no problem', () => {
    expect(problems).toEqual([]);
    expect(map?.slots.map((s) => s.role)).toEqual([
      'start',
      'road',
      'road',
      'narrows',
      'road',
      'bend',
      'arena',
      'road',
    ]);
    expect(map?.height).toBe(8 * N);
  });

  it('runs one route from the south edge to the north edge, on open ground', () => {
    if (!map) throw new Error('no map');
    expect(map.route[0]?.z).toBe(0);
    expect(map.end.z).toBe(map.height);
    expect(map.routeLengths).toEqual(lengthsOf(map.route));
    expect(map.length).toBeGreaterThan(map.height);
    for (let d = 0; d < map.length; d += 0.5) {
      const p = routeAt(map, d);
      expect(blockedAt(map, p.x, Math.min(p.z, map.height - 0.5))).toBe(false);
    }
    expect(blockedAt(map, map.start.x, map.start.z)).toBe(false);
  });

  it('puts its sites at their depth, and every spot on open ground', () => {
    if (!map) throw new Error('no map');
    expect(map.sites.map((s) => [s.slot, s.depth])).toEqual([
      [2, 1],
      [5, 2],
    ]);
    for (const s of map.sites) expect(s.at.x > map.start.x === (s.side === 'e')).toBe(true);
    const spots = [...map.spawns.map((s) => s.at), ...map.sites.map((s) => s.at), ...map.landmarks];
    for (const p of spots) expect(blockedAt(map, p.x, p.z)).toBe(false);
    for (const s of map.spawns) expect(s.side === 'e').toBe(s.at.x > routeXAt(map.route, s.at.z));
  });

  it('starts safe, and names a guard or the boss within 14 m of the start', () => {
    if (!map) throw new Error('no map');
    expect(startProblems(map)).toEqual([]);
    const near = { x: map.start.x + 3, z: map.start.z };
    const site = map.sites[0] as (typeof map.sites)[number];
    const unsafe = { ...map, boss: near, sites: [{ ...site, post: near }] };
    expect(startProblems(unsafe).map((p) => p.split(' at ')[0])).toEqual(["site 0's guard", 'the boss']);
  });

  it('prints the same map', () => {
    if (!map) throw new Error('no map');
    expect(`\n${printMap(map)}\n`).toMatchSnapshot();
  });

  it('is the same whatever order the modules come in', () => {
    const again = causeway(region, [...MODULES].reverse(), bodies);
    expect(again.map && printMap(again.map)).toBe(map && printMap(map));
    expect(again.map?.route).toEqual(map?.route);
  });
});

describe('the map data', () => {
  for (const def of MAPS)
    it(`${def.id} ${def.available ? 'assembles with no problem' : 'reports what it lacks without throwing'}`, () => {
      const { map, problems } = assembleMap({ map: def, modules: MODULES, ...bodies });
      if (def.available) {
        expect(problems).toEqual([]);
        expect(map?.sites).toHaveLength(def.sites.length);
      } else expect(problems.length).toBeGreaterThan(0);
    });
});

describe('problems, not throws', () => {
  const start = route.find((m) => m.role === 'start') as MapModule;
  const pocket = MODULES.find((m) => m.role === 'pocket') as MapModule;
  const withEast = route.find((m) => m.doors.includes('e')) as MapModule;

  it('reports a side door that does not meet its neighbour', () => {
    // The pocket's west door moved two cells north: rows 8–11 instead of 10–13.
    const shifted = edited(pocket, {
      8: `.${pocket.cells[8]?.slice(1)}`,
      9: `.${pocket.cells[9]?.slice(1)}`,
      12: `#${pocket.cells[12]?.slice(1)}`,
      13: `#${pocket.cells[13]?.slice(1)}`,
    });
    const layout: Layout = { id: 'bad', slots: [flat(withEast)], sides: [chain(0, 'e', [shifted])] };
    const { map, problems } = assembleLayout(layout, bodies);
    expect(problems.some((p) => /e door of .* does not meet .*_edited .* at rows 8, 9, 12, 13/.test(p))).toBe(
      true,
    );
    // The unmatched cells are sealed, so the map stays closed.
    const x = N - 1;
    for (const y of [8, 9, 12, 13])
      expect(blockedAt(map ?? { width: 0, height: 0, cells: new Uint8Array() }, x, N - 1 - y)).toBe(true);
  });

  it('reports a route that breaks between two slots', () => {
    const off = edited(
      start,
      {},
      {
        route: [
          [12, 24],
          [12, 12],
          [10, 0],
        ],
      },
    );
    const { problems } = assembleLayout({ id: 'broken', slots: [flat(off), flat(start)], sides: [] }, bodies);
    expect(problems.some((p) => p.startsWith('the route breaks between slot 0 and slot 1'))).toBe(true);
  });

  it('reports a route over a cliff and feet on a ruin', () => {
    const rows = {
      12: `${'#'.repeat(13)}${start.cells[12]?.slice(13)}`,
      6: `${start.cells[6]?.slice(0, 14)}w${start.cells[6]?.slice(15)}`,
    };
    const bad = { ...start, cells: start.cells.map((r, y) => rows[y as 12 | 6] ?? r) };
    const { problems } = assembleLayout(
      { id: 'blocked', slots: [flat(bad), flat(start)], sides: [] },
      bodies,
    );
    expect(problems.some((p) => p.startsWith('the route crosses cliff at (12, 11)'))).toBe(true);
    expect(problems.some((p) => p.startsWith("the colossus's feet") && p.includes('ruin at (14, 17)'))).toBe(
      true,
    );
  });

  it('reports a site the Wayfarer cannot reach', () => {
    const y = pocket.cells.findIndex((r) => r.includes('S'));
    const x = pocket.cells[y]?.indexOf('S') as number;
    const ring: Record<number, string> = {};
    for (const dy of [-1, 0, 1]) {
      const r = pocket.cells[y + dy] as string;
      ring[y + dy] = `${r.slice(0, x - 1)}${dy === 0 ? '#S#' : '###'}${r.slice(x + 2)}`;
    }
    const walled = { ...pocket, cells: pocket.cells.map((r, i) => ring[i] ?? r) };
    const { problems } = assembleLayout(
      { id: 'walled', slots: [flat(withEast)], sides: [chain(0, 'e', [walled])] },
      bodies,
    );
    expect(problems.some((p) => p.startsWith('the Wayfarer cannot reach site 0'))).toBe(true);
  });

  it('gives no map when a role has no module, and names it', () => {
    const def = { id: 'empty', region, slots: ['start' as const, 'gate' as const], sites: [] };
    const { map, problems } = assembleMap({ map: def, modules: MODULES, ...bodies });
    expect(map).toBeNull();
    expect(problems).toEqual([`slot 1: no gate module in ${region}`]);
  });

  it('reports a site beside a slot whose module opens no side door', () => {
    const def = {
      id: 'closed',
      region,
      slots: ['start' as const, 'road' as const],
      sites: [{ slot: 0, side: 'either' as const, depth: 1, discovery: 'test_site' }],
    };
    const { problems } = assembleMap({ map: def, modules: MODULES, ...bodies });
    expect(problems.some((p) => p.startsWith('site 0:') && p.includes('opens no door'))).toBe(true);
  });
});

describe('route helpers', () => {
  const line = [
    { x: 0, z: 0 },
    { x: 0, z: 3 },
    { x: 4, z: 6 },
  ];
  it('measure, walk and cross a polyline', () => {
    const lengths = lengthsOf(line);
    expect(lengths).toEqual([0, 3, 8]);
    expect(routeAt({ route: line, routeLengths: lengths }, 5.5)).toEqual({ x: 2, z: 4.5 });
    expect(routeAt({ route: line, routeLengths: lengths }, 99)).toEqual({ x: 4, z: 6 });
    expect(routeXAt(line, 4.5)).toBe(2);
    expect(routeXAt(line, -1)).toBe(0);
  });
});
