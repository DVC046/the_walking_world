// Modules → a map (docs/systems/worldgen.md#assembly): route modules stacked south to north, side chains east or
// west of their slot, the cells written into one grid, every seam between neighbours compared (an open cell facing
// an empty square is a door that met nothing: sealed with cliff; facing a closed cell of a module: a mismatch, but for
// a wide door's cells beside the road's, which are closed), the
// routes joined into one, the spots collected. Problems, never throws.
import type { Vec2 } from '@ww/shared';
import { DOOR_SPAN, type Door, MODULE_SIZE, SITE_BLOCK } from '@ww/shared/schemas';
import { type Bodies, mapProblems } from './checks';
import {
  blocks,
  FLOOR,
  floorOf,
  lengthsOf,
  type MapSite,
  type PlacedModule,
  routeXAt,
  type SealedDoor,
  type Side,
  type SpawnSpot,
  type WalkMap,
} from './map';
import { markAt, type Placement, routeOf } from './orient';

const N = MODULE_SIZE;

/** A site as the layout carries it (from a map definition's `sites`). */
export interface LayoutSite {
  readonly index: number;
  readonly discovery: string;
  readonly guard?: string | undefined;
}

/** Side modules beside one slot, from the route outwards; the site, if any, is in the last. */
export interface SideChain {
  readonly slot: number;
  readonly side: Side;
  readonly modules: readonly Placement[];
  readonly site: LayoutSite | null;
}

/** What to assemble: chosen and oriented modules (by `fixedLayout`, later by a seed). */
export interface Layout {
  readonly id: string;
  /** Route modules, south to north. */
  readonly slots: readonly Placement[];
  readonly sides: readonly SideChain[];
  /** The landmark's footprint along the route and across it, in m (the map's `landmarkSize`); none: nothing blocks. */
  readonly landmark?: readonly [number, number] | undefined;
}

export interface Assembly {
  /** Null only when nothing could be built (no slots, no module for a role). */
  readonly map: WalkMap | null;
  readonly problems: string[];
}

const centre = (x: number, z: number): Vec2 => ({ x: x + 0.5, z: z + 0.5 });

/**
 * A landmark on its anchor, or a site on its mark: the open cells whose centres its footprint covers (`along` the
 * route, north, and `across` it, centred on the anchor) become `prop`, so nothing walks through its model.
 */
function standLandmark(
  cells: Uint8Array,
  width: number,
  at: Vec2,
  [along, across]: readonly [number, number],
) {
  const height = cells.length / width;
  for (let z = Math.max(0, Math.floor(at.z - along / 2)); z < Math.min(height, at.z + along / 2); z++)
    for (let x = Math.max(0, Math.floor(at.x - across / 2)); x < Math.min(width, at.x + across / 2); x++) {
      const i = z * width + x;
      if (
        Math.abs(z + 0.5 - at.z) < along / 2 &&
        Math.abs(x + 0.5 - at.x) < across / 2 &&
        !blocks(cells[i] as number)
      )
        cells[i] = FLOOR.prop;
    }
}

