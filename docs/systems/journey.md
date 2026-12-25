# The journey

A map's play from its script to its end: encounters and their phases (below), the end of a map. The siege: below. A journey of maps in a row and what crosses between them: below. The design: docs/game/10-journey.md.

## Encounters

An encounter (`encounters/*.json`, the `Encounter` schema) is a map's script: phases keyed to the share of the route
the colossus has walked. The runner and where groups enter (the director, the clock that runs with the colossus's walk,
the edges, the cap): hollow.md#the-director. What each **kind** of phase adds (`encounter/director.ts`, M3.A1):

- **quiet** and **wave** only send their groups (a quiet phase none, or a few).
- **objective** holds the next phase while its objective is open: `openObjective(world)` opens it (the siege, M3.A3,
  when the colossus stops at its obstacle), `meetObjective(world)` meets it (`objective` at the colossus, `ref`
  'objective') and the next phase starts on the next step if the colossus has walked to its share. An objective nobody
  opens holds nothing: the phase moves on by the share alone. A new objective phase starts with no objective.
- **boss** holds the next phase until its boss (a group's body of rank `boss`) has entered and fallen; its fall emits
  `objective` (`ref` 'boss'); `bossBeaten(world)` holds once the script's last boss phase is past or holds nothing
  (a script without one: always). A boss's arena and the map's end at its defeat: below.
- **elite** and **boss** mark the body of their rank their groups send: `elite_entered` at it (`subject` its slot, `ref`
  its enemy; the HUD can show it) and `encounter.marked` its slot until it falls (−1 for none). Such a group that
  cannot enter (the cap full, no place on its edge) is not skipped: it tries again `RETRY` (60) steps of the clock later.
- **A siege** (`obstacle` on the encounter: `every`, `strikes`) stops the colossus at the map's `obstacle` slot and
  opens and meets its objective phase's objective: below.
- **State and hash:** `world.encounter` (`phase`, `clock`, `next`, `groups`, `objective`, `marked`), all hashed.

**The scripts** (checked against 10-journey.md#a-maps-play): a quiet phase opens each and follows each `wave`. By the
colossus's walking time (the encounter's clock, the Hollow left out, a follower beside it), the causeway's
`causeway_crossing` is quiet 36 % of its walk and the Ravine's `ravine_siege` 41 %; the Black Gate's quiet phases
come after its waves and after the Maw. The Black Gate's boss phase starts at 0.66 of the walk, as the colossus enters
the arena, before its stand there (0.745–0.758 over 20 seeds).

## The siege

`colossus/obstacle.ts` (M3.A3; the design: docs/game/10-journey.md#the-siege). A map whose encounter has an `obstacle`
(`every`, `strikes`: the Ravine's `ravine_siege` 180 and 13, 39 s) and whose layout has a slot of role `obstacle`
(`SimMap.slots`, worldgen's) has a siege: its rocks lie on the route at the slot's middle (`world.siege.x`, `z`).

1. **Ahead** (`SIEGE_AHEAD`): the walk goes no farther than the stand (`stopAhead`): the last footfall at least
   `STAND_OFF` (6 m) short of the rocks, a hair before it so that foot is still in the air. It brakes at its ease
   (the speed it can still shed over the way left, never below `CRAWL`, 0.05 m/s), and the stand sets every foot down.
2. **Working** (`SIEGE_WORKING`): on reaching it, `siege_began` at the rocks (`amount` the strikes) and
   `openObjective` (above). It stands (speed 0); each step of work but in a stagger counts, and every
   `every` steps it strikes (`obstacle_struck`, `amount` the strikes landed). The encounter's clock runs one a step
   while it works (a stagger stops it), so the phase's waves keep coming; the Hollow go for the zones their data
   names (Hollowlings and Ravagers the legs, Screamers the back). Broken arms do not stop the work.
3. **Broken** (`SIEGE_BROKEN`): the last strike meets the objective; from the next step it walks on (the foot it stood
   on does not land twice).

`siegeProgress` (0 to 1: strikes and the swing toward the next) and the rocks go to the client's projection
(`siege`, null without one) for the HUD's bar and the rocks' break stages (M3.C3, M3.B2).

**Tests.** `obstacle.test.ts` (on the Ravine built from the game's modules, with a script that sends nobody): the rocks at the
slot's middle, the stand a stand-off short on a footfall and within the objective phase's share; none without the slot
or the encounter's `obstacle`; it brakes to the stand with all four feet down, strikes every `every` steps, breaks
through on the last (objective met) and walks on, the foot it stood on not landing twice; the objective open while it
works; a stagger pauses the work by its length; equal hashes. `obstacle.slow.test.ts`: the Ravine's own script on two
seeds: a guardian sees it through with the legs whole, a careless Wayfarer loses a zone; each replays to its hash.

## The boss

`colossus/arena.ts` (M3.A4b; the Maw itself: boss.md). A map whose encounter has a `boss` phase and whose layout has a
slot of role `arena` has an arena: the colossus walks no farther than the last footfall short of the slot's middle
(`world.arena.stopAt`, `x`, `z`; `stopAhead` after a siege's stand) while `bossBeaten` does not hold, braking at its
ease as for a siege, and stands there with every foot down and speed 0. While it stands held (`heldAtArena`) the
encounter's clock runs one a step, so the boss phase's groups keep their time. The boss's fall releases it: it walks on
to the gate, and the map is completed there as any other. **The objective is the boss's defeat:** a map whose script
has a boss is completed only once `bossBeaten` holds, so on a map without an arena the colossus arrives and the map
waits for the fall. Fixed by the map and its script: not hashed. Until the region has a gate module (M3.B2) the tests
build the Black Gate with a road in its last slot.

**Tests.** `arena.test.ts`: on the Black Gate with the Maw alone, the stand on a footfall; held there with the feet
down, speed 0 and the clock running; the Maw's fall releases it to the gate and the map is completed; no arena for a
script without a boss or a map without the slot; a map without an arena not completed while its boss lives, completed
at its fall; equal hashes. `arena.slow.test.ts` (~45 s): over 20 seeds the guardian beats the Maw and the map in 3–5
minutes (3.5–4.3 measured), the colossus held while the Maw lived, its roars never in an attack of its own; each run
replays to its hash.

## The end of a map

`packages/game-core/src/objective/` (M1.A6), the step's last system. The design: docs/game/10-journey.md#ending-a-journey,
03-wayfarer.md#falling.

- **It counts** from the step's events what the summary holds: `hollow_died` (defeated), `zone_broken` (zones broken,
  a zone mended and broken again twice).
- **The fall.** A Wayfarer at 0 health lies where it fell (`steerWayfarer` holds it still; the Hollow never aim at it).
  At once the core pays `coreEnergy.lift` (40) and the lift lands `LIFT_STEPS` (180, 3 s) later: the Wayfarer at the
  colossus's centre (onto its back), `LIFT_HEALTH` (half) its health, a fresh mercy, `wayfarer_lifted` (`amount` the
  cost). Less energy than the lift: the map is lost.
- **The end**, once: **completed** when the colossus has arrived (the walk only stops it) and the Wayfarer stands
  within `wake.radius` of it; **fallen** when the colossus has no vitality (`fell: 'colossus'`) or the Wayfarer falls
  without the energy (`fell: 'wayfarer'`). It sets `world.ended`, writes `objective.summary` (`outcome`, `fell`, the
  step, defeated, lifted, zones broken, the vitality left, whole, the fragments taken and the `materials` kept by id:
  exploration.md#pickups) and emits `map_ended` at the colossus (`ref` the
  outcome). After it the system does nothing. A map whose script has a boss is completed only once it has fallen (`bossBeaten`: the boss, above).
- **State and hash:** `world.objective` (`fellAt`, `liftAt`, the counts, `summary`), all hashed.

### On screen

The client (M1.C4, `apps/client`). **The round trip:** the title's Begin the journey (`flow.begin()`) → `play` on the
next seed (`journeySeed`: `journey/<n>`, the nth this visit; a link's `&seed=` wins) → the map ends (after
`END_BEAT_MS`, 2.4 s, to see the arrival or the fall) or the pause's Leave → `flow.finish(result)` → `result`
(`ui/screens/Result.tsx`: completed, fallen by the colossus or by the Wayfarer, or left, in one warm sentence; Hollow
defeated, the time walked, the lifts, the zones broken, the colossus's vitality and zones; Walk again or the title).
`game/result.ts` writes it from `objective.summary`, or from the counts so far for a journey left. **The fall:** the
Wayfarer kneels (`fall`) under a column of the core's light (`LiftLight`, brightening over the lift's 3 s) while the
colossus plays `pulse` (its core flaring); lifted, it is set down from the colossus's back and rises (`rise`).
`pnpm e2e journey --all`: the round trip with the pause's settings on every screen, the fall by the dev panel's
cheats (lifted, then an empty core and the map lost) and Again, ten round trips with nothing left (phone, webgl2).

**Tests.** `encounter/kinds.test.ts`: an objective phase held while open and released when met, an unopened one not
held; an elite marked until it falls, holding nothing; a boss phase held until its boss enters (retrying while the cap
is full) and falls; equal hashes; every wave of the game's three scripts followed by a quiet phase; the causeway's and
the Ravine's quiet share of the colossus's walk ≥ 25 %. `objective/objective.test.ts`: completed once, only with the Wayfarer in the Wake; fallen at no vitality, and
when the Wayfarer falls short of the lift's energy; a fall paid at once, the Wayfarer still through it whatever the
stick, lifted at the colossus with half its health and mercy, moving again; zones broken and Hollow defeated counted;
equal hashes. `objective/causeway.slow.test.ts` (slow tier, ~35 s): on the sample causeway with `causeway_crossing`, two
seeds each, the `guardian` (scripted.md#the-players: it keeps 3 m behind the giant's centre, hunts the pursuer nearest it
within the Wake, steps out of warnings, bursts a crowd, marks when the core can spare it) crosses to **completed** never
leaving the Wake, the legs never broken; the `careless` player (the same without the hunt or the Mark, 4 m from any
pursuer) loses the legs; each run replays to its hash. Over 50 seeds (`pnpm balance`, scripted.md#pnpm-balance) the
guardian crosses whole in 100 % in 161 s; the careless player breaks the legs in every one and completes all about 33 s
later (rules 13, 2026-12-25).

## A journey

`packages/game-core/src/journey/` (M3.A5): a quick journey or an expedition (`journeys/*.json`) played map by map. The
design: docs/game/10-journey.md#sessions, #between-maps; the save: ADR 0025.

- **The state** (`JourneyState`, `startJourney(def, seed, start)`): the maps in order, the journey's seed, who walks it,
  the next map's index, what the next map starts with (`carry`), the maps played with their summaries, the materials
  (by id, summed), the memories, and its `end`. Plain data that changes only between maps, so a save is this state
  as it is (M3.D1); every function returns a new state.
- **Seeds:** map `i` plays on `mapSeed(seed, i)` (`<seed>/map:<i>`), its layout (worldgen's `assembleMap`) and its run
  alike: the same seed gives the same maps; a map's seed does not shift when another changes.
- **The next map** (`mapOptions(state, content, { maps, modules })`): the map built by its seed with its script and
  `journeyStart(state)`: the Wayfarer and the colossus, boons and upgrades held, the colossus's vitality carried, the
  discoveries found before (the profile's, then this journey's). Every map starts the Wayfarer whole and the zones
  mended. Problems (a map worldgen cannot build or check) come back instead of a world.
- **A map's end** (`finishMap(state, mapResult(world))`): materials, memories and discoveries are kept however it ended.
  Completed: the next map, with the vitality left plus `REST_RECOVERY` (30 %) of the whole, never past it; after the last
  the journey ends **completed**. Fallen: it ends **fallen** (`fell` the map's). A map left from the pause
  (`mapResult` of a world not ended: the counts so far, outcome `left`) ends it **left**; `leaveJourney` leaves between
  maps. Fragments are counted, not carried (the Resonator, M4).
- **The summary** (`journeySummary`): maps completed of all, the steps, Hollow defeated, lifts, zones broken, fragments
  summed over the maps, the last vitality, the materials and memories. `hashJourney` fingerprints the state.

**Tests.** `journey/journey.test.ts`: a seed per map in order; one seed builds the same three maps every time, another
others; vitality with 30 % recovered (clamped), boons, upgrades, discoveries carried, the next world with zones whole and
the Wayfarer healed; completed after the last map, fallen, left mid-map and between maps; a quick journey; three maps
played (900 steps each) to equal hashes, each replaying to its own. `journey/expedition.slow.test.ts` (slow tier,
~45 s): on seeds exp-1 and exp-2 the guardian completes the Ashen Marches expedition (a road standing in for the Black
Gate's missing gate module until M3.B2) in about 12 minutes, each map replaying to its hash.
