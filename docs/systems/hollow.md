# The Hollow and the director

`packages/game-core/src/hollow/` (the bodies) and `src/encounter/` (the script and where groups enter), M1.A4. The
design: docs/game/08-enemies.md (roles, targets, behaviours, attacks), docs/game/10-journey.md#encounters and
#the-director, docs/game/07-fairness.md. Attacks and the damage path they use: combat.md. Rules read roles, kinds and
behaviours from the data, never an id (ADR 0013).

## On the world

A `SimMap` may name its **`encounter`** (an id; none: no Hollow come) and carry **`spawns`** (`{ at }` places; worldgen's
`WalkMap.spawns` fit). `createWorld` takes the encounter from the content and its groups' enemies, in the order they are
first named (it throws on one missing). `world.hollow` holds the table and its caches; `world.encounter` the script under
way; `world.weapon` the blade (combat.md#the-weapon). The golden runs play the causeway with `causeway_crossing`
(simulation.md#golden-runs); the client's `/?play` names no encounter yet (M1.C1 renders the Hollow and adds it).

## The table

`hollow/table.ts`: one slot per body in typed arrays (`x`, `z`, `vx`, `vz`, `facing`, `radius`, `health`, `armour`,
`taken` (boss.md), `mass`, `priority`, `aim`, `sees`, `attack` with its `motion` (bite, charge, leap, spit, scream,
maul, ring) and `nextSpecial`,
`stunUntil` (the last step of a stun, −1: none), a shove's `kx`, `kz`, `knockSteps`, the post `postX`, `postZ` (where it
spawned), `rousedAt`, a scream's `haste` through `hasteUntil`, the `kind` index into `defs` and a `serial`), `capacity` slots (the encounter's cap). A slot keeps its index while its body lives (attacks name their owner
by it, the weapon its target); a body that falls frees it, and `addHollow` takes the lowest free slot, so nothing moves.
`count` is one past the highest slot in use: the weapon and the skills read the columns up to it and skip health 0. The
table is a `SkillTargets` (and so a `WeaponTargets`): `priority` is 1 for an elite or a boss, `shove(i, dx, dz)` spreads a
shove over `KNOCKBACK_STEPS`. `hashHollow` covers every slot in use, in order.

## The spatial hash

`hollow/grid.ts`: the bodies by 1 m buckets (`BUCKET`), refilled from the table when asked (no allocation), chained in
slot order; `bucketRange` gives the buckets a circle touches. Crowding and parting read neighbours from it, bounded by the
widest kind (`widestOf`); a refill clears only the buckets it filed, and a search narrows each row to its filed columns
(`rowFrom`, `rowTo`): the same bodies in the same order, the empty buckets skipped (M5.A6).

## The step

`runHollow` (the `hollow` slot, after the colossus): the fallen leave the table (`hollow_died` at their place, `subject`
the slot, `ref` the enemy; their attacks cancelled). Then each body:

- **A stun** (Groundbreaker's, colossus.md#combat) holds it where it stands through `stunUntil`: it starts nothing; a
  shove under way still carries it.
- **Its attack** holds it while it warns; a bite lunges its `lunge` along its line in the last `LUNGE_STEPS` (6) steps;
  a charge stands, then runs its line at its `speed` over the last `chargeRunSteps` (its length at its speed, never past
  the warning), so it reaches the end as it strikes; a leap stands, then flies to its circle's middle over the last
  `LEAP_STEPS` (12), landing as it strikes (against the Wayfarer if they still stand there).
- **Its aim**: a guard's or an `outsideWakeOnly` body's post first (below); else (08-enemies.md#targets) the Wayfarer within `aggro` (only outside the Wake for `outsideWakeOnly`), or
  always when it `prefer`s the Wayfarer; else the colossus. **A pursuer goes for the legs first**: within its `aggro`
  it turns on the Wayfarer only when they stand in its way (nearer than its goal at the foot, within 45° of the way to
  it). A Wayfarer that is down is never the aim. Its goal on the
  colossus: the nearest foot for the legs (no zone: the legs), under the body for the back or arms.
- **The charge** (the first `charge`), before the bite: when nothing of its own runs, `nextSpecial` has come and the goal
  is within `CHARGE_START` (90 %) of its `length` (the Wayfarer's centre, a foot's edge) and seen straight: a line of
  its length and width toward the goal (on the legs by the foot in it). Its rest is the warning's only; the charge's
  `cooldown` runs on `nextSpecial`, so it bites meanwhile.
- **The leap** (the first `leap`), at the Wayfarer only: when nothing of its own runs, `nextSpecial` has come, they
  stand beyond its bite (and `LEAP_MIN`, 3 m) and within `LEAP_START` (90 %) of its `range`, seen straight: a circle of
  its `radius` where they stand. It rests like the charge.
- **The scream** (the first `scream`, `hollow/ranged.ts`): when nothing of its own runs, `nextSpecial` has come, its goal
  is within its `aggro` and another body stands within its `radius`: its ring round itself, warned (hurting nobody). It
  rests like the charge. On the strike step, before any body steers (`runScreams`), every body whose centre the ring
  holds moves at `speed` × its own for `lasts` steps (`haste`, `hasteUntil`; the stronger haste wins, none is shortened).
- **The spit** (the first `spit`): when nothing of its own runs, the goal is within its `range`, seen straight and the
  projectiles' table has room: the landing circle where the goal stands (on the colossus its zone), and the projectile
  that carries it (combat.md#projectiles). It stands until the strike and rests its full `cooldown`.
- **The bite** (the first `bite` of its attacks; a boss's own: boss.md): when nothing of its own runs and
  the goal is within 90 % of `lunge + reach` (the Wayfarer's centre, a foot's edge), `planAttack` from where it stands
  at the goal; on the colossus the zone it attacks (the legs by the foot in the shape). It keeps its `aim` (the sweep
  counts the legs' attackers by it).
- **Chase**: straight at the goal when it sees it (`seesStraight`: no blocked cell under the line or its edges within
  `SIGHT`, 16 m; looked again every `LOOK_EVERY` (8) steps, each body on its own step, and when its aim changes;
  closer than `NEAR`, 0.9 m, always straight), else down a flow field (`hollow/flow.ts`: costs 2 straight, 3 diagonal from
  every open cell to the target's, never cutting a blocked corner, filled again only when the target stands in another
  cell; filled lazily, a bucket per cost, each cell settled once and only as far as a reader asks (`flowAt`,
  `flowAwayAt`), from each cell's ways made once per map (M5.A6); one toward the Wayfarer, one toward the colossus, one per withdrawing body toward its post), else straight.
- **Swarm**: the chase, and kin keep `spacing` apart: the push from every kin closer than both radii and the spacing
  (`SEPARATION` 1.6 against a pull of 1) turns the crowd round its goal, so a swarm surrounds. Any behaviour keeps at
  least `MIN_SPACING` (0.15 m). `burrow` is chased until its card; `flank` is in the schema only (dropped from the
  Ravager: nothing read it).
- **Keep distance** (`keep_distance`, `hollow/ranged.ts`): hunting, it closes in beyond `max`, backs
  off nearer than `min` (up the flow field with a wall behind: `flowAwayAt`), stands between, easing over the last
  0.5 m (`keepPull`); it faces its goal.
- It slows within 0.5 m of its goal's edge (its post: the post itself) and stops at `ARRIVE` (0.05 m); it faces the way
  it moves. A haste multiplies its speed.

## Guards

`hollow/guard.ts` (M2.A5; the Hollow Stalker). `postAim` comes before the aim:

- **`outsideWakeOnly`**: while the Wayfarer is in the Wake or down, the body gives up and **withdraws** to its post at
  once (no new attack; one under way ends). It never enters the Wake: `steerOutOfWake` takes from its velocity what
  would carry it in (it slides round the edge; inside, it goes straight out), and the move puts it back on the edge.
- **`guard`** (`radius`): it keeps its post until the Wayfarer comes within `radius` of the post or it is hurt;
  then **`hollow_roused`** at it (`subject` the slot, `ref` the enemy: the growl, the cue), `rousedAt` set, and it
  stands `ROUSE_STEPS` (30) facing them before it hunts by its targets. Withdrawn, it guards again. On screen its eyes
  light and the growl is cued for the audio; its leap crouches, then flies (sites-screen.md#the-guard).

## Moving

`moveHollow` (`hollow/move.ts`), in the `movement` slot after the Wayfarer: each body by its velocity plus a shove under
way, times its `drift` share on a drift cell, sliding along walls, round the standing feet and round the Wayfarer
(pushed out first when a foot or the Wayfarer came onto it). Then kin that overlap are parted (`PARTINGS`, 1 a step):
each pair half the overlap each, summed per body and taken in one move along the walls. Last, an `outsideWakeOnly`
body inside the Wake's radius goes out to its edge, along the walls. The Wayfarer slows on drift the
same way (`floorSpeed`, its own `drift`).

## The director

`encounter/director.ts`, the `director` slot. **Phases** start when the colossus has walked their `at` share of its path
(`phase` at the colossus, `subject` the phase's index, `ref` its kind: the HUD reads its `message` from the def). A
phase's groups enter on its first step, then every `every` steps of the encounter's `clock` until the next phase: the
clock runs with the colossus's walk (a waiting colossus's step counts half; exploration.md#a-waiting-colossus). What the
phases' kinds hold and mark: journey.md#encounters. A group sends at most its
`count`, never above the cap alive (sites' guards live beside it, exploration.md#sites); a group that cannot enter is skipped until its next turn.

**Where** (10-journey.md#the-director): each group draws from its own stream, `spawn:<phase>:<n>`. The places: the map's
`spawns` within `SPAWN_REACH` (48 m) of the colossus on the group's **edge** (the bearing from the colossus against its
heading: `ahead` within 60°, `behind` beyond 120°, `left`/`right` 30–150° to that side, `sides` both, `any`), where a
body may enter (`canEnter`: on the map, on open ground, clear of the feet and of kin, at least `MIN_SPAWN_DISTANCE`, 14 m,
from the Wayfarer); those beyond `OFF_SCREEN` (20 m) from the Wayfarer first. No such spot: a place on a ring of `RING`
(24 m) round the colossus on that edge. Its bodies are placed on a sunflower round the place, each where it may enter
(`hollow_spawned`, `subject` the slot, `ref` the enemy), facing the colossus.

## Tests

`hollow/hollow.test.ts`: twelve from one side surround a standing Wayfarer (no gap round it over 120°, overlaps under
3 cm, none in a wall); a chaser finds the gap round `TEST_MAP`'s wall; a bite hurts 30 steps after its warning; the
blade fells one (`hollow_died`, the slot freed and taken again); the legs bitten at the nearest foot; drift slows the
Wayfarer and a chaser to their share; equal seeds hash alike. `hollow/ravager.test.ts`: the charge warns, stands, runs
its line at the end of the warning and takes the legs; it rests apart (a bite between two charges); a Wayfarer beside
its way does not turn it, one in its way is charged; it starts only within its share of the line; equal hashes.
`hollow/stalker.test.ts`: the post kept until the Wayfarer comes within its radius or it is hurt, one growl and its
still 30 steps, never inside the Wake over 2,400 steps round a walking colossus, withdrawn within 3 s of the Wayfarer's
return (no new attack, back on its post), every leap warned for its whole warning and landing at the Wayfarer, the
reward dropped, equal hashes. `hollow/screamer.test.ts`: kept between 10 and 14 m from 4 and 20 m, facing the
Wayfarer; the spit's circle warned at once for its wind-up and flight, the projectile held, launched and landing on the
strike step; a Wayfarer who steps out is missed; the scream's ring warned and its haste on kin and itself for its time,
none without kin; over 4,000 steps of a restless player among three Screamers, every spit's hurt ≥ 30 steps after its
warning and inside its circle, no projectile in a wall; equal hashes. `encounter/director.test.ts`: on the causeway with its
encounter (three seeds, a busy player, 12,000 steps) and on `TEST_MAP` (no spawn spots: the ring), every spawn at least
14 m from the Wayfarer and out of the walls, the cap held, phases once and in order; the edges.
