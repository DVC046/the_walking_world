// The checks an assembled map must pass (docs/systems/worldgen.md#checks), as problems, never throws: the route clear
// for the colossus's stance, everything the Wayfarer needs within reach of its radius, every site left in time, a safe
// start in the Wake, and spawn spots for the first groups. They hold over thousands of seeds (fairness.slow.test.ts).
import type { Vec2 } from '@ww/shared';
import {
  type Colossus,
  INTERACT_RADIUS,
  MAX_SITE_RETURN,
  MIN_SPAWN_DISTANCE,
  MODULE_SIZE,
  type Wayfarer,
} from '@ww/shared/schemas';
import { blocks, FLOOR_NAMES, floorAt, moduleAt, routeAt, type WalkMap } from './map';
import { type Reach, reachFrom } from './reach';

/** The bodies a map is checked for: content, passed in (ADR 0013). */
export interface Bodies {
  readonly wayfarer: Pick<Wayfarer, 'radius' | 'speed'>;
  readonly colossus: Pick<Colossus, 'feet'> & { readonly wake: Pick<Colossus['wake'], 'radius'> };
}

/** How finely the route is walked by the checks, in m. */
const ROUTE_STEP = 0.25;
/** At most this many cells are named in one problem. */
const NAMED = 6;
/** A site counts as reached from a cell whose centre lies this near its centre: the reach less half a metre. */
const SITE_NEAR = INTERACT_RADIUS - 0.5;
/** The cells, from a site's own, whose centres lie within `SITE_NEAR` of its centre (its footprint blocks the inner ones). */
const NEAR_SITE: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  const r = Math.ceil(SITE_NEAR);
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) if (Math.hypot(dx, dz) <= SITE_NEAR) out.push([dx, dz]);
  return out;
})();

function where(map: WalkMap, x: number, z: number): string {
  const m = moduleAt(map, x, z);
  return `(${x}, ${z})${m ? ` in ${m.id} (slot ${m.slot}, column ${m.column})` : ''}`;
}

function listed(cells: readonly string[]): string {
  const more = cells.length - NAMED;
  return cells.slice(0, NAMED).join(', ') + (more > 0 ? ` and ${more} more` : '');
}

/**
 * The colossus walks the route facing along each segment: its centre and every foot (in its body's frame, x right,
 * z front) stay on open ground wherever they are on the map. Feet beyond the map's south and north edges (where it
 * walks in and out) are not checked.
 */
