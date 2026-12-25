# The colossus

`packages/game-core/src/colossus/`: the colossus walking its route (M0.A4, ADR 0016) and fighting (M1.A5: `combat/`,
`supports/`). The design is in docs/game/04-colossus.md; the step and the hash in simulation.md. Structures: M4; the
Resonance Pulse below (M4.A4); the colossus falling at no vitality and the map's end: journey.md#the-end-of-a-map.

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

Worldgen's check (worldgen.md#checks) places the feet on each segment's heading, not on the arcs; `pathFor(route, def)`
builds the path a colossus walks, and game-core's `fairness.slow.test.ts` plants every foot on it over 5,000 seeds of
each map: none on a blocked cell.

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

1. **Speed.** Walking speed; `wake.waitSpeed` × it (half) while the Wayfarer is far or lost (beyond `wake.far`, 45 m,
   from its centre: the band, exploration.md); × `walkScale` (its body: each broken zone's `slow`, the legs' 0.6; 0 in a stagger, which stops it at once).
   It never stops in the open but for a stagger. The speed eases by walking speed ÷ `SPEED_EASE_STEPS` (60) a step. A
   world starts at walking speed (it walks in from the last map).
2. **Distance.** `distance += speed / 60`, at most the path's length (or a siege's stand while its obstacle lies
   ahead: journey.md#the-siege, or a boss's arena while the boss lives: journey.md#the-boss); the pose follows.
3. **Feet.** `placeFeet`; each foot that landed this step emits a **`footfall`** (`x`, `z`: the foot; `subject`: its
   index in the data), and strikes (`footfallStrike`, below).