/** Assemble a layout and check it for the bodies that will walk it. */
export function assembleLayout(layout: Layout, bodies: Bodies): Assembly {
  const problems: string[] = [];
  if (layout.slots.length === 0) return { map: null, problems: ['the layout has no slots'] };
  const deepest = (side: Side) =>
    Math.max(0, ...layout.sides.filter((c) => c.side === side).map((c) => c.modules.length));
  const west = deepest('w');
  const cols = west + 1 + deepest('e');
  const rows = layout.slots.length;
  const width = cols * N;
  const height = rows * N;

  // Place every module in its square.
  const placements: Placement[] = [];
  const modules: PlacedModule[] = [];
  const squares = new Int32Array(rows * cols).fill(-1);
  const put = (p: Placement, slot: number, column: number): number => {
    const sq = slot * cols + column + west;
    if (slot < 0 || slot >= rows) {
      problems.push(`${p.module.id} sits beside slot ${slot}, outside the map`);
      return -1;
    }
    if ((squares[sq] as number) >= 0) {
      const there = modules[squares[sq] as number]?.id;
      problems.push(`${p.module.id} and ${there} both sit at slot ${slot}, column ${column}`);
      return -1;
    }
    const x = (column + west) * N;
    const z = slot * N;
    const { id, kind, role } = p.module;
    squares[sq] = modules.length;
    placements.push(p);
    modules.push({ id, kind, role, slot, column, mirrored: p.mirrored, x, z });
    return modules.length - 1;
  };
  const slotModules = layout.slots.map((p, i) => {
    if (p.module.kind !== 'route') problems.push(`slot ${i} holds ${p.module.id}, not a route module`);
    return put(p, i, 0);
  });
  const chainModules = layout.sides.map((chain) =>
    chain.modules.map((p, j) => {
      if (p.module.kind !== 'side')
        problems.push(`${p.module.id} beside slot ${chain.slot} is not a side module`);
      return put(p, chain.slot, chain.side === 'e' ? j + 1 : -(j + 1));
    }),
  );

  // Write the cells: cliff wherever no module is.
  const cells = new Uint8Array(width * height).fill(FLOOR.cliff);
  modules.forEach((m, i) => {
    const p = placements[i] as Placement;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) cells[(m.z + N - 1 - y) * width + m.x + x] = floorOf(markAt(p, x, y));
  });

  // Compare every seam; seal what meets nothing, report what meets a wall.
  const sealed: SealedDoor[] = [];
  const square = (slot: number, col: number) =>
    slot < 0 || slot >= rows || col < 0 || col >= cols ? -1 : (squares[slot * cols + col] as number);
  /** Whether cell `i` of a module's door lies in its wide part, beside the road's cells (`MapModule.wide`). */
  const beside = (module: number, door: Door, i: number) =>
    !DOOR_SPAN[door].includes(i) && !!placements[module]?.module.wide?.some((d) => d === door);
  const seam = (
    a: number,
    b: number,
    cellA: (i: number) => number,
    cellB: (i: number) => number,
    doors: [Door, Door],
  ) => {
    const mismatched: number[] = [];
    const sealedHere = new Set<string>();
    for (let i = 0; i < N; i++) {
      const ia = cellA(i);
      const ib = cellB(i);
      const openA = ia >= 0 && !blocks(cells[ia] as number);
      const openB = ib >= 0 && !blocks(cells[ib] as number);
      if (openA === openB) continue;
      const [open, other, door, at] = openA ? [a, b, doors[0], ia] : [b, a, doors[1], ib];
      cells[at] = FLOOR.cliff;
      // Rows read from the north, as in the module's text; columns from the west.
      // A wide door's cells beside the road's that meet a narrower one are closed without a word.
      if (other >= 0 && beside(open, door, i)) continue;
      if (other >= 0) mismatched.push(doors[0] === 'e' ? N - 1 - i : i);
      else if (!sealedHere.has(door)) {
        sealedHere.add(door);
        sealed.push({ module: open, door });
      }
    }
    if (mismatched.length && a >= 0 && b >= 0) {
      const [ma, mb] = [modules[a] as PlacedModule, modules[b] as PlacedModule];
      problems.push(
        `the ${doors[0]} door of ${ma.id} (slot ${ma.slot}, column ${ma.column}) does not meet ${mb.id}` +
          ` (slot ${mb.slot}, column ${mb.column}) at ${doors[0] === 'e' ? 'rows' : 'columns'} ${mismatched.sort((x, y) => x - y).join(', ')}`,
      );
    }
  };
  for (let slot = 0; slot < rows; slot++) {
    // East–west seams, the map's own sides included (beyond them is nothing).
    for (let col = -1; col < cols; col++) {
      const xa = (col + 1) * N - 1;
      seam(
        square(slot, col),
        square(slot, col + 1),
        (i) => (col >= 0 ? (slot * N + i) * width + xa : -1),
        (i) => (col + 1 < cols ? (slot * N + i) * width + xa + 1 : -1),
        ['e', 'w'],
      );
    }
    // South–north seams between slots; the map's south and north edges stay open where the route passes.
    if (slot + 1 < rows)
      for (let col = 0; col < cols; col++) {
        const za = (slot + 1) * N - 1;
        seam(
          square(slot, col),
          square(slot + 1, col),
          (i) => za * width + col * N + i,
          (i) => (za + 1) * width + col * N + i,
          ['n', 's'],
        );
      }
  }

  // The map's own ends: a wide door there keeps the road's cells alone.
  for (const [slot, door, z] of [
    [0, 's', 0],
    [rows - 1, 'n', height - 1],
  ] as const) {
    const m = square(slot, west);
    for (let i = 0; i < N; i++) if (beside(m, door, i)) cells[z * width + west * N + i] = FLOOR.cliff;
  }

  // Join the route, south to north.
  const route: Vec2[] = [];
  layout.slots.forEach((p, i) => {
    const x0 = west * N;
    const z0 = i * N;
    const points = routeOf(p).map(([x, y]): Vec2 => ({ x: x0 + x, z: z0 + N - y }));
    if (points.length < 2) problems.push(`slot ${i}: ${p.module.id} has no route`);
    const last = route.at(-1);
    const first = points[0];
    if (last && first && (last.x !== first.x || last.z !== first.z))
      problems.push(
        `the route breaks between slot ${i - 1} and slot ${i} (${p.module.id}): (${last.x}, ${last.z}) to (${first.x}, ${first.z})`,
      );
    route.push(...(last && first && last.x === first.x && last.z === first.z ? points.slice(1) : points));
  });
  if (route.length < 2) return { map: null, problems: [...problems, 'the map has no route'] };
  const routeLengths = lengthsOf(route);

  // Collect the spots.
  const spawns: SpawnSpot[] = [];
  const landmarks: Vec2[] = [];
  const boss: Vec2[] = [];
  const gate: Vec2[] = [];
  const marks = (index: number, mark: string): Vec2[] => {
    const m = modules[index] as PlacedModule;
    const out: Vec2[] = [];
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++)
        if (markAt(placements[index] as Placement, x, y) === mark) out.push(centre(m.x + x, m.z + N - 1 - y));
    return out;
  };
  modules.forEach((m, i) => {
    for (const at of marks(i, 'e')) {
      const side: Side = m.column > 0 || (m.column === 0 && at.x >= routeXAt(route, at.z)) ? 'e' : 'w';
      spawns.push({ at, slot: m.slot, column: m.column, side });
    }
    landmarks.push(...marks(i, 'L'));
    boss.push(...marks(i, 'B'));
    gate.push(...marks(i, 'X'));
  });
  if (layout.landmark) for (const at of landmarks) standLandmark(cells, width, at, layout.landmark);
  if (boss.length > 1) problems.push(`the map marks ${boss.length} boss arenas (B), not one`);
  if (gate.length > 1) problems.push(`the map marks ${gate.length} gates (X), not one`);

  const sites: MapSite[] = [];
  layout.sides.forEach((chain, c) => {
    const placed = (chainModules[c] as number[]).filter((i) => i >= 0);
    if (!chain.site) return;
    const end = placed.at(-1);
    const at = end === undefined ? undefined : marks(end, 'S')[0];
    if (end === undefined || !at || placed.length !== chain.modules.length) {
      problems.push(
        `site ${chain.site.index} (${chain.site.discovery}) beside slot ${chain.slot} has no place (S)`,
      );
      return;
    }
    const posts = placed.flatMap((i) => marks(i, 'g'));
    sites.push({
      index: chain.site.index,
      discovery: chain.site.discovery,
      guard: chain.site.guard ?? null,
      slot: chain.slot,
      side: chain.side,
      depth: placed.length,
      at,
      post: posts.at(-1) ?? null,
      modules: placed,
    });
  });
  // A site's model blocks its footprint, so the Wayfarer stands at its edge, not sunk in it (SITE_BLOCK).
  const footprint = 2 * SITE_BLOCK + 1;
  for (const site of sites) standLandmark(cells, width, site.at, [footprint, footprint]);

  const startZ = N / 2;
  const map: WalkMap = {
    id: layout.id,
    width,
    height,
    start: { x: routeXAt(route, startZ), z: startZ },
    end: { ...(route.at(-1) as Vec2) },
    route,
    routeLengths,
    length: routeLengths.at(-1) as number,
    cells,
    modules,
    slots: layout.slots.map((p, i) => ({ role: p.module.role, module: slotModules[i] as number, z: i * N })),
    sites,
    spawns,
    landmarks,
    boss: boss[0] ?? null,
    gate: gate[0] ?? null,
    sealed,
  };
  return { map, problems: [...problems, ...mapProblems(map, bodies)] };
}
