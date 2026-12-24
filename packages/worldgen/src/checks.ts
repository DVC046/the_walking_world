// The checks an assembled map must pass (docs/systems/worldgen.md#checks), as problems, never throws: the route clear
// for the colossus's stance, everything the Wayfarer needs within reach of its radius, and a safe start. The fairness
// checks over thousands of seeds (return times, the Wake at the start) come with M3.A6.
import type { Vec2 } from '@ww/shared';
import { type Colossus, MIN_SPAWN_DISTANCE, type Wayfarer } from '@ww/shared/schemas';
import { blocks, FLOOR_NAMES, floorAt, moduleAt, routeAt, type WalkMap } from './map';
import { reachFrom } from './reach';

/** The bodies a map is checked for: content, passed in (ADR 0013). */
export interface Bodies {
  readonly wayfarer: Pick<Wayfarer, 'radius'>;
  readonly colossus: Pick<Colossus, 'feet'>;
}

/** How finely the route is walked by the checks, in m. */
const ROUTE_STEP = 0.25;
/** At most this many cells are named in one problem. */
const NAMED = 6;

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
export function wayfarerProblems(map: WalkMap, wayfarer: Bodies['wayfarer']): string[] {
  const reach = reachFrom(map, map.start, wayfarer.radius);
  const sx = Math.floor(map.start.x);
  const sz = Math.floor(map.start.z);
  if (!reach.stands(sx, sz)) return [`the Wayfarer does not fit where it starts, ${where(map, sx, sz)}`];
  const problems: string[] = [];
  for (const site of map.sites) {
    const x = Math.floor(site.at.x);
    const z = Math.floor(site.at.z);
    if (!reach.covers(x, z))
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

/** Every check of an assembled map, in a fixed order. */
export function mapProblems(map: WalkMap, bodies: Bodies): string[] {
  return [
    ...colossusProblems(map, bodies.colossus),
    ...wayfarerProblems(map, bodies.wayfarer),
    ...startProblems(map),
  ];
}
