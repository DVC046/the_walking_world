# Worldgen: maps along a route

`packages/worldgen`: a map definition and its region's modules → one grid of cells along the colossus's route
(ADR 0012). The design is in docs/game/06-maps.md and docs/architecture/technical-design.md#the-map; this page is
what the code does now. Headless, deterministic, content passed in as arguments, modules picked by role and region,
never by id (ADR 0013).

## The WalkMap

`map.ts`. World units: a cell is 1 m, x east, z north, the south-west corner at (0, 0). It **is** game-core's
`SimMap` as it is (`id`, `width`, `height`, `start`, `route`; game-core's `walkmap.test.ts` checks the type and
starts a world on one), plus:

- `cells`: a `FLOOR` per cell (`ash`, `road`, `drift` open; `cliff`, `ruin`, `tree` and `prop`, a landmark's footprint, block), row by row from the south:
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
   A **wide door**'s cells beyond the road (`MapModule.wide`) that face something narrower, or the map's south or north
   end, are closed with cliff silently: no mismatch. The ends stay open where the route enters and leaves.
3. The modules' routes (flipped with their module) join into one polyline; a gap between two slots is reported.
4. Spots, sites and the start are collected, the landmark's and the sites' footprints block (below); then the checks run.

**By seed** (`seeded.ts`): `assembleMap({ map, modules, seed, wayfarer, colossus })` draws from
`new Rng(seed).fork('map:<id>').fork('try:<t>')`, over the region's modules of weight above 0 sorted by id (the same
seed gives the same map whatever order they come in):

- each slot: a module of its role by weight from `fork('module:<slot>')`, among those this map has used least, plain or
  mirrored by a coin;
- each site, from `fork('site:<index>')`: its side (`either` by a coin, the other side if the slot opens only that
  one); a slot with no door there is flipped, or another module of its role that opens one is taken, unless an earlier
  site already holds that slot; then `depth − 1` canyons (open towards the route and outwards) and a pocket or
  clearing by weight, each facing the route, mirrored by a coin where both ways fit.

The layout is assembled and checked; any problem rejects the try and the next fork is drawn, up to `MAP_TRIES` (32),
then the fixed layout. The result says how: `tries` (0 without a seed, 1 at the first try), `fixed` (the fixed layout
was built) and `retried` (why each rejected try failed).

**The fixed layout** (`fixedLayout`, `layout.ts`), without a seed (the samples, the golden runs, `?play=<map>` for
now) or after every try failed: the first module of each role in the region by id; a site on the side the slot's
module opens to (`either`: east first), as `depth − 1` canyons and an end module (pocket and clearing in turn, site
by site), mirrored on the west.

**Problems, never throws.** `{ map, problems }`: the map is null only when nothing could be built (no slots, a role
without a module); everything else comes with the map.

## Landmarks

The map's landmark (`MapDef.landmark`, a prop) stands on every `L` anchor, its length along the route as the client
lays it. `MapDef.landmarkSize` is its footprint, along the route and across (its model's size along x and z;
`assets/module.test.ts` holds them equal): the open cells whose centres it covers become `prop` (drawn as ash under
the model, blocking like a wall). The aqueduct (7 × 2 m) blocks a line of 7 cells, the fallen statue (3.4 m) 3 × 3. A
layout without a size (the samples) blocks nothing. Anchors stand clear of the colossus's feet: `marches_bend_a`'s is
four cells off the road. `MapDef.gate` names the structure the client stands at the `X` (boss-screen.md#the-gate);
its doorway is open ground, so worldgen needs nothing of it.

## Sites

A site's model stands on its `S` cell: that cell and the eight round it (`SITE_BLOCK`, units.ts) become `prop`, a
3 m square, so the Wayfarer stands at its edge, 1.9 m from the centre, within `INTERACT_RADIUS` (2.5 m), never sunk in
the shrine's platform (M5.B2). A module keeps those eight cells plain ash (`moduleProblems`): no guard post or wall
under the model. The workshop (6 × 5 m) and the camp (8 × 8 m) reach past the square (debt [M8]).

## Checks

`checks.ts`, for the `Bodies` passed in (the Wayfarer's `radius`, the colossus's `feet`):

- **The route** never crosses a blocked cell, and the colossus's **feet** (in its body's frame, facing along each
  segment) stay on open ground all along it, walked in 0.25 m steps; feet beyond the south and north edges are not
  checked. This is "the route clear for the colossus's width": its stance, foot by foot.
- **Reachability** (`reach.ts`, after evobloom's): a circle of the Wayfarer's radius flooded from its start over
  points a quarter of a cell apart. It must fit at the start, stand within 2 m of every site's centre (the reach less half a metre: one
  of the four cells two out from its own), cover the whole route, and cover every open cell (no open ground cut off).
- **Every site can be left** (`returnProblems`, `siteWalks`): the shortest walk from the route to within 2 m of each
  site, over the cells the Wayfarer stands on (diagonals at 1.5 m), out and back in at most `MAX_SITE_RETURN` (45 s) at its speed.
  The Ravine's far workshop is the longest, ≈ 80 m out.
- **The start is safe** (`startProblems`): no guard's post (`g`) and no boss arena (`B`) within
  `MIN_SPAWN_DISTANCE` (14 m) of the Wayfarer's start; the Wayfarer starts inside the colossus's Wake
  (`wakeProblems`, 12 m from where it enters).
- **The first groups can come** (`spawnProblems`, a whole map with spawn spots): on each side of the route a spawn
  spot in the first two slots lies 14 m or more from the start. The start module's own spots lie nearer (all of a
  24 m module is within 17 m of its middle): the director never uses one within 14 m of the Wayfarer
  (docs/systems/hollow.md), and the scripted runs prove it (M3.A6).

The feet on the path the colossus really walks (bends rounded) are game-core's `fairness.slow.test.ts`.

## Samples and printing

`causeway(region, modules, bodies)` (`samples.ts`): the Broken Causeway's shape (eight slots, a site one deep beside
slot 2 and one two deep beside slot 5) from the first modules, whatever the map data says. `printMap(map)`
(`print.ts`): the map in the legend, north at the top, the route as `+`, the start as `@`; the sample's print is a
snapshot (`__snapshots__/worldgen.test.ts.snap`).

## Tests

`worldgen.test.ts`: every route module (and its mirror) stacked on itself; every pair of route modules joined; wide
doors met, sealed and at the ends; every side door of every route module with
every end module, one and two deep; the sample (no problems, the route on open ground, sites, spots, the snapshot, the
same map whatever the modules' order, the start safe and a guard or boss near it named); every map in the data
(available ones without problems); a mismatched door, a broken route, a route over a cliff, feet on a ruin, a
walled-in site, a missing role, a site beside a closed slot. `seeds.test.ts` (M2.B3, M2.A6): every map whose roles all
have modules assembles from 100 seeds with no problem **at the first try** (a retry there means a module that does not
join); every role it uses has two modules or more; the same seed gives the same map whatever the modules' order; 20
seeds vary the modules, the mirroring and the sites' sides; no module repeats before its role's others have come; three seeds of the Causeway print as in
`__snapshots__/seeds.test.ts.snap`; a seed whose every try fails falls back to the fixed layout and reports the 32
tries; no seed builds the fixed layout. `fairness.slow.test.ts` (M3.A6): 5,000 seeds of each such map pass every check
without the fallback, at most 1 % of them after a retry (docs/systems/testing.md#the-slow-tier).
