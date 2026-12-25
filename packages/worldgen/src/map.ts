// The map the colossus crosses (docs/systems/worldgen.md#the-walkmap): a grid of 1 m cells in world units (x east,
// z north, the south-west corner at 0, 0), the route as a polyline with its lengths, the modules it is made of and
// the spots they mark. It fits game-core's `SimMap` as it is (`id`, `width`, `height`, `start`, `route`).
import type { Vec2 } from '@ww/shared';
import { type CellMark, type Door, type MapModule, MODULE_SIZE } from '@ww/shared/schemas';

/**
 * What lies on a cell. Ash, road and drift are open ground; cliff, ruin, a dead tree and a landmark's footprint
 * (`prop`: ash under the landmark's model, docs/systems/worldgen.md#landmarks) block movement.
 */
export const FLOOR = { ash: 0, road: 1, drift: 2, cliff: 3, ruin: 4, tree: 5, prop: 6 } as const;
export type Floor = (typeof FLOOR)[keyof typeof FLOOR];
export const FLOOR_NAMES = ['ash', 'road', 'drift', 'cliff', 'ruin', 'tree', 'prop'] as const;

/** The floor under a module's cell. A spot's letter (`S`, `e`, `g`, `L`, `B`, `X`) stands on ash. */
export function floorOf(mark: string): Floor {
  switch (mark as CellMark) {
    case '=':
      return FLOOR.road;
    case '~':
      return FLOOR.drift;
    case '#':
      return FLOOR.cliff;
    case 'w':
      return FLOOR.ruin;
    case 't':
      return FLOOR.tree;
    default:
      return FLOOR.ash;
  }
}

export function blocks(floor: number): boolean {
  return floor === FLOOR.cliff || floor === FLOOR.ruin || floor === FLOOR.tree || floor === FLOOR.prop;
}

/** A side of the route: east or west. */
export type Side = 'e' | 'w';

/** A module where the assembly put it. */
export interface PlacedModule {
  readonly id: string;
  readonly role: MapModule['role'];
  readonly kind: MapModule['kind'];
  /** Its row of the strip, from the south (the route's slot it sits beside). */
  readonly slot: number;
  /** 0 on the route; 1, 2, 3 deep to the east; −1, −2, −3 to the west. */
  readonly column: number;
  /** Flipped east–west (its route and doors too). */
  readonly mirrored: boolean;
  /** Its south-west corner, in world units. */
  readonly x: number;
  readonly z: number;
}

/** One route role along the way, south to north. */
export interface MapSlot {
  readonly role: MapModule['role'];
  /** Its module, an index into `modules`. */
  readonly module: number;
  /** Its south edge (z); it ends `MODULE_SIZE` further north. */
  readonly z: number;
}

/** A discovery's place off the route, at the end of its side modules. */
export interface MapSite {
  /** Its index in the map definition's `sites`. */
  readonly index: number;
  readonly discovery: string;
  readonly guard: string | null;
  readonly slot: number;
  readonly side: Side;
  readonly depth: number;
  /** The centre of its `S` cell. */
  readonly at: Vec2;
  /** The centre of its guard's post (`g`), when its module marks one. */
  readonly post: Vec2 | null;
  /** Its side modules from the route outwards, indices into `modules`. */
  readonly modules: readonly number[];
}

/** A place a group can enter from (`e`), with what the director needs to pick it by edge. */
export interface SpawnSpot {
  readonly at: Vec2;
  readonly slot: number;
  readonly column: number;
  /** Which side of the route it lies on. */
  readonly side: Side;
}

/** A door that met nothing and was closed with cliff. */
export interface SealedDoor {
  readonly module: number;
  readonly door: Door;
}

export interface WalkMap {
  readonly id: string;
  /** Cells along x and along z (1 m each). */
  readonly width: number;
  readonly height: number;
  /** Where the Wayfarer starts: on the route, halfway up the start module. */
  readonly start: Vec2;
  /** Where the route leaves the map (its last point). */
  readonly end: Vec2;
  /** The colossus's way from the south edge to the north edge. */
  readonly route: readonly Vec2[];
  /** The distance along the route to each of its points; the first is 0. */
  readonly routeLengths: readonly number[];
  /** The route's whole length, in m. */
  readonly length: number;
  /** A `FLOOR` per cell, row by row from the south: index `floor(z) * width + floor(x)`. */
  readonly cells: Uint8Array;
  readonly modules: readonly PlacedModule[];
  readonly slots: readonly MapSlot[];
  readonly sites: readonly MapSite[];
  readonly spawns: readonly SpawnSpot[];
  readonly landmarks: readonly Vec2[];
  /** The boss's arena centre (`B`) and the gate (`X`), when a module marks them. */
  readonly boss: Vec2 | null;
  readonly gate: Vec2 | null;
  readonly sealed: readonly SealedDoor[];
}

/** The floor at a world point; cliff off the map. */
export function floorAt(map: Pick<WalkMap, 'width' | 'height' | 'cells'>, x: number, z: number): Floor {
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  if (cx < 0 || cz < 0 || cx >= map.width || cz >= map.height) return FLOOR.cliff;
  return map.cells[cz * map.width + cx] as Floor;
}

export function blockedAt(map: Pick<WalkMap, 'width' | 'height' | 'cells'>, x: number, z: number): boolean {
  return blocks(floorAt(map, x, z));
}

/** The module a world point lies in; null where no module is (filled with cliff) or off the map. */
export function moduleAt(map: WalkMap, x: number, z: number): PlacedModule | null {
  for (const m of map.modules)
    if (x >= m.x && z >= m.z && x < m.x + MODULE_SIZE && z < m.z + MODULE_SIZE) return m;
  return null;
}

/** The point `distance` m along the route, clamped to its ends. */
export function routeAt(map: Pick<WalkMap, 'route' | 'routeLengths'>, distance: number): Vec2 {
  const { route, routeLengths } = map;
  const last = route.length - 1;
  if (distance <= 0) return { ...(route[0] as Vec2) };
  for (let i = 1; i <= last; i++) {
    const to = routeLengths[i] as number;
    if (distance <= to) {
      const from = routeLengths[i - 1] as number;
      const a = route[i - 1] as Vec2;
      const b = route[i] as Vec2;
      const t = to > from ? (distance - from) / (to - from) : 0;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    }
  }
  return { ...(route[last] as Vec2) };
}

/** Where the route crosses the line at `z` (its first crossing); the first point's x below it, the last's above. */
export function routeXAt(route: readonly Vec2[], z: number): number {
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1] as Vec2;
    const b = route[i] as Vec2;
    const lo = Math.min(a.z, b.z);
    const hi = Math.max(a.z, b.z);
    if (z >= lo && z <= hi) return hi > lo ? a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z) : a.x;
  }
  const first = route[0] as Vec2;
  return z < first.z ? first.x : (route.at(-1) as Vec2).x;
}

/** The distance along a polyline to each of its points (`Math.sqrt` is exact, so this is deterministic). */
export function lengthsOf(route: readonly Vec2[]): number[] {
  const out = [0];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1] as Vec2;
    const b = route[i] as Vec2;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    out.push((out[i - 1] as number) + Math.sqrt(dx * dx + dz * dz));
  }
  return out;
}
