# The journey

A map's play from its script to its end: encounters and their phases (below), the end of a map. Still to come: the
siege (M3.A3), expeditions and what carries between maps (M3.A5). The design: docs/game/10-journey.md.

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
  `objective` (`ref` 'boss'). The map's end at the Maw's defeat: M3.A4b.
- **elite** and **boss** mark the body of their rank their groups send: `elite_entered` at it (`subject` its slot, `ref`
  its enemy; the HUD can show it) and `encounter.marked` its slot until it falls (−1 for none). Such a group that
  cannot enter (the cap full, no place on its edge) is not skipped: it tries again `RETRY` (60) steps of the clock later.
- **State and hash:** `world.encounter` (`phase`, `clock`, `next`, `groups`, `objective`, `marked`), all hashed.

**The scripts** (checked against 10-journey.md#a-maps-play): a quiet phase opens each and follows each `wave`. By the
colossus's walking time (the encounter's clock, the Hollow left out, a follower beside it), the causeway's
`causeway_crossing` is quiet 36 % of its walk and the Ravine's `ravine_siege` 41 %; the Black Gate's quiet phases
come after its waves and after the Maw.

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
  outcome). After it the system does nothing. A boss's objective (M3.A4) ends a map the same way.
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
