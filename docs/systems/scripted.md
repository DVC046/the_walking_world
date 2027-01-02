# Scripted players and the balance

Card M1.D1. The aims they measure: docs/game/16-design-guidance.md#what-we-measure. Golden runs:
simulation.md#golden-runs.

## The players

`packages/game-core/src/scripted/players.ts`, exported from the package. A `Player` is `(world) => InputFrame`: it
reads the world as it stands, as a player sees it on screen (the Wayfarer, the colossus and its Wake, the Hollow by
role, the warnings), never writes it, and keeps nothing but its own seeded `Rng` and the stick it holds between
decisions. The same seed gives the same frames, so every run it plays is a log that replays to its hash. No content
id: they go by roles (ADR 0013). In `PLAYERS` each is wrapped in `choosing`: while a boon offer stands it takes the
first card at once (progression.md#the-resonator).

| Player | Plays |
| ------ | ----- |
| `guardian` | keeps 3 m behind the colossus's centre along its way; goes for the pursuer nearest the colossus within the Wake (3 m inside its edge) that it can walk straight to (`openWay`: no wall across the line); where a wall stands across its way it walks round by a flow field over the cells (`hollow/flow.ts`, filled toward where it goes, a cache of the map: M5.A4); steps out of any warning it stands in (on the colossus's side near the edge); bursts when three Hollow are within 3 m; marks when five are within 8 m and the core holds the lift's energy and 25 more. Decides every 6 steps. |
| `careless` | the guardian without the hunt or the Mark: it keeps 4 m from any pursuer, so the legs are left to them; it walks straight, never round a wall (pinned in a corner now and then: 2 % of its causeways on the expedition end unfinished) |
| `random` | a new random frame now and then (15 % a step): any stick, aim and buttons, a boon choice at times; lost (beyond the Wake's lost band) it stands and holds `recall` until it is pulled back (M5.A3) |
| `follower` | walks the colossus's way 8 m behind it, a random button now and then (the golden follow run) |
| `learner` | (`lessons/learner.ts`, not in `PLAYERS`) does what the lesson on screen says, else plays the guardian; it explores to a site and recalls (lessons.md#the-scripted-first-journey) |

## Measures

`scripted/measure.ts`: `playOut(options, player, limit)` plays step by step (as the client does) until the map ends or
the limit, recording the log, and returns the world, the log's text and a `RunMeasure`: the end (`completed`, `fallen`,
`unfinished`), what fell, **cleared** (completed with no zone broken: the colossus crossed whole), steps, the
Wayfarer's damage taken (`wayfarer_hurt` summed), the colossus's least vitality (a share), marks (`mark_placed`), lifts,
zones broken, Hollow defeated, the share of steps outside the Wake, recalls (`world.recall.count`), the **quiet** share
(steps with no living Hollow within `FIGHT_NEAR`, 20 m, of the Wayfarer or the colossus) and the marks placed in a fight
(the other steps). `balanceRow(runs)` makes a table row: shares cleared, completed and fallen, the median time of the
completed runs, mean damage, mean and worst least vitality, marks over all the minutes played, mean lifts, zones broken,
time outside, recalls, the mean quiet share and the marks in a fight over the minutes of fighting.

## `pnpm balance`

`tools/scripts/balance.mjs [--expedition] [--journey <id>] [--seeds 50] [--players guardian,careless,random] [--limit 36000] [--json]`:
every player crosses the sample causeway with `causeway_crossing` on seeds `balance-1 …`, the runs spread over forked
workers (one per core but one; each loads the simulation through tsx, `golden/sample.ts`'s `measureSample`). It prints
the table and the aims, and exits 1 when one is missed: **the guardian clears ≥ 90 %, the careless player < 60 %**. 600
runs take about 40 s on the dev desktop. `--json` prints the rows and every run.

`--expedition` (M5.A2) plays the Ashen Marches expedition instead, map by map as the journey does
(`journey/journey.fixtures.ts`'s `measureJourney`, no replay), and prints a row per player and map, then per player
the share completed, the median and shortest minutes, what it kept and whether that buys Stone Knuckles. Its aims, the
guardian's (16-design-guidance.md#what-we-measure, 10-journey.md#sessions): completes ≥ 90 %, 10–20 min, each map
3–5 min, ≥ 25 % quiet and ≥ 3 marks a minute in a fight, Stone Knuckles bought ≥ 90 %. 600 expeditions take about 2 min.

Measured 2026-12-25 (M5.A2), 200 seeds, rules 18. The sample causeway:

| Player | Cleared | Completed | Fallen | Time | Least vitality (worst) | Marks/min | Zones broken | Outside | Recalls | Quiet | Fight marks/min |
| ------ | ------: | --------: | -----: | ---: | ---------------------: | --------: | -----------: | ------: | ------: | ----: | --------------: |
| guardian | 100 % | 100 % | 0 % | 193 s | 95 % (87 %) | 2.8 | 0.00 | 0 % | 0 | 38 % | 4.5 |
| careless | 14 % | 100 % | 1 % | 203 s | 55 % (0 %) | 0 | 0.86 | 0 % | 0 | 25 % | 0 |
| random | 0 % | 10 % | 91 % | 352 s | 1 % (0 %) | 3.4 | 1.00 | 70 % | 1.70 | 16 % | 2.9 |

The expedition (the guardian's rows; the careless player completes 28 % of expeditions, the random one none):

| Map | Cleared | Time | Least vitality (worst) | Zones broken | Quiet | Fight marks/min |
| --- | ------: | ---: | ---------------------: | -----------: | ----: | --------------: |
| Broken Causeway | 100 % | 195 s | 95 % (89 %) | 0.00 | 39 % | 4.4 |
| Hollow Ravine | 93 % | 257 s | 78 % (59 %) | 0.07 | 31 % | 4.2 |
| The Black Gate | 88 % | 214 s | 80 % (45 %) | 0.13 | 27 % | 3.5 |

The expedition's rows as measured again after M5.A4 (the guardian walking round walls); the causeway's did not move. The
guardian completes every expedition (200 of 200) in 11.2 min (10.6 at the shortest) and keeps 49 ashstone and 4 relic
parts: Stone
Knuckles (15 and 3) every time. What it says: ignoring the legs costs the causeway half the colossus's vitality and ten
seconds, and costs the expedition: the careless player falls on the Ravine 45 % and at the Gate 49 %, and completes 27 %
of them. The random player, recalled about twice a run, falls on the causeway 90 %. The guardian is never outside the
Wake on any map.

`--journey <id>` plays another expedition to the same aims. The Long Way Round (2027-01-02, 60 seeds, the guardian): 13.9 min, all
completed; cleared 100, 100, 93 and 100 %, quiet 28 to 33 %, 3.1 to 4.1 fight marks a minute.

## Tests

`scripted/measure.test.ts`: a measured run is its golden run (the same log and hash, replayed by `run`), its numbers
agree with the world it ends in (recalls included), the guardian crosses whole and marks, the careless player breaks a
zone; a row's shares, median and marks per minute. `scripted/players.test.ts`: a still Wayfarer is hit by a spitter, the
guardian and the careless player never in 1,800 steps; `openWay` sees the test strip's ruin wall and its one-cell gap; the random player, lost, holds the recall and lands in the Wake.
`scripted/balance.slow.test.ts` (slow tier, ~25 s): the aims on the first 8 seeds, one process.
`objective/causeway.slow.test.ts` (journey.md) plays the guardian and the careless player to the end on two more seeds;
the guardian never leaves the Wake.
