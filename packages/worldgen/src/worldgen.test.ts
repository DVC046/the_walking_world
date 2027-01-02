import { COLOSSI, MAPS, MODULES, REGIONS, WAYFARERS } from '@ww/game-data';
import { type MapDef, MapModule, MODULE_SIZE } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import {
  assembleLayout,
  assembleMap,
  blockedAt,
  causeway,
  FLOOR,
  floorAt,
  type Layout,
  lengthsOf,
  type Placement,
  printMap,
  reachFrom,
  returnProblems,
  routeAt,
  routeXAt,
  type SideChain,
  siteWalks,
  spawnProblems,
  startProblems,
  wakeProblems,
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
        // A map marks one gate (X): two gate modules in a row are told so, and join all the same.
        expect(problems).toEqual(m.role === 'gate' ? ['the map marks 2 gates (X), not one'] : []);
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

describe('wide doors', () => {
  const wide = route.find((m) => m.wide?.includes('n') && m.wide.includes('s')) as MapModule;
  const narrow = route.find((m) => !m.wide) as MapModule;
  const open = (map: Parameters<typeof blockedAt>[0], x: number, z: number) => !blockedAt(map, x, z);

  it('make one ground of two, and close on what is narrower and at the ends of the map', () => {
    const { map, problems } = assembleLayout(
      { id: 'wide', slots: [flat(wide), flat(wide), flat(narrow)], sides: [] },
      bodies,
    );
    expect(problems).toEqual([]);
    if (!map) throw new Error('no map');
    for (const x of [3, 20]) {
      expect(open(map, x, N - 1) && open(map, x, N)).toBe(true);
      expect(open(map, x, 2 * N - 1)).toBe(false);
      expect(open(map, x, 0)).toBe(false);
    }
    for (const z of [0, N, 2 * N]) expect(open(map, N / 2, z)).toBe(true);
  });

  it('every route module joins every other, each way round, clear of the colossus', {
    timeout: 120_000,
  }, () => {
    const failed: string[] = [];
    for (const a of route)
      for (const b of route)
        for (const turn of [false, true]) {
          const slots = [flat(a, turn), flat(b), flat(a, !turn)];
          const { problems } = assembleLayout({ id: 'pair', slots, sides: [], landmark: [3.4, 3.4] }, bodies);
          const real = problems.filter((p) => !p.includes('gates (X)'));
          if (real.length) failed.push(`${a.id} + ${b.id}: ${real.join('; ')}`);
        }
    expect(failed).toEqual([]);
  });
});

/** The sample's shape as the map data gives it (`causeway` names no landmark). */
const SAMPLE = {
  id: 'sample_causeway',
  slots: ['start', 'road', 'road', 'narrows', 'road', 'bend', 'arena', 'road'] as MapDef['slots'],
  sites: [
    { slot: 2, side: 'either' as const, depth: 1, discovery: 'sample_near_site' },
    { slot: 5, side: 'either' as const, depth: 2, discovery: 'sample_far_site' },
  ],
};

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
    const spots = [...map.spawns.map((s) => s.at), ...map.landmarks];
    for (const p of spots) expect(blockedAt(map, p.x, p.z)).toBe(false);
    // A site's model blocks its mark and the cells round it (SITE_BLOCK); the next ones out stay open.
    for (const s of map.sites) {
      expect(blockedAt(map, s.at.x, s.at.z)).toBe(true);
      expect(blockedAt(map, s.at.x + 1, s.at.z + 1)).toBe(true);
      expect(blockedAt(map, s.at.x - 2, s.at.z)).toBe(false);
    }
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

  it('lets every site be left in 45 s, starts in the Wake, and names a slow walk or a far start', () => {
    if (!map) throw new Error('no map');
    const reach = reachFrom(map, map.start, bodies.wayfarer.radius);
    const walks = siteWalks(map, reach);
    // The near site is a module off the route, the far one two: a walk of 10 to 50 m.
    expect(walks[0]).toBeGreaterThan(8);
    expect(walks[1]).toBeGreaterThan(walks[0] as number);
    expect(walks[1]).toBeLessThan(55);
    expect(returnProblems(map, bodies.wayfarer, reach)).toEqual([]);
    expect(returnProblems(map, { ...bodies.wayfarer, speed: 0.9 }, reach)).toHaveLength(2);
    expect(wakeProblems(map, bodies.colossus)).toEqual([]);
    expect(wakeProblems(map, { ...bodies.colossus, wake: { radius: 10 } })[0]).toMatch(/outside its Wake/);
  });

  it('lets the first groups in from either side, 14 m or more from the start, and names a side without', () => {
    if (!map) throw new Error('no map');
    expect(spawnProblems(map)).toEqual([]);
    const westOnly = { ...map, spawns: map.spawns.filter((s) => s.side === 'w') };
    expect(spawnProblems(westOnly)).toEqual([
      'no spawn spot east of the route in the first two slots lies 14 m or more from the start',
    ]);
    // The start module's own spots lie nearer: the check is for a whole map, the director keeps the 14 m.
    const start = map.spawns.filter((s) => s.slot === 0);
    expect(start.length).toBeGreaterThan(0);
    for (const s of start) expect(Math.hypot(s.at.x - map.start.x, s.at.z - map.start.z)).toBeLessThan(14);
  });

  it("blocks its landmark's footprint round each anchor, along the route, and nothing without one", () => {
    if (!map) throw new Error('no map');
    const anchor = map.landmarks[0];
    if (!anchor) throw new Error('no landmark anchor');
    const cells = (m: typeof map) => {
      const out: string[] = [];
      for (let z = -4; z <= 4; z++)
        for (let x = -2; x <= 2; x++)
          if (floorAt(m, anchor.x + x, anchor.z + z) === FLOOR.prop) out.push(`${x},${z}`);
      return out;
    };
    expect(cells(map)).toEqual([]);
    const shaped = (size: [number, number]) =>
      assembleMap({ map: { ...SAMPLE, region, landmarkSize: size }, modules: MODULES, ...bodies });
    const aqueduct = shaped([7, 2]);
    expect(aqueduct.problems).toEqual([]);
    expect(cells(aqueduct.map as typeof map)).toEqual(['0,-3', '0,-2', '0,-1', '0,0', '0,1', '0,2', '0,3']);
    const statue = shaped([3.4, 3.4]).map as typeof map;
    expect(cells(statue)).toHaveLength(9);
    expect(blockedAt(statue, anchor.x + 1, anchor.z - 1)).toBe(true);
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
    // Walled round beyond its footprint: no cell within reach is left to stand on.
    for (const dy of [-2, -1, 0, 1, 2]) {
      const r = pocket.cells[y + dy] as string;
      ring[y + dy] = `${r.slice(0, x - 2)}${dy === 0 ? '##S##' : '#####'}${r.slice(x + 3)}`;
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
    const modules = MODULES.filter((m) => m.role !== 'gate');
    const { map, problems } = assembleMap({ map: def, modules, ...bodies });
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
