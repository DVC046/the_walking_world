// The world a journey crosses (docs/game/06-maps.md, docs/game/10-journey.md): encounters, map modules and
// their legend, maps, regions and journeys.
import { z } from 'zod';
import { ContentId, TextKey } from './common';
import { MODULE_SIZE, named, SITE_BLOCK, share, steps } from './units';

// ── Encounters, maps, modules, regions, journeys ────────────────────────────────────────────────

/** Where a group comes from, relative to the colossus's way (docs/game/10-journey.md#encounters). */
export const Edge = z.enum(['ahead', 'behind', 'left', 'right', 'sides', 'any']);

/** A map's script: what happens as the colossus walks (docs/game/10-journey.md#encounters). */
export const Encounter = z
  .object({
    $schema: z.string().optional(),
    ...named,
    variation: z.enum(['ambush', 'siege', 'pursuit', 'exploration', 'boss', 'rescue', 'ritual', 'hunt']),
    /** The most Hollow alive at once. */
    cap: z.number().int().min(1).max(160),
    /**
     * A siege's obstacle (docs/game/10-journey.md#the-siege): at the map's `obstacle` slot the colossus stops and
     * strikes it every `every` steps; the last of its `strikes` breaks it and the colossus walks on. None: it walks through.
     */
    obstacle: z
      .object({ every: steps.min(1), strikes: z.number().int().min(1).max(60) })
      .strict()
      .optional(),
    phases: z
      .array(
        z
          .object({
            /** The share of the route walked when the phase starts. */
            at: share,
            kind: z.enum(['quiet', 'wave', 'elite', 'boss', 'objective']),
            groups: z
              .array(
                z
                  .object({
                    enemy: ContentId,
                    count: z.number().int().min(1).max(60),
                    edge: Edge,
                    /** Repeat the group every this many steps until the next phase. */
                    every: steps.optional(),
                  })
                  .strict(),
              )
              .default([]),
            /** A short line on screen when the phase begins. */
            message: TextKey.optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict()
  .refine((e) => e.phases.every((p, i) => i === 0 || p.at > (e.phases[i - 1]?.at ?? 0)), {
    message: 'phases rise along the route',
    path: ['phases'],
  });
export type Encounter = z.infer<typeof Encounter>;

/** The role a module plays (docs/game/06-maps.md#modules). Route modules carry the way; side modules hold sites. */
export const RouteRole = z.enum([
  'start',
  'road',
  'bend',
  'narrows',
  'arena',
  'obstacle',
  'gate',
  'plain',
  'split',
  'switchback',
  'grove',
  'court',
]);
export const SideRole = z.enum(['pocket', 'canyon', 'clearing']);

export const Door = z.enum(['n', 'e', 's', 'w']);
export type Door = z.infer<typeof Door>;

/**
 * The cell legend (docs/game/06-maps.md#the-legend). `#`, `w` and `t` block; every other cell is open ground, and a
 * letter marks a spot on it.
 */
export const CELL_LEGEND = {
  '.': 'ash',
  '=': 'road',
  '~': 'drift',
  '#': 'cliff',
  w: 'ruin',
  t: 'tree',
  S: 'site',
  e: 'spawn',
  g: 'guard',
  L: 'landmark',
  B: 'boss',
  X: 'gate',
} as const;
export type CellMark = keyof typeof CELL_LEGEND;

/** The cells of a door: the road's eight in the middle of n and s; four in the middle of e and w. */
export const DOOR_SPAN: Record<Door, readonly number[]> = {
  n: [8, 9, 10, 11, 12, 13, 14, 15],
  s: [8, 9, 10, 11, 12, 13, 14, 15],
  e: [10, 11, 12, 13],
  w: [10, 11, 12, 13],
};

/** A hand-made square of a map; the generator joins them at their doors (ADR 0012). */
export const MapModule = z
  .object({
    $schema: z.string().optional(),
    id: ContentId,
    region: ContentId,
    kind: z.enum(['route', 'side']),
    role: z.union([RouteRole, SideRole]),
    weight: z.number().min(0).max(10).default(1),
    doors: z.array(Door).min(1),
    /**
     * Route modules: of its n and s doors, those open beyond the road's eight cells, as far as the corners. Two wide
     * doors make one ground; what a wide door does not meet is closed with cliff (docs/game/06-maps.md#modules).
     */
    wide: z.array(z.enum(['n', 's'])).optional(),
    cells: z.array(z.string()).length(MODULE_SIZE),
    /** Route modules: the colossus's way through, as cell centres from the s door to the n door. */
    route: z
      .array(z.tuple([z.number().min(0).max(MODULE_SIZE), z.number().min(0).max(MODULE_SIZE)]))
      .optional(),
  })
  .strict();
export type MapModule = z.infer<typeof MapModule>;

/** What a module breaks beyond its schema: the size, the legend, closed edges, open doors, the route. */
export function moduleProblems(m: MapModule): string[] {
  const problems: string[] = [];
  const legend = new Set(Object.keys(CELL_LEGEND));
  m.cells.forEach((row, y) => {
    if (row.length !== MODULE_SIZE) problems.push(`row ${y} has ${row.length} cells, not ${MODULE_SIZE}`);
    for (const ch of row) if (!legend.has(ch)) problems.push(`row ${y} has "${ch}", not in the legend`);
  });
  if (problems.length) return problems;
  const at = (x: number, y: number) => m.cells[y]?.[x] ?? '#';
  const blocks = (c: string) => c === '#' || c === 'w' || c === 't';
  const last = MODULE_SIZE - 1;
  const edges: Record<Door, (i: number) => string> = {
    n: (i) => at(i, 0),
    s: (i) => at(i, last),
    w: (i) => at(0, i),
    e: (i) => at(last, i),
  };
  const wide: readonly Door[] = m.wide ?? [];
  if (wide.length && m.kind !== 'route') problems.push('only a route module opens wide');
  for (const door of wide) if (!m.doors.includes(door)) problems.push(`wide door ${door} is not a door`);
  for (const door of Door.options) {
    const open = m.doors.includes(door);
    for (let i = 0; i < MODULE_SIZE; i++) {
      const inDoor = DOOR_SPAN[door].includes(i);
      const cell = edges[door](i);
      if (open && inDoor && blocks(cell)) problems.push(`door ${door} is closed at ${i}`);
      const may = open && (inDoor || (wide.includes(door) && i > 0 && i < last));
      if (!may && !blocks(cell)) problems.push(`edge ${door} is open at ${i} outside a door`);
    }
  }
  const isRoute = m.kind === 'route';
  if (isRoute !== RouteRole.options.includes(m.role as never))
    problems.push(`role ${m.role} is not a ${m.kind} role`);
  if (isRoute && !(m.doors.includes('n') && m.doors.includes('s')))
    problems.push('a route module opens n and s');
  if (!isRoute && (m.doors.includes('n') || m.doors.includes('s')))
    problems.push('a side module opens only e or w');
  if (isRoute) {
    const route = m.route ?? [];
    if (route.length < 2) problems.push('a route module names its route');
    const [first, end] = [route[0], route.at(-1)];
    if (first && first[1] !== MODULE_SIZE) problems.push('the route starts on the s edge');
    if (end && end[1] !== 0) problems.push('the route ends on the n edge');
    // Walk the route in half-metre steps: every cell it crosses is open ground.
    const crossed = new Set<string>();
    for (let i = 1; i < route.length; i++) {
      const [ax, ay] = route[i - 1] as [number, number];
      const [bx, by] = route[i] as [number, number];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
      for (let s = 0; s <= n; s++) {
        const x = Math.min(last, Math.floor(ax + ((bx - ax) * s) / n));
        const y = Math.min(last, Math.floor(ay + ((by - ay) * s) / n));
        if (blocks(at(x, y))) crossed.add(`${x},${y}`);
      }
    }
    for (const cell of crossed) problems.push(`the route crosses a blocked cell at ${cell}`);
  } else if (m.route) problems.push('only a route module has a route');
  const count = (mark: string) => m.cells.join('').split(mark).length - 1;
  if (m.role === 'gate' && count('X') !== 1) problems.push('a gate module marks one gate (X)');
  if (m.role !== 'gate' && count('X') > 0) problems.push('only a gate module marks a gate (X)');
  if (!isRoute) {
    const through = m.role === 'canyon';
    const sides = m.doors.filter((d) => d === 'e' || d === 'w').length;
    if (through && (sides !== 2 || count('S') !== 0))
      problems.push('a canyon opens e and w and holds no site');
    if (!through && (sides !== 1 || count('S') !== 1))
      problems.push('a pocket or clearing opens one side and marks one site (S)');
    // The site's model blocks the cells round its mark (SITE_BLOCK): plain ash under it.
    m.cells.forEach((row, y) => {
      const x = row.indexOf('S');
      if (x < 0) return;
      for (let dy = -SITE_BLOCK; dy <= SITE_BLOCK; dy++)
        for (let dx = -SITE_BLOCK; dx <= SITE_BLOCK; dx++) {
          const c = at(x + dx, y + dy);
          if ((dx || dy) && c !== '.')
            problems.push(`the site's footprint at ${x + dx},${y + dy} holds "${c}", not ash`);
        }
    });
  }
  return problems;
}

/**
 * A map's light and air (docs/game/11-art-direction.md#camera-and-light): the amber of the open marches, the dusk
 * of the ravine, the darker red at the Black Gate; the pale air of falling ash, the night's blue, a clear dawn. The client holds each one's colours (rendering/materials/sky.ts).
 */
export const Sky = z.enum(['amber', 'dusk', 'gate', 'ashfall', 'night', 'dawn']);
export type Sky = z.infer<typeof Sky>;

/** A landmark's side on the ground, in m: within half a module. */
const footprint = z
  .number()
  .min(1)
  .max(MODULE_SIZE / 2);

/** One map of a journey (docs/game/06-maps.md#maps): route slots south to north, side sites, the script. */
export const MapDef = z
  .object({
    $schema: z.string().optional(),
    ...named,
    region: ContentId,
    /** Route roles from the south (where the colossus enters) to the north. */
    slots: z.array(RouteRole).min(2).max(16),
    /** Sites off the route: beside which slot, how far (side modules deep), what, and who guards it. */
    sites: z
      .array(
        z
          .object({
            slot: z.number().int().min(0).max(15),
            side: z.enum(['e', 'w', 'either']),
            depth: z.number().int().min(1).max(3),
            discovery: ContentId,
            guard: ContentId.optional(),
          })
          .strict(),
      )
      .default([]),
    encounter: ContentId,
    /** Its sky and the tint of its fog. */
    sky: Sky,
    /**
     * The prop seen from afar (docs/game/01-world.md#landmarks), a model of `assets/structure` or `assets/prop`: it stands on every
     * landmark anchor (`L`) of the map's modules.
     */
    landmark: ContentId,
    /**
     * The landmark's ground footprint in m, along the route and across it: its model's size along x and along z, as
     * the client turns it a quarter onto an anchor (`assets/module.test.ts` holds them equal). The cells whose centres
     * it covers block (docs/systems/worldgen.md#landmarks).
     */
    landmarkSize: z.tuple([footprint, footprint]),
    /**
     * The structure across the route at the map's gate (`X`), a model of `assets/structure` (card M3.C2): the client
     * turns it to face the colossus's approach and opens it as the boss falls; none: nothing stands there. Its doorway
     * is open ground, so the colossus's walk and the reach check need nothing of it.
     */
    gate: ContentId.optional(),
    /** A map whose modules are not all made yet is not offered (the references test checks the rest). */
    available: z.boolean(),
  })
  .strict()
  .refine((m) => m.slots[0] === 'start', { message: 'the first slot is the start', path: ['slots'] })
  .refine((m) => m.sites.every((s) => s.slot < m.slots.length), {
    message: 'a site sits beside a slot',
    path: ['sites'],
  });
export type MapDef = z.infer<typeof MapDef>;

/** A region of the Shattered Expanse (docs/game/01-world.md#regions). */
export const Region = z
  .object({
    $schema: z.string().optional(),
    ...named,
    chapter: z.number().int().min(1).max(5),
    /** Its defining look and challenge, in a line. */
    challenge: TextKey,
    available: z.boolean(),
  })
  .strict();
export type Region = z.infer<typeof Region>;

/** What the player chooses to play (docs/game/10-journey.md#sessions): a quick journey or an expedition. */
export const Journey = z
  .object({
    $schema: z.string().optional(),
    ...named,
    kind: z.enum(['quick', 'expedition', 'deep']),
    region: ContentId,
    maps: z.array(ContentId).min(1).max(8),
    /** Open from the start, or once a map has been reached in another journey. */
    unlock: z.union([z.literal('start'), z.object({ reached: ContentId }).strict()]),
  })
  .strict()
  .refine((j) => (j.kind === 'quick') === (j.maps.length === 1), {
    message: 'a quick journey is one map; longer ones more',
    path: ['maps'],
  });
export type Journey = z.infer<typeof Journey>;
