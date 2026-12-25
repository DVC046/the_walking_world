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
| `guardian` | keeps 3 m behind the colossus's centre along its way; goes for the pursuer nearest the colossus within the Wake (3 m inside its edge); steps out of any warning it stands in (on the colossus's side near the edge); bursts when three Hollow are within 3 m; marks when five are within 8 m and the core holds the lift's energy and 25 more. Decides every 6 steps. |
| `careless` | the guardian without the hunt or the Mark: it keeps 4 m from any pursuer, so the legs are left to them |
| `random` | a new random frame now and then (15 % a step): any stick, aim and buttons, a boon choice at times; lost (beyond the Wake's lost band) it stands and holds `recall` until it is pulled back (M5.A3) |
| `follower` | walks the colossus's way 8 m behind it, a random button now and then (the golden follow run) |
| `learner` | (`lessons/learner.ts`, not in `PLAYERS`) does what the lesson on screen says, else plays the guardian; it explores to a site and recalls (lessons.md#the-scripted-first-journey) |

## Measures

`scripted/measure.ts`: `playOut(options, player, limit)` plays step by step (as the client does) until the map ends or
the limit, recording the log, and returns the world, the log's text and a `RunMeasure`: the end (`completed`, `fallen`,
`unfinished`), what fell, **cleared** (completed with no zone broken: the colossus crossed whole), steps, the
Wayfarer's damage taken (`wayfarer_hurt` summed), the colossus's least vitality (a share), marks (`mark_placed`), lifts,
zones broken, Hollow defeated, the share of steps outside the Wake, recalls (`world.recall.count`). `balanceRow(runs)` makes a table row: shares
cleared, completed and fallen, the median time of the completed runs, mean damage, mean and worst least vitality,
marks over all the minutes played, mean lifts, zones broken, time outside and recalls.

## `pnpm balance`

`tools/scripts/balance.mjs [--seeds 50] [--players guardian,careless,random] [--limit 36000] [--json]`: every player
crosses the sample causeway with `causeway_crossing` on seeds `balance-1 …`, the runs spread over forked workers (one
per core but one; each loads the simulation through tsx, `golden/sample.ts`'s `measureSample`). It prints the table
and the aims, and exits 1 when one is missed: **the guardian clears ≥ 90 %, the careless player < 60 %**. 150 runs take
about 15 s on the dev desktop. `--json` prints the rows and every run.

Measured 2026-12-25 (M5.A3), 50 seeds, rules 17 (14 s):

| Player | Cleared | Completed | Fallen | Time | Damage taken | Least vitality (worst) | Marks/min | Zones broken | Outside | Recalls |
| ------ | ------: | --------: | -----: | ---: | -----------: | ---------------------: | --------: | -----------: | ------: | ------: |
| guardian | 100 % | 100 % | 0 % | 161 s | 8 | 95 % (89 %) | 2.7 | 0.00 | 0 % | 0 |
| careless | 0 % | 100 % | 0 % | 194 s | 4 | 51 % (36 %) | 0 | 1.00 | 0 % | 0 |
| random | 0 % | 34 % | 64 % | 302 s | 20 | 4 % (0 %) | 2.9 | 1.00 | 73 % | 1.98 |

What it says (open on M5.A2): ignoring the legs costs the colossus half its vitality and half a minute, but not the map.
The random player, now recalled when lost (about twice a run), keeps the colossus walking: it completes a third of the
seeds, and in the rest the Hollow at the legs fell the colossus while the Wayfarer wanders (it is outside the Wake 73 % of
its steps). The guardian and the careless player never need a recall. The guardian's marks over a whole map, quiet
stretches included, stay under the aim of 3 a minute in a fight. The guardian and the careless player step out of a
spit's circle as out of any warning (`players.test.ts`), so the table counts no spit they could have dodged.

## Tests

`scripted/measure.test.ts`: a measured run is its golden run (the same log and hash, replayed by `run`), its numbers
agree with the world it ends in (recalls included), the guardian crosses whole and marks, the careless player breaks a
zone; a row's shares, median and marks per minute. `scripted/players.test.ts`: a still Wayfarer is hit by a spitter, the
guardian and the careless player never in 1,800 steps; the random player, lost, holds the recall and lands in the Wake.
`scripted/balance.slow.test.ts` (slow tier, ~25 s): the aims on the first 8 seeds, one process.
`objective/causeway.slow.test.ts` (journey.md) plays the guardian and the careless player to the end on two more seeds.
