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
| `random` | a new random frame now and then (15 % a step): any stick, aim and buttons, a boon choice at times |
| `follower` | walks the colossus's way 8 m behind it, a random button now and then (the golden follow run) |
| `learner` | (`lessons/learner.ts`, not in `PLAYERS`) does what the lesson on screen says, else plays the guardian; it explores to a site and recalls (lessons.md#the-scripted-first-journey) |

## Measures

`scripted/measure.ts`: `playOut(options, player, limit)` plays step by step (as the client does) until the map ends or
the limit, recording the log, and returns the world, the log's text and a `RunMeasure`: the end (`completed`, `fallen`,
`unfinished`), what fell, **cleared** (completed with no zone broken: the colossus crossed whole), steps, the
Wayfarer's damage taken (`wayfarer_hurt` summed), the colossus's least vitality (a share), marks (`mark_placed`), lifts,
zones broken, Hollow defeated, the share of steps outside the Wake. `balanceRow(runs)` makes a table row: shares
cleared, completed and fallen, the median time of the completed runs, mean damage, mean and worst least vitality,
marks over all the minutes played, mean lifts, zones broken and time outside.

## `pnpm balance`

`tools/scripts/balance.mjs [--seeds 50] [--players guardian,careless,random] [--limit 36000] [--json]`: every player
crosses the sample causeway with `causeway_crossing` on seeds `balance-1 …`, the runs spread over forked workers (one
per core but one; each loads the simulation through tsx, `golden/sample.ts`'s `measureSample`). It prints the table
and the aims, and exits 1 when one is missed: **the guardian clears ≥ 90 %, the careless player < 60 %**. 150 runs take
about 15 s on the dev desktop. `--json` prints the rows and every run.

Measured 2026-12-25, 50 seeds, rules 13 (25 s):

| Player | Cleared | Completed | Fallen | Time | Damage taken | Least vitality (worst) | Marks/min | Zones broken | Outside |
| ------ | ------: | --------: | -----: | ---: | -----------: | ---------------------: | --------: | -----------: | ------: |
| guardian | 100 % | 100 % | 0 % | 161 s | 7 | 94 % (89 %) | 2.7 | 0.00 | 0 % |
| careless | 0 % | 100 % | 0 % | 194 s | 6 | 44 % (24 %) | 0 | 1.00 | 0 % |
| random | 0 % | 6 % | 8 % | 469 s | 1 | 22 % (0 %) | 0.5 | 1.00 | 95 % |

What it says (open on M5.A2): ignoring the legs costs the colossus most of its vitality and half a minute, but
not the map; the random player, away from the Wake 95 % of its steps, rarely meets the Hollow (the Hollow Stalker's,
M2.A5); the colossus holds while the Wayfarer is far (exploration.md#a-waiting-colossus), yet the Hollow at its legs fell
it in 4 runs of 50 (rules 13), and it completes 3 by chance: no scripted player recalls yet (debt.md, M5.A2). The guardian's marks over a whole map, quiet stretches included, stay under the aim
of 3 a minute in a fight.

## Tests

`scripted/measure.test.ts`: a measured run is its golden run (the same log and hash, replayed by `run`), its numbers
agree with the world it ends in, the guardian crosses whole and marks, the careless player breaks a zone; a row's
shares, median and marks per minute. `scripted/balance.slow.test.ts` (slow tier, ~25 s): the aims on the first 8
seeds, one process. `objective/causeway.slow.test.ts` (journey.md) plays the guardian and the careless player to the
end on two more seeds.
