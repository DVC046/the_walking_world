# Worldgen: maps along a route

`packages/worldgen`: a map definition and its region's modules → one grid of cells along the colossus's route
(ADR 0012). The design is in docs/game/06-maps.md and docs/architecture/technical-design.md#the-map; this page is
what the code does now. Headless, deterministic, content passed in as arguments, modules picked by role and region,
never by id (ADR 0013).

## The WalkMap

`map.ts`. World units: a cell is 1 m, x east, z north, the south-west corner at (0, 0). It **is** game-core's
`SimMap` as it is (`id`, `width`, `height`, `start`, `route`; game-core's `walkmap.test.ts` checks the type and
starts a world on one), plus:

- `cells`: a `FLOOR` per cell (`ash`, `road`, `drift` open; `cliff`, `ruin`, `tree` block), row by row from the south:
  `floor(z) * width + floor(x)`. `floorAt` and `blockedAt` read it (cliff off the map). A spot's letter stands on ash.
- `route` from the south edge to the north edge, `routeLengths` (distance to each point), `length`, `end`;
  `routeAt(map, d)` gives the point `d` m along it, `routeXAt(route, z)` where it crosses a row.
- `start`: the Wayfarer's, on the route halfway up the start module (z 12). The colossus starts at `route[0]`.
- `modules` (id, role, kind, slot, column, mirrored, south-west corner), `slots` (south to north, their module and
  z), `moduleAt(map, x, z)`.
- `sites`: index in the map's `sites`, discovery, guard, slot, side, depth, the `S` cell's centre `at`, the guard's
  post `g` if marked, its modules.
- `spawns`: every `e` with its slot, column (0 the route's, + east, − west) and side of the route, for the director
  to pick by edge (docs/game/06-maps.md#edges-and-spawns). `landmarks` (`L`), `boss` (`B`), `gate` (`X`).
- `sealed`: the side doors that met nothing and were closed with cliff.

## Assembly

`assembleLayout(layout, bodies)` (`assemble.ts`) takes a `Layout`: route modules south to north (`slots`) and
`sides`, chains of side modules from the route outwards beside one slot, each as a `Placement` (a module, mirrored
or not; `orient.ts` reads cells, doors and route through it).

1. The grid is as wide as the deepest chain on each side plus the route's column, 24 m per module; every square
   without a module is cliff. Two modules in one square are a problem.
2. Each seam between neighbours (and the map's own east and west sides) is compared cell by cell: an open cell facing
   an empty square is a door that met nothing, sealed with cliff and listed in `sealed`; an open cell facing a closed
   cell of a module is a **mismatched door**, reported with the module's rows (from the north) or columns, and sealed.
   The map's south and north edges stay open where the route enters and leaves.
3. The modules' routes (flipped with their module) join into one polyline; a gap between two slots is reported.
4. Spots, sites and the start are collected; then the checks run.

`fixedLayout(map, modules)` (`layout.ts`) is the choice for now: the first module of each role in the map's region
by id; a site goes to the side the slot's module opens to (`either`: east first), as `depth − 1` canyons and an end
module (pocket and clearing in turn, site by site), mirrored on the west. `assembleMap({ map, modules, wayfarer,
colossus })` is the two together. The seeded choice by weight and coin replaces `fixedLayout` with M2.A6.

**Problems, never throws.** `{ map, problems }`: the map is null only when nothing could be built (no slots, a role
without a module); everything else comes with the map.

## Checks

`checks.ts`, for the `Bodies` passed in (the Wayfarer's `radius`, the colossus's `feet`):

- **The route** never crosses a blocked cell, and the colossus's **feet** (in its body's frame, facing along each
  segment) stay on open ground all along it, walked in 0.25 m steps; feet beyond the south and north edges are not
  checked. This is "the route clear for the colossus's width": its stance, foot by foot.
- **Reachability** (`reach.ts`, after evobloom's): a circle of the Wayfarer's radius flooded from its start over
  points a quarter of a cell apart. It must fit at the start, cover every site, cover the whole route, and cover every
  open cell (no open ground cut off).

Spawn distances, the walk out and back in 45 s, the Wake at the start and the sweep over thousands of seeds are
M3.A6's.

## Samples and printing

`causeway(region, modules, bodies)` (`samples.ts`): the Broken Causeway's shape (eight slots, a site one deep beside
slot 2 and one two deep beside slot 5) from the first modules, whatever the map data says. `printMap(map)`
(`print.ts`): the map in the legend, north at the top, the route as `+`, the start as `@`; the sample's print is a
snapshot (`__snapshots__/worldgen.test.ts.snap`).

## Tests

`worldgen.test.ts`: every route module (and its mirror) stacked on itself; every side door of every route module with
every end module, one and two deep; the sample (no problems, the route on open ground, sites, spots, the snapshot, the
same map whatever the modules' order); every map in the data (available ones without problems); a mismatched door, a
broken route, a route over a cliff, feet on a ruin, a walled-in site, a missing role, a site beside a closed slot.
`seeds.test.ts` (M2.B3): every map whose roles all have modules, from 100 seeded choices of its modules (any module of
a role, mirrored by a coin, sites on either side with any canyons and end), assembles with no problem; every role it
uses has two modules or more. The choice there stands in for the seeded `assembleMap` until M2.A6 replaces it.
