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
  step, defeated, lifted, zones broken, the vitality left, whole) and emits `map_ended` at the colossus (`ref` the
  outcome). After it the system does nothing. A boss's objective (M3.A4) ends a map the same way.
- **State and hash:** `world.objective` (`fellAt`, `liftAt`, the counts, `summary`), all hashed.

**Tests.** `objective/objective.test.ts`: completed once, only with the Wayfarer in the Wake; fallen at no vitality, and
when the Wayfarer falls short of the lift's energy; a fall paid at once, the Wayfarer still through it whatever the
stick, lifted at the colossus with half its health and mercy, moving again; zones broken and Hollow defeated counted;
equal hashes. `objective/causeway.slow.test.ts` (slow tier, ~35 s): on the sample causeway with `causeway_crossing`, two
seeds each, the `guardian` (golden/sample.ts: it keeps 6 m behind the giant, hunts a pursuer within the Wake, steps out
of warnings, bursts a crowd, marks when the core can spare it) crosses to **completed** never leaving the Wake, the legs
never broken; the `bystander` (the same without the hunt or the Mark, 4 m from any pursuer) loses the legs; each run replays to its hash. Measured 2026-12-24 on
ten seeds: the guardian completes every one in 161 s, the legs' least integrity 41 to 337 of 500; the bystander breaks
the legs in every one and arrives 13 to 34 s later.