4. **The end.** At the path's end it stops (`arrived`, speed 0); a foot still in the air lands where it was going (with
   its footfall), and walks no more. The objective ends the map once the Wayfarer stands within the Wake
   (journey.md#the-end-of-a-map).

Standing at the Black Gate's arena until the Maw falls: journey.md#the-boss; stopping for a siege's obstacle:
journey.md#the-siege.

## The feet as obstacles

Only the feet collide (ADR 0014); the body passes over everything. `standingFeet(world)` lists the standing feet as
circles of their data's radius; the movement system (simulation.md#movement) first takes the Wayfarer out from under a
foot that landed on it (`pushOut`: along the line from the foot's centre, at most 0.5 m a step, sliding on the cells,
never into a wall; pinned against a wall it stays partly under), then moves it with the other standing feet as walls it
slides round. A foot in the air blocks nothing. The Wayfarer is never hurt by a foot, only pushed.

## Combat

`combat/`, the `colossus` slot after the walk (`runColossus`: `walkColossus`, then `runColossusCombat`).

- **Its blows** (`strikeBlow`): every Hollow any part of which lies in the shape takes the damage through the damage path
  (`hitTarget`, its armour; `hit` with the data's id as `ref`), a shove of `knockDistance(knockback, mass)` away from the
  shape's centre (a sweep: one way, outward), a **stun** (`hollow.stunUntil`: it stands and starts nothing) and, when
  the blow `interrupts`, its warning cancelled (a breaker's maul among them; one already struck rests on). The Wayfarer
  in the shape (its radius counts) is only pushed (`pushWayfarer`), never hurt, and not at all while an invulnerable
  dash runs (`dashShields`).
- **Footfalls** (`footfallStrike`): the data's `footfall` (25 damage, 2 m knockback, 2.2 m) round the landing foot.
- **Hits** (`hitColossus`, combat.md): armour, then vitality and the zone; `hurtAt` is the step. A blow's `stability`
  (a breaker's maul) wears `stability`; at 0 it **staggers** (`staggered`, `amount` its `staggerSteps`) through
  `staggerUntil`: it stands, every support is forbidden and a wind-up under way stops; blows wear nothing more. The step
  after, stability refills.
- **A broken zone** costs what its data's `broken` says (`combat/state.ts`, by kind): `slow` scales the walk, `no_support`
  forbids the supports of that action (the arms: no slam, `forbids`), `no_structures` stops the structures
  (`structuresStopped`, for M4's turrets).
- **Quiet** (`QUIET_STEPS`, 300, after the last hurt): vitality recovers at `recovery` (4) a second and every zone mends
  `MEND_PER_SECOND` (2); a broken zone works again once whole. Core energy comes back at `coreEnergy.regen` (1.5) a
  second always, up to its max. Mending at a safe transition: the journey (M3).

## Supports

`supports/`: each support of the colossus's data (`world.supports`, in order; `createWorld` throws on one missing from
the content) is a machine: idle → **wind-up** (`support_charged` at its shape's place: `subject` its index, `amount` the
steps to the strike, `ref`, `shape`, fixed now and shown on the ground) → **strike** (`support_fired`: `amount` the
bodies hit) → **rest** (`cooldown` from the strike). The energy is paid when the wind-up starts; a stagger, or its zone
breaking, stops a wind-up (no refund). A support starts when it is idle, rested, its action allowed and the energy is
there; one at a time each.

- **The mark** (`trigger.kind` `mark`): in the step the Guardian's Mark is placed (`skills.markAt`), the first
  mark-triggered support starts on the mark's place and strikes at the mark's `answerAt` (45 steps inside the Wake, 90
  outside), never sooner than its own `windup`. When it cannot (no energy, a broken arm, a stagger, busy), or nothing
  answers marks, the mark fails: half its rest comes back (`refundCooldown`, `MARK_REFUND`) and `support_failed` at the
  mark (`subject` the support or −1, `ref`); a wind-up stopped later fails the same way. **Groundbreaker** (`slam`): a
  circle of its `radius` (4 m), 120 damage, 3 m knockback, a 60-step stun, interrupts.
- **At a zone** (`zone_attacked`): at least `count` Hollow going for that zone and at it (`attackersAt`: within
  `ZONE_REACH`, 1.5 m, of a foot's edge for the legs; of the body's reach for the rest). **The Defensive Sweep** (`sweep`):
  a strip of its `length` × `width` (9 × 3 m) along the body on the side with more of them (a tie: the left), its inner
  edge on the feet's mean line, 60 damage, 4 m outward.
- **A crowd** (`crowd`): at least `count` Hollow within `radius` of its centre (no MVP support uses it).
- **The Wayfarer low** (`wayfarer_low`, M4.A4, `supports/pulse.ts`): standing inside the Wake (`wakeBand`) below `below`
  of its health (`wayfarerLow`). **The Resonance Pulse** (`pulse`): a circle of its `radius` (12 m) round the centre,
  40 damage, 2 m outward (the Wayfarer never shoved: `sparesWayfarer`), and a standing Wayfarer in it healed `heal` (30,
  up to its health; `healInPulse`). **The lift is its wave:** at a fall the objective pays (journey.md#the-end-of-a-map),
  `chargeLift` winds the pulse up for `LIFT_STEPS` round the centre, no energy of its own, whatever its rest, taking
  over a wind-up of its own; it strikes as the lift lands and rests after. A stagger or a silencing zone stops the wave,
  never the lift; a colossus without a pulse lifts without one. A slam not from the mark falls on its centre.

## Structures

`structures/` (M4.A3), after the supports: each `structure` effect of the upgrades held (`world.upgrades`, in order)
stands on the next of its `structureSockets` (none past them); a turret on socket k of n waits ⌊k·every/n⌋ steps first,
so two alternate. A turret rested (`every`) fires at a live Hollow within its `range` of the colossus's centre (to the
body's edge): the nearest going for the colossus (`aim`), else the nearest; a tie, the lower slot (`structure_fired` at
the centre: `subject` the turret, `amount` the body's slot, `ref`). Its shot flies from the centre at `speed` after the
body (its slot and `serial`) and hits on arrival through the damage path (`hit`, `ref` the structure); a shot whose
body fell, or after `MAX_FLIGHT` (180) steps, is gone. A broken zone saying `no_structures` (the back) silences them;
shots in flight still land.

## State and hash

`world.colossus`: `x`, `z`, `heading`, `distance` (along the path), `speed`, `arrived`, `feet` (in the data's order),
`vitality`, `energy`, `zones` (integrity and `broken`, hit through the damage path: combat.md), `stability`,
`staggerUntil` (−1: none), `hurtAt` (−1: never). `world.supports` (per support: `cooldown`, `windup`, `shape`, its shove,
the `mark` it answers, `fired`). `world.structures` (`list`: `def`, `socket`, `cooldown`, `fired`; `shots`; hashed only
while one stands). `world.siege` (`stopAt`, −1: none; `stage`, `struck`, `work`). `world.ended`. All in
the hash; `RULES_VERSION` 15.

## Tests

`path.test.ts`: a straight route is itself and goes on past its ends; a bend becomes an arc of the radius (continuous,
no turn sharper than the circle, shorter, ≈ R(1 − cos θ/2) off the route); a short segment gets a tighter arc.
`walk.test.ts`: on the sample causeway with the game's colossus (the Wayfarer kept beside it) it arrives in ⌈length ÷
speed⌉ steps (± 1), its centre within 1 m of the route, no foot (standing or its target) on a blocked cell, footfalls in
the data's order a half step apart, one `map_ended`, and it walks no further. On the test strip with a 12 m leash: half
speed when far, never zero, full speed when the Wayfarer comes; at the end it waits for the Wayfarer before
`map_ended`. A restless Wayfarer about the feet never enters a standing foot or a wall; feet land on it and it never
stays under one more than 4 steps. One foot in the air at most; a standing foot never moves.
`combat/combat.test.ts`: a footfall strikes the Hollow round the landing foot (not beyond) and pushes the Wayfarer
without hurting it, never through an invulnerable dash; a stagger at exactly the threshold stops the walk and a mark's
answer, then refills; broken legs walk at 0.6; quiet brings vitality, integrity (a mended zone works again) and energy
back. `supports/supports.test.ts`: Groundbreaker's energy at the mark, its strike at `answerAt` on the marked circle
(damage, stun, shove, the Wayfarer pushed not hurt), a stunned body held, a maul under way interrupted, the failure
without energy (half the rest back), a broken arm forbidding it before and during the wind-up; the sweep on the side with
three at the legs (shape, energy, wind-up, the three hit, its rest), none for two, waiting for its energy; equal hashes
for a run of marks against waves. `supports/pulse.test.ts`: the pulse for a Wayfarer low in the Wake (its energy, the
wave round the centre, the strike after its wind-up, the Hollow burnt and shoved, the Wayfarer healed and not moved, its
rest), none at the share, outside the Wake, without the energy or while resting; a fall winding it up for the lift
whatever its rest, only the lift's energy paid, the wave as the lift lands beside the colossus; a lift beside it with
no pulse; equal hashes. `structures/structures.test.ts`: the sockets, the target rule, the rate
(the twin alternating), a shot's hit or loss, the broken back, equal hashes.