export function colossusProblems(map: WalkMap, colossus: Bodies['colossus']): string[] {
  const route: string[] = [];
  const feet: string[] = [];
  const seen = new Set<number>();
  const offsets = [{ x: 0, z: 0 }, ...colossus.feet];
  for (let i = 1; i < map.route.length; i++) {
    const a = map.route[i - 1] as Vec2;
    const b = map.route[i] as Vec2;
    const len = (map.routeLengths[i] as number) - (map.routeLengths[i - 1] as number);
    if (len <= 0) continue;
    const dir = { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
    const right = { x: dir.z, z: -dir.x };
    const n = Math.ceil(len / ROUTE_STEP);
    for (let s = 0; s <= n; s++) {
      const px = a.x + ((b.x - a.x) * s) / n;
      const pz = a.z + ((b.z - a.z) * s) / n;
      offsets.forEach((o, f) => {
        const x = Math.floor(px + right.x * o.x + dir.x * o.z);
        const z = Math.floor(pz + right.z * o.x + dir.z * o.z);
        if (x < 0 || z < 0 || x >= map.width || z >= map.height) return;
        const floor = floorAt(map, x, z);
        const key = z * map.width + x;
        if (!blocks(floor) || seen.has(key)) return;
        seen.add(key);
        (f === 0 ? route : feet).push(`${FLOOR_NAMES[floor]} at ${where(map, x, z)}`);
      });
    }
  }
  const problems: string[] = [];
  if (route.length) problems.push(`the route crosses ${listed(route)}`);
  if (feet.length) problems.push(`the colossus's feet meet ${listed(feet)}`);
  return problems;
}

/**
 * From where it starts, the Wayfarer (a circle of its radius) reaches every site, can follow the whole route, and
 * reaches every open cell: no open ground is cut off.
 */
export function wayfarerProblems(
  map: WalkMap,
  wayfarer: Bodies['wayfarer'],
  reach: Reach = reachFrom(map, map.start, wayfarer.radius),
): string[] {
  const sx = Math.floor(map.start.x);
  const sz = Math.floor(map.start.z);
  if (!reach.stands(sx, sz)) return [`the Wayfarer does not fit where it starts, ${where(map, sx, sz)}`];
  const problems: string[] = [];
  for (const site of map.sites) {
    const x = Math.floor(site.at.x);
    const z = Math.floor(site.at.z);
    const inBounds = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < map.width && cz < map.height;
    if (!NEAR_SITE.some(([dx, dz]) => inBounds(x + dx, z + dz) && reach.stands(x + dx, z + dz)))
      problems.push(
        `the Wayfarer cannot reach site ${site.index} (${site.discovery}) at ${where(map, x, z)}`,
      );
  }
  const off: string[] = [];
  for (let d = 0; d <= map.length; d += 1) {
    const p = routeAt(map, d);
    const x = Math.min(map.width - 1, Math.floor(p.x));
    const z = Math.min(map.height - 1, Math.floor(p.z));
    if (!reach.covers(x, z)) off.push(where(map, x, z));
  }
  if (off.length) problems.push(`the Wayfarer cannot follow the route at ${listed(off)}`);
  const cut: string[] = [];
  for (let z = 0; z < map.height; z++)
    for (let x = 0; x < map.width; x++)
      if (!blocks(floorAt(map, x, z)) && !reach.covers(x, z)) cut.push(where(map, x, z));
  if (cut.length) problems.push(`open ground the Wayfarer cannot reach: ${listed(cut)}`);
  return problems;
}

/**
 * The start is safe (07-fairness.md): no guard's post and no boss arena within `MIN_SPAWN_DISTANCE` of where the
 * Wayfarer starts. Spawn spots may lie nearer: the director never uses one within that distance of the Wayfarer.
 */
export function startProblems(map: WalkMap): string[] {
  const dangers = [
    ...map.sites.flatMap((s) => (s.post ? [{ at: s.post, what: `site ${s.index}'s guard` }] : [])),
    ...(map.boss ? [{ at: map.boss, what: 'the boss' }] : []),
  ];
  return dangers
    .filter((d) => Math.hypot(d.at.x - map.start.x, d.at.z - map.start.z) < MIN_SPAWN_DISTANCE)
    .map(
      (d) =>
        `${d.what} at ${where(map, Math.floor(d.at.x), Math.floor(d.at.z))} is within ${MIN_SPAWN_DISTANCE} m of the start`,
    );
}

/** How far north of the map's south edge the first groups' spawn spots are looked for, in m: the first two slots. */
const OPENING = 2 * MODULE_SIZE;

/**
 * The director can bring the first groups in from either side: on each side of the route a spawn spot in the first two
 * slots lies at least `MIN_SPAWN_DISTANCE` from the Wayfarer's start. Nearer spots (the start module's) are fine:
 * the director never uses one within that distance of the Wayfarer (docs/systems/hollow.md). For a whole map: one that
 * opens with its start module and goes on past it, and marks spawn spots (without any, the director makes its places on
 * a ring round the Wayfarer).
 */
export function spawnProblems(map: WalkMap): string[] {
  if (map.slots[0]?.role !== 'start' || map.slots.length < 2 || !map.spawns.length) return [];
  return (['w', 'e'] as const)
    .filter(
      (side) =>
        !map.spawns.some(
          (s) =>
            s.side === side &&
            s.at.z < OPENING &&
            Math.hypot(s.at.x - map.start.x, s.at.z - map.start.z) >= MIN_SPAWN_DISTANCE,
        ),
    )
    .map(
      (side) =>
        `no spawn spot ${side === 'e' ? 'east' : 'west'} of the route in the first two slots lies ${MIN_SPAWN_DISTANCE} m or more from the start`,
    );
}

/** Path costs between neighbouring cells: 2 straight, 3 diagonal (1.5 m, a little over √2: never too kind). */
const STRAIGHT = 2;
const DIAGONAL = 3;

/**
 * The shortest walk from the route to each site's place, in m (`Infinity` where none), over the cells whose centres
 * the Wayfarer stands on (`reach`), straight or diagonal where both cells beside the diagonal stand too. The site's
 * model blocks its place: the walk ends on a cell within `SITE_NEAR` of it.
 */
export function siteWalks(map: WalkMap, reach: Reach): number[] {
  const { width, height } = map;
  const cost = new Float64Array(width * height).fill(Number.POSITIVE_INFINITY);
  const buckets: number[][] = [];
  const push = (i: number, c: number) => {
    if (c >= (cost[i] as number)) return;
    cost[i] = c;
    const bucket = buckets[c];
    if (bucket) bucket.push(i);
    else buckets[c] = [i];
  };
  for (let d = 0; d <= map.length; d += 0.5) {
    const p = routeAt(map, d);
    const x = Math.floor(p.x);
    const z = Math.floor(p.z);
    if (z >= 0 && z < height && reach.stands(x, z)) push(z * width + x, 0);
  }
  for (let c = 0; c < buckets.length; c++)
    for (const i of buckets[c] ?? []) {
      if (cost[i] !== c) continue;
      const x = i % width;
      const z = (i - x) / width;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const nz = z + dz;
          if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= width || nz >= height || !reach.stands(nx, nz))
            continue;
          if (dx && dz && !(reach.stands(x + dx, z) && reach.stands(x, z + dz))) continue;
          push(nz * width + nx, c + (dx && dz ? DIAGONAL : STRAIGHT));
        }
    }
  return map.sites.map((site) => {
    const sx = Math.floor(site.at.x);
    const sz = Math.floor(site.at.z);
    let best = Number.POSITIVE_INFINITY;
    for (const [dx, dz] of NEAR_SITE) {
      const x = sx + dx;
      const z = sz + dz;
      if (x < 0 || z < 0 || x >= width || z >= height) continue;
      best = Math.min(best, (cost[z * width + x] as number) / STRAIGHT);
    }
    return best;
  });
}

