// The ground of a map as pieces of the ground kit (docs/systems/client.md#the-map): every cell by the legend
// (docs/game/06-maps.md#the-legend), as `assets/module.test.ts` draws a module: a ground tile under everything open,
// cliff on cliff, a ruin wall per pair of ruin cells and a broken pillar on one left alone, a dead tree where the
// module puts one (`t`), and over it all the scenery: rubble and dry grass (`strewer`).
// Tiles stand `SURFACE` low, so their top is y 0 where the simulation walks. Each cell's look comes from a
// random stream named by the map, so a map always looks the same. No three here: `Ground.tsx` draws the pieces
// by instances, one batch per piece, variant and slot, only those in view.
import { Rng, TAU } from '@ww/shared';
import { FLOOR } from '@ww/worldgen';
import { Relief } from './relief';

/** A tile's surface stands this high in its model (`assets/lib/ground.ts`): the client sets tiles this low. */
export const SURFACE = 0.04;

/** The Ashen Marches' ground kit by role, until a region names its own (M3, with the second region). */
export const MARCHES_KIT = {
  ground: 'ash_ground',
  road: 'stone_path',
  cliff: 'cliff',
  wall: 'ruin_wall',
  pillar: 'broken_pillar',
  tree: 'dead_tree',
  rubble: 'ash_rubble',
  grass: 'dry_grass',
} as const;

export type KitRole = keyof typeof MARCHES_KIT;

/** One piece where it stands: a kit role's variant, turned `yaw` about the vertical. */
export interface Placement {
  readonly role: KitRole;
  readonly variant: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  /** The piece stands up out of the ground and casts a shadow (cliff, wall, pillar, tree). */
  readonly tall: boolean;
  /** Its size against the model's (scenery varies; the rest is 1). */
  readonly scale: number;
}

/** What the ground reads of a map. */
export interface GroundMap {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly cells: Uint8Array;
}

/** The pieces of a map, by cell: `byCell[z * width + x]` lists what stands on that cell. */
export interface GroundLayout {
  readonly width: number;
  readonly height: number;
  readonly byCell: readonly (readonly Placement[])[];
  /** Pieces in all, by role. */
  readonly counts: Readonly<Record<KitRole, number>>;
}

const QUARTER = Math.PI / 2;

/**
 * The scenery strewn on a cell, from a stream of its own: rubble fallen at the cliffs' feet and round what stands or has
 * fallen, a stone or two at the road's edge, dry grass in the lee of them and in patches on the open ash. Low, and
 * walked through: it says nothing the cells do not.
 */
function strewer(
  map: GroundMap,
  floor: (x: number, z: number) => number,
  variants: (role: KitRole) => number,
): (x: number, z: number) => Placement[] {
  const rng = new Rng(`strewn/${map.id}`);
  const sides = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  // Where the grass took: a few rounds a hundred cells, soft at their rims.
  const beds = Array.from({ length: Math.ceil((map.width * map.height) / 110) }, () => ({
    x: rng.range(0, map.width),
    z: rng.range(0, map.height),
    r: rng.range(1.5, 4.5),
  }));
  /** The nearest open ground to a cliff's cell, in cells, looked for as far as `most`. */
  const inside = (x: number, z: number, most: number) => {
    for (let d = 1; d < most; d++)
      for (let k = -d; k <= d; k++)
        if (
          [floor(x + k, z - d), floor(x + k, z + d), floor(x - d, z + k), floor(x + d, z + k)].some(
            (c) => c !== FLOOR.cliff,
          )
        )
          return d;
    return most;
  };
  const heights = new Relief(map);
  const tops = new Rng(`tops/${map.id}`);
  /** What lies on a cliff's top: stones, dry grass in its beds, and far from the way, where it hides nothing, a tree. */
  const above = (x: number, z: number): Placement[] => {
    const roll = tops.next();
    const bed = beds.some((b) => Math.hypot(b.x - x, b.z - z) < b.r * 1.3);
    const grass = bed ? 0.42 : 0.03;
    const role = roll < 0.012 ? 'tree' : roll < 0.075 ? 'rubble' : roll < 0.075 + grass ? 'grass' : null;
    if (!role) return [];
    const away = inside(x, z, 6);
    if (away < (role === 'tree' ? 6 : 2)) return [];
    const at = { x: x + tops.range(0.2, 0.8), z: z + tops.range(0.2, 0.8) };
    return [
      {
        role,
        variant: tops.int(0, Math.max(1, variants(role)) - 1),
        ...at,
        y: heights.topAt(at.x, at.z) - (role === 'grass' ? 0.04 : 0.12),
        yaw: tops.range(0, TAU),
        tall: role === 'tree',
        scale: role === 'rubble' ? tops.range(0.8, 2.4) : tops.range(0.8, 1.3),
      },
    ];
  };
  return (x, z) => {
    const f = floor(x, z);
    if (f === FLOOR.cliff) return above(x, z);
    const out: Placement[] = [];
    let [toX, toZ] = [0, 0];
    let lee = false;
    let edge = false;
    for (const [dx, dz] of sides) {
      const next = floor(x + dx, z + dz);
      if (next === FLOOR.cliff) [toX, toZ] = [toX + dx, toZ + dz];
      if (next === FLOOR.ruin || next === FLOOR.tree) lee = true;
      if (next !== f && f === FLOOR.road) edge = true;
    }
    const foot = toX !== 0 || toZ !== 0;
    const standing = f === FLOOR.ruin || f === FLOOR.tree;
    const bed = beds.some((b) => Math.hypot(b.x - x, b.z - z) < b.r);
    const road = f === FLOOR.road;
    const stones = foot ? 0.62 : standing ? 0.55 : lee ? 0.22 : road ? (edge ? 0.12 : 0.012) : 0.03;
    const grass = road ? (edge ? 0.1 : 0) : bed ? 0.5 : foot ? 0.26 : standing || lee ? 0.34 : 0.025;
    const put = (role: 'rubble' | 'grass', hug: number, scale: number) =>
      out.push({
        role,
        variant: rng.int(0, Math.max(1, variants(role)) - 1),
        x: x + 0.5 + toX * hug + rng.range(-0.34, 0.34) * (toX ? 0.5 : 1),
        y: 0,
        z: z + 0.5 + toZ * hug + rng.range(-0.34, 0.34) * (toZ ? 0.5 : 1),
        yaw: rng.range(0, TAU),
        tall: false,
        scale,
      });
    if (rng.next() < stones) put('rubble', 0.3, foot ? rng.range(0.7, 1.5) : rng.range(0.4, 0.8));
    const tufts = rng.next() < grass ? rng.int(1, bed ? 3 : 2) : 0;
    for (let i = 0; i < tufts; i++) put('grass', 0.2, rng.range(0.6, 1.15));
    return out;
  };
}

