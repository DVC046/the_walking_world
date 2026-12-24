# The colossus

`packages/game-core/src/colossus/`: the colossus walking its route (M0.A4, ADR 0016). The design is in
docs/game/04-colossus.md; the step and the hash in simulation.md. Zones, supports, structures, footfall damage and the
stagger come with M1.A5.

## The path

`path.ts`. `createWorld` builds `world.colossusPath` from the map's route: the polyline with every bend rounded into an
arc of radius walking speed ÷ turn rate (1.2 m/s ÷ 12°/s ≈ 5.73 m for the Last Pilgrim), so it turns at its turn rate
when it walks at full speed. A bend whose arc would need more than half a segment beside it gets a tighter arc (it
turns faster there). The path is a little shorter than the route (the sample causeway: 192.77 m for 192.85 m) and stays
close to it (≈ 0.44 m inside a 45° bend).

The pose is a function of the distance walked alone: `poseAt(path, d)` gives place and heading (radians from north
towards east); before the start and past the end it goes on straight. `placeAt(pose, x, z)` puts a point of the body
(x right, z front) in the world. Lines move by exact unit vectors; headings carry `datan2`'s error (≈ 1e-5 rad), arcs a
few hundredths of a millimetre at their ends. `distanceToRoute(route, x, z)` measures how far a point is from the route.

Worldgen's check (worldgen.md#checks) places the feet on each segment's heading, not on the arcs; on every seed the feet
on the rounded path are M3.A6's.

## The gait

`gait.ts`, keyed to the distance walked, never to time: the feet stand still when the body does.

- A **stride** is two steps: 2 × `stepLength` (4.8 m). In a stride every foot lands once, in the data's order (hind
  left, fore left, hind right, fore right: a lateral sequence), a step apart for each left-right pair, so a footfall
  every half step (1.2 m, a second at walking speed).
- Each foot swings for 1/n of the stride (one foot in the air at a time) and stands the rest (¾ with four feet).
- Foot *i* lands at (i + ½)/n of each stride (`lastLanding`): at the start the first foot is in the air.
- A foot lands where it stands square under the body at the middle of its stance: its place in the body at
  `poseAt(landing + stance / 2)`. So it lands ahead of the hip and lifts behind it, and never slides.
- `placeFeet` sets `colossus.feet` from the distance: `x`, `z` where a foot stands (in the air: where it left the
  ground), `tx`, `tz` where it lands next, `air`. `swingAt(gait, i, d)` is a foot's place in its swing (0..1) for the
  client, which puts each foot where the simulation says.

## Walking

`walk.ts`, the `colossus` slot of the step (`walkColossus`):

1. **Speed.** Walking speed; `wake.waitSpeed` × it (half) while the Wayfarer is beyond `wake.far` (45 m) from its
   centre. It never stops in the open. The speed eases by walking speed ÷ `SPEED_EASE_STEPS` (60) a step. A world
   starts at walking speed (it walks in from the last map).
2. **Distance.** `distance += speed / 60`, at most the path's length; the pose follows.
3. **Feet.** `placeFeet`; each foot that landed this step emits a **`footfall`** (`x`, `z`: the foot; `subject`: its
   index in the data). Damage and knockback: M1.A5.
4. **The end.** At the path's end it stops (`arrived`, speed 0); a foot still in the air lands where it was going (with
   its footfall). The map ends once the Wayfarer stands within the Wake (`wake.radius`): **`map_ended`** at the
   colossus, once, and `world.ended`. M1.A6's objective takes the map's end over.

Waiting at a gate and stopping for a siege's obstacle come with their encounters (M3.A3, the Black Gate); broken legs
slowing it and a stagger stopping it with M1.A5.

## The feet as obstacles

Only the feet collide (ADR 0014); the body passes over everything. `standingFeet(world)` lists the standing feet as
circles of their data's radius; the movement system (simulation.md#movement) first takes the Wayfarer out from under a
foot that landed on it (`pushOut`: along the line from the foot's centre, at most 0.5 m a step, sliding on the cells,
never into a wall; pinned against a wall it stays partly under), then moves it with the other standing feet as walls it
slides round. A foot in the air blocks nothing. The Wayfarer is never hurt by a foot, only pushed.

## State and hash

`world.colossus`: `x`, `z`, `heading`, `distance` (along the path), `speed`, `arrived`, `feet` (in the data's order),
vitality and core energy (used from M1.A5), `zones` (integrity and `broken`, hit through the damage path: combat.md). `world.ended`.
All in the hash; `RULES_VERSION` 4.

## Tests

`path.test.ts`: a straight route is itself and goes on past its ends; a bend becomes an arc of the radius (continuous,
no turn sharper than the circle, shorter, ≈ R(1 − cos θ/2) off the route); a short segment gets a tighter arc.
`walk.test.ts`: on the sample causeway with the game's colossus (the Wayfarer kept beside it) it arrives in ⌈length ÷
speed⌉ steps (± 1), its centre within 1 m of the route, no foot (standing or its target) on a blocked cell, footfalls in
the data's order a half step apart, one `map_ended`, and it walks no further. On the test strip with a 12 m leash: half
speed when far, never zero, full speed when the Wayfarer comes; at the end it waits for the Wayfarer before
`map_ended`. A restless Wayfarer about the feet never enters a standing foot or a wall and is pushed out from under
landing feet. One foot in the air at most; a standing foot never moves.