/**
 * Every site can be left (07-fairness.md): the walk from the route out to it and back takes at most `MAX_SITE_RETURN`
 * seconds at the Wayfarer's speed.
 */
export function returnProblems(map: WalkMap, wayfarer: Bodies['wayfarer'], reach: Reach): string[] {
  const walks = siteWalks(map, reach);
  return map.sites.flatMap((site, k) => {
    const seconds = (2 * (walks[k] as number)) / wayfarer.speed;
    return seconds <= MAX_SITE_RETURN
      ? []
      : [
          `the walk to site ${site.index} (${site.discovery}) and back takes ${seconds.toFixed(1)} s, over ${MAX_SITE_RETURN} s`,
        ];
  });
}

/** The Wayfarer starts inside the colossus's Wake, where the colossus enters the map (07-fairness.md). */
export function wakeProblems(map: WalkMap, colossus: Bodies['colossus']): string[] {
  const at = map.route[0] as Vec2;
  const d = Math.hypot(map.start.x - at.x, map.start.z - at.z);
  return d <= colossus.wake.radius
    ? []
    : [
        `the Wayfarer starts ${d.toFixed(1)} m from the colossus, outside its Wake (${colossus.wake.radius} m)`,
      ];
}

/** Every check of an assembled map, in a fixed order. */
export function mapProblems(map: WalkMap, bodies: Bodies): string[] {
  const reach = reachFrom(map, map.start, bodies.wayfarer.radius);
  const wayfarer = wayfarerProblems(map, bodies.wayfarer, reach);
  return [
    ...colossusProblems(map, bodies.colossus),
    ...wayfarer,
    ...(wayfarer.length ? [] : returnProblems(map, bodies.wayfarer, reach)),
    ...startProblems(map),
    ...wakeProblems(map, bodies.colossus),
    ...spawnProblems(map),
  ];
}
