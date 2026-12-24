# The journey

Not written yet: card M3.A1 builds this and replaces the stub. It will hold: encounters and their phases, the director's spawns, the siege, expeditions, what carries between maps.
Until then: docs/game/10-journey.md.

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

**Tests.** `objective/objective.test.ts`: completed once, only with the Wayfarer in the Wake; fallen at no vitality, and
when the Wayfarer falls short of the lift's energy; a fall paid at once, the Wayfarer still through it whatever the
stick, lifted at the colossus with half its health and mercy, moving again; zones broken and Hollow defeated counted;
equal hashes. `objective/causeway.slow.test.ts` (slow tier, ~35 s): on the sample causeway with `causeway_crossing`, two
seeds each, the `guardian` (scripted.md#the-players: it keeps 3 m behind the giant's centre, hunts the pursuer nearest it
within the Wake, steps out of warnings, bursts a crowd, marks when the core can spare it) crosses to **completed** never
leaving the Wake, the legs never broken; the `careless` player (the same without the hunt or the Mark, 4 m from any
pursuer) loses the legs; each run replays to its hash. Over 50 seeds (`pnpm balance`, scripted.md#pnpm-balance) the
guardian crosses whole in 98 % in 161 s; the careless player breaks the legs in every one, completes 94 % about 30 s
later, and the colossus falls in 6 %.
