// Maps by seed (docs/systems/worldgen.md#assembly, docs/game/06-maps.md#assembly): a module per slot by weight from
// `rng.fork('module:<slot>')`, the role's least used first, mirrored by a coin; each site on its side (`either` by a coin; a slot without a door
// there is flipped, or another module of its role taken), its chain of canyons and a pocket or clearing mirrored to
// face the route. Every try is assembled and checked; a failed one is retried with the next fork, up to `MAP_TRIES`,
// then the fixed layout, and the rejected tries are reported. Picked by role and region, never by id (ADR 0013).
import { Rng } from '@ww/shared';
import type { Door, MapModule } from '@ww/shared/schemas';
import { type Assembly, assembleLayout, type SideChain } from './assemble';
import type { Bodies } from './checks';
import { fixedLayout, type LayoutChoice, type MapShape } from './layout';
import type { Side } from './map';
import { doorsOf, type Placement } from './orient';

/** A seed's tries before it falls back to the fixed layout. */
export const MAP_TRIES = 32;

/** The roles a site's chain can end in. */
const END_ROLES: readonly MapModule['role'][] = ['pocket', 'clearing'];
const OPPOSITE: Record<Side, Side> = { e: 'w', w: 'e' };
const THROUGH: readonly Door[] = ['n', 's'];

/** The ways a module can be placed (plain, mirrored) that open every one of `doors`. */
function orientations(module: MapModule, doors: readonly Door[]): Placement[] {
  return [false, true]
    .map((mirrored) => ({ module, mirrored }))
    .filter((p) => {
      const open = doorsOf(p);
      return doors.every((d) => open.includes(d));
    });
}

/**
 * A module of `from` by weight among those that can open `doors` and that the map has used the least so far (`used`,
 * counted here): none comes twice before its role's others came once. Then plain or mirrored by a coin where both do
 * (mirroring where the module allows).
 */
function place(
  rng: Rng,
  from: readonly MapModule[],
  doors: readonly Door[],
  used: Map<MapModule, number>,
): Placement | undefined {
  const able = from.filter((m) => orientations(m, doors).length > 0);
  if (!able.length) return undefined;
  const times = (m: MapModule) => used.get(m) ?? 0;
  const least = Math.min(...able.map(times));
  const fits = able.filter((m) => times(m) === least);
  const module = rng.weighted(
    fits,
    fits.map((m) => m.weight),
  );
  used.set(module, least + 1);
  const ways = orientations(module, doors);
  return (ways.length > 1 && rng.chance(0.5) ? ways[1] : ways[0]) as Placement;
}

/** One seeded choice of a map's modules from `pool` (the region's, weighted, in a stable order). */
export function seededLayout(map: MapShape, pool: readonly MapModule[], rng: Rng): LayoutChoice {
  const problems: string[] = [];
  const ofRole = (roles: readonly MapModule['role'][]) => pool.filter((m) => roles.includes(m.role));

  const used = new Map<MapModule, number>();
  const slots: Placement[] = [];
  map.slots.forEach((role, i) => {
    const placed = place(rng.fork(`module:${i}`), ofRole([role]), THROUGH, used);
    if (placed) slots.push(placed);
    else problems.push(`slot ${i}: no ${role} module in ${map.region}`);
  });
  if (problems.length) return { layout: null, problems };

  // A slot whose side a site has taken is not flipped again for a later site.
  const taken = new Set<number>();
  const sides: SideChain[] = [];
  for (const [index, site] of map.sites.entries()) {
    const r = rng.fork(`site:${index}`);
    const beside = slots[site.slot];
    const role = map.slots[site.slot];
    if (!beside || !role) {
      problems.push(`site ${index} sits beside slot ${site.slot}, which the map does not have`);
      continue;
    }
    const wanted: Side = site.side === 'either' ? (r.chance(0.5) ? 'e' : 'w') : site.side;
    const choices: Side[] = site.side === 'either' ? [wanted, OPPOSITE[wanted]] : [wanted];
    let side = choices.find((d) => doorsOf(beside).includes(d));
    if (!side && !taken.has(site.slot)) {
      const flipped = { module: beside.module, mirrored: !beside.mirrored };
      side = choices.find((d) => doorsOf(flipped).includes(d));
      const other = side ? flipped : place(r, ofRole([role]), [...THROUGH, wanted], used);
      if (other) {
        slots[site.slot] = other;
        side ??= wanted;
      }
    }
    if (!side) {
      problems.push(`site ${index}: no ${role} module in ${map.region} opens a door to the ${site.side}`);
      continue;
    }
    taken.add(site.slot);
    // Each side module faces the route; a canyon also opens outwards to the next.
    const facing = OPPOSITE[side];
    const chain: Placement[] = [];
    for (let k = 0; k < site.depth; k++) {
      const last = k === site.depth - 1;
      const placed = place(r, ofRole(last ? END_ROLES : ['canyon']), last ? [facing] : [facing, side], used);
      if (!placed) break;
      chain.push(placed);
    }
    if (chain.length < site.depth) {
      problems.push(
        `site ${index}: no canyon, pocket or clearing in ${map.region} faces the route from the ${side}`,
      );
      continue;
    }
    sides.push({
      slot: site.slot,
      side,
      modules: chain,
      site: { index, discovery: site.discovery, guard: site.guard },
    });
  }
  return { layout: { id: map.id, slots, sides }, problems };
}

export interface AssembleOptions extends Bodies {
  readonly map: MapShape;
  readonly modules: readonly MapModule[];
  /** The map's seed; none: the fixed layout (the samples, the golden runs). */
  readonly seed?: string | number | undefined;
}

export interface MapAssembly extends Assembly {
  /** Seeded tries made: 0 without a seed, 1 when the seed's first choice passed, `MAP_TRIES` when all failed. */
  readonly tries: number;
  /** The fixed layout was built: no seed was given, or every try failed. */
  readonly fixed: boolean;
  /** Why each rejected try was rejected, a line per try. */
  readonly retried: readonly string[];
}

/**
 * A map from its definition and the region's modules, checked for the bodies that walk it: by seed (the first try
 * that passes every check), else the fixed layout. A choice that cannot be built gives no map; one that can gives the
 * map and whatever its checks found. The same seed gives the same map, whatever order the modules come in.
 */
export function assembleMap({ map, modules, seed, wayfarer, colossus }: AssembleOptions): MapAssembly {
  const bodies = { wayfarer, colossus };
  const landmark = map.landmarkSize;
  const retried: string[] = [];
  if (seed !== undefined) {
    const pool = modules
      .filter((m) => m.region === map.region && m.weight > 0)
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    const root = new Rng(seed).fork(`map:${map.id}`);
    for (let t = 0; t < MAP_TRIES; t++) {
      const choice = seededLayout(map, pool, root.fork(`try:${t}`));
      const built = choice.layout ? assembleLayout({ ...choice.layout, landmark }, bodies) : null;
      const problems = [...choice.problems, ...(built?.problems ?? [])];
      if (built?.map && !problems.length)
        return { map: built.map, problems, tries: t + 1, fixed: false, retried };
      retried.push(`try ${t}: ${problems.join('; ')}`);
    }
  }
  const tries = seed === undefined ? 0 : MAP_TRIES;
  const choice = fixedLayout(map, modules);
  if (!choice.layout) return { map: null, problems: choice.problems, tries, fixed: true, retried };
  const built = assembleLayout({ ...choice.layout, landmark }, bodies);
  return { map: built.map, problems: [...choice.problems, ...built.problems], tries, fixed: true, retried };
}
