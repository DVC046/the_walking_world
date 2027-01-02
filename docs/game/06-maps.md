# 06 · Maps

A journey is a sequence of **maps**; each map is a strip of land the colossus crosses from south to north along its
**route**, assembled by seed from hand-made **modules** (ADR 0012). Authored pieces, controlled variation: no open
world, no endless procedural land.

## Modules

A module is a 24 × 24 m square of 1 m cells (`modules/*.json`, `MODULE_SIZE`).

- **Route modules** carry the way: doors **n** and **s** (the eight road cells 8–15 of the edge), the `route` as a
  polyline of cell coordinates from the s edge (y 24) to the n edge (y 0), and optionally side doors **e** and **w**
  (cells 10–13). Roles: `start`, `road`, `bend`, `narrows`, `arena`, `obstacle` (a siege's blocked way), `gate`;
  `plain` (open ash from side to side), `split` (the way parts round a rock or ruin and closes again), `switchback`
  (the road swings across the whole module), `grove` (dead trees), `court` (sunken walled yards).
- A **wide door** (`wide: ["n", "s"]`) lets a route module's edge open beyond the road's eight cells (never the
  corners): two wide doors that meet make one broad ground; where one meets a narrow module the rest is closed with
  cliff. So every route module joins every other.
- **Side modules** hold the sites: a `canyon` passes through (doors e and w, no site); a `pocket` or `clearing` ends
  (one side door) and marks one site `S`. Side modules are mirrored to fit either side.

The route never crosses a blocked cell (checked by walking it); the colossus's feet stay on open ground near it.

## The legend

| Cell | Meaning |
| ---- | ------- |
| `.` | Ash: open ground |
| `=` | The builders' road: open ground, drawn as paving |
| `~` | Ash drift: open, the Wayfarer and the Hollow move at 70 % |
| `#` | Cliff or rock: blocks everything; drawn 3 m high |
| `w` | Ruin: blocks movement, not sight; drawn as a broken wall along two ruin cells, a broken pillar on one alone |
| `t` | A dead tree: blocks movement, not sight; the only trees on a map are the ones its modules place |
| `S` | A site's place (side modules) |
| `e` | A spawn spot: where groups enter from |
| `g` | A guard's post (the site's guard waits here) |
| `L` | A landmark's anchor (a statue, a tower): its footprint (the map's `landmarkSize`) blocks; keep it clear of the colossus's feet |
| `B` | The boss's arena centre |
| `X` | The gate (one, in a gate module): the Black Gate (16 m) stands across the route at this row, its towers on the cliff of cells 4–7 and 16–19 for two rows either side, its opening the road |

## Maps

A map (`maps/*.json`) names its **slots** (route roles from south to north), its **sites** (beside which slot, which
side or `either`, at which depth of side modules, which discovery, which guard), its **encounter**, its **sky** (`amber`,
`dusk`, `gate`, `ashfall`, `night`, `dawn`: the light and the fog's tint, 11-art-direction.md#camera-and-light) and its **landmark**, a prop that
stands on every `L` anchor of its modules (01-world.md#landmarks).

| Map | Slots | Sites | Encounter | Sky, landmark |
| --- | ----- | ----- | --------- | ------------- |
| Broken Causeway | start, road, road, narrows, road, bend, arena, road (8, ≈ 195 m) | shrine (slot 2, depth 1), workshop (slot 5, depth 2) | `causeway_crossing` (pursuit) | amber, `broken_aqueduct` |
| Hollow Ravine | start, road, narrows, obstacle, road, arena, road, narrows, road (9) | shrine (1, 1), **hidden workshop** (4, depth 3, the Stalker), settlement (6, 2) | `ravine_siege` (siege) | dusk, `fallen_statue` |
| The Black Gate | start, road, bend, road, arena, gate (6) | workshop (2, 1) | `the_black_gate` (boss) | gate, `fallen_statue` |
| The Pale Drifts | start, plain, plain, split, plain, plain, split, plain (8) | settlement (2, 1), shrine (5, 2) | `drifts_ambush` (ambush) | ashfall, `broken_aqueduct` |
| The Cinder Wood | start, grove, grove, bend, grove, grove, split, grove (8) | shrine (1, 1), workshop (4, 2, the Stalker), settlement (6, 2) | `wood_watch` (exploration) | night, `fallen_statue` |
| The Sunken Court | start, switchback, court, split, court, switchback, obstacle, court (8) | workshop (2, 1), shrine (4, 2) | `court_siege` (siege) | dawn, `fallen_statue` |

The first three are the first expedition; the last three are met on the second (10-journey.md#sessions).

`available: false` keeps a map out of play until its modules exist (the references test checks the rest).

## Assembly

`assembleMap({ map, modules, seed })` (`packages/worldgen`, docs/systems/worldgen.md#assembly):

1. For each slot, pick a route module of that role in the map's region by weight from `rng.fork('module:<i>')`, among those
   the map has used least, so nothing repeats before the role's others have come;
   mirror it east–west by a coin (a mirrored route is mirrored too).
2. For each site, pick the side (`either` by coin; a route module without a door there flips it or picks another
   module), chain `depth − 1` canyons and a pocket or clearing by weight, mirrored to face the route.
3. Join the route's polylines into one; seal unmatched side doors with cliff.
4. **Check** (problems, not throws): every site reachable by the Wayfarer's radius from the route; the walk from the
   route to each site and back takes at most 45 s at the Wayfarer's speed; no guard's post and no boss arena within
   14 m of the Wayfarer's start, which lies in the colossus's Wake (spawn spots may be nearer: the director never uses
   one within 14 m of the Wayfarer; each side has one farther in the first two slots); the route open for its length. A failed map retries with the next sub-seed (up to 32), then a fixed
   layout. Thousands of seeds are tested (M3.A6).

The result is a `WalkMap` (docs/systems/worldgen.md): the cell grid (24 m wide plus side modules, ≈ 200 m long), the route, spawn spots by
module, the sites with their guards, landmarks, the module of every cell. The client draws it with instances; the
simulation collides against it.

## Edges and spawns

An encounter's group comes from an **edge** relative to the colossus (`ahead`, `behind`, `left`, `right`, `sides`,
`any`): the director picks the spawn spots in the modules on that side, at least 14 m from the Wayfarer and outside the
camera's view where possible, and the group enters from there (07-fairness.md).

## Making a module

Draw it in the 24 strings, keep the doors' cells open and every other edge cell blocked, give a route module its route,
put spawn spots near its outer edges (two or more), and check it with `pnpm content:validate`. Make it readable from the
camera's angle: cliffs on the far sides, nothing tall on the camera's side of the road (11-art-direction.md#camera): the
camera looks from the south-west, so trees (4 m) stand east of the road and the west keeps low walls and pillars. Lanes
read at a glance: dressing stays at least a cell off the road, so the colossus's feet and the route stay clear, and
no gap between two blockers, straight or staggered, is one cell wide (two Hollow jam in it: `wedged.slow.test.ts`),
each module keeps an open patch of ash some 6 m across for a group and a few walls, pillars or trees to fight round. Every
role a map uses has two modules or more, so a map does not repeat itself (`packages/worldgen/src/seeds.test.ts`;
`assets/module.test.ts` draws them).