/** The map's pieces. `variants` gives how many looks each role's model has (the manifest's `variants`). */
export function layGround(map: GroundMap, variants: (role: KitRole) => number): GroundLayout {
  const { width, height, cells } = map;
  const rng = new Rng(`ground/${map.id}`);
  const pick = (role: KitRole) => rng.int(0, Math.max(1, variants(role)) - 1);
  const floor = (x: number, z: number) =>
    x < 0 || z < 0 || x >= width || z >= height ? FLOOR.cliff : (cells[z * width + x] as number);
  // A ruin cell takes one wall with its east or north neighbour when that one is still free, else a pillar alone.
  const walled = new Uint8Array(width * height);
  const free = (x: number, z: number) => floor(x, z) === FLOOR.ruin && !walled[z * width + x];
  const counts: Record<KitRole, number> = {
    ground: 0,
    road: 0,
    cliff: 0,
    wall: 0,
    pillar: 0,
    tree: 0,
    rubble: 0,
    grass: 0,
  };
  const byCell: Placement[][] = [];
  const strew = strewer(map, floor, variants);

  for (let z = 0; z < height; z++)
    for (let x = 0; x < width; x++) {
      const here: Placement[] = [];
      const put = (role: KitRole, at: [number, number, number], yaw: number, tall: boolean) => {
        here.push({ role, variant: pick(role), x: at[0], y: at[1], z: at[2], yaw, tall, scale: 1 });
        counts[role]++;
      };
      const f = floor(x, z);
      const cx = x + 0.5;
      const cz = z + 0.5;
      if (f === FLOOR.cliff) put('cliff', [cx, -SURFACE, cz], rng.int(0, 3) * QUARTER, true);
      else if (f === FLOOR.road) put('road', [cx, -SURFACE, cz], 0, false);
      else put('ground', [cx, -SURFACE, cz], rng.int(0, 3) * QUARTER, false);

      if (free(x, z)) {
        walled[z * width + x] = 1;
        if (free(x + 1, z)) {
          walled[z * width + x + 1] = 1;
          put('wall', [cx + 0.5, 0, cz], 0, true);
        } else if (free(x, z + 1)) {
          walled[(z + 1) * width + x] = 1;
          put('wall', [cx, 0, cz + 0.5], QUARTER, true);
        } else put('pillar', [cx, 0, cz], rng.int(0, 3) * QUARTER, true);
      }
      if (f === FLOOR.tree) put('tree', [cx, 0, cz], rng.int(0, 3) * QUARTER, true);
      for (const p of strew(x, z)) {
        here.push(p);
        counts[p.role]++;
      }
      byCell.push(here);
    }
  return { width, height, byCell, counts };
}

/** A rectangle of cells, the ends included. */
export interface CellRect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** The cells a set of ground points covers, grown by `margin` m and held inside the map. */
export function cellRect(
  points: readonly { x: number; z: number }[],
  margin: number,
  layout: Pick<GroundLayout, 'width' | 'height'>,
): CellRect | null {
  if (points.length === 0) return null;
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x);
    z0 = Math.min(z0, p.z);
    x1 = Math.max(x1, p.x);
    z1 = Math.max(z1, p.z);
  }
  const r = {
    x0: Math.max(0, Math.floor(x0 - margin)),
    z0: Math.max(0, Math.floor(z0 - margin)),
    x1: Math.min(layout.width - 1, Math.floor(x1 + margin)),
    z1: Math.min(layout.height - 1, Math.floor(z1 + margin)),
  };
  return r.x0 > r.x1 || r.z0 > r.z1 ? null : r;
}

/** A landmark where it stands, turned `yaw` about the vertical. */
export interface LandmarkPlacement {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/**
 * Where the map's landmark stands (card M3.C4): on every landmark anchor (`WalkMap.landmarks`, cell centres), its
 * length along the route (the model turned a quarter, as `assets/module.test.ts` lays it in `maps.png`).
 */
export function layLandmarks(anchors: readonly { x: number; z: number }[]): LandmarkPlacement[] {
  return anchors.map((a) => ({ x: a.x, z: a.z, yaw: QUARTER }));
}
