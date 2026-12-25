# Simulation

`packages/game-core`: the game without a picture, a fixed 60 Hz step over plain state (ADR 0002). The design is in
docs/architecture/technical-design.md#the-simulation; this page is what the code does now.

## The world

`createWorld({ map, content, seed, start })` (`world.ts`) builds a world at step 0:

- **map** — a `SimMap`: `id`, `width` and `height` in cells (a cell is 1 m; x east, z north), the Wayfarer's
  `start`, the colossus's `route` (a polyline of ≥ 2 points). Worldgen's map (M0.A2) fits it; tests use the
  hand-written `TEST_MAP` in `fixtures.ts`. Cards add the fields their systems read: `spawns` and `encounter` (hollow.md), `sites` (exploration.md).
- **content** — `Content`: the by-id records of every kind the rules read (wayfarers, weapons, skills, colossi,
  supports, structures, upgrades, boons, enemies, resources, discoveries, memories, encounters). The generated
  registry's `*_BY_ID` maps fit it as they are; `game-core` never imports `@ww/game-data`.
- **start** — `WorldStart`: the ids of the Wayfarer and the colossus, the boons and upgrades carried, the colossus's
  vitality carried from the last map (full when left out, never above its maximum), the discoveries found before (`discovered`).

It throws on content that is not there and on a map that cannot be walked (no size, a route of one point, a start or a
route outside the map): those are programming errors, not player states.

State now: `step` (steps done), `input`, `wayfarer` (position, velocity, facing, health, mercy, knockback), `colossus` (position,
heading, distance along its path, speed, arrived, feet, vitality, core energy, zones; colossus.md), `colossusPath`, `weapon`,
`attacks` (combat.md), `hollow` and `encounter` (hollow.md), `sites` (exploration.md), the boons and upgrades held, `ended` (the map has ended), `events`, the named streams.
Angles are radians from north (+z) towards east (+x), from `datan2(dx, dz)`.

**Randomness:** `stream(world, name)` gives a named `Stream`, seeded from `<seed>/<name>`: adding a stream never shifts
another. A stream counts its draws (the hash covers seed, name and count) and does not fork further.

## The step

`step(world, frame)` (`step.ts`) empties the event buffer, sanitizes the frame, runs `SYSTEMS` in order and counts the
step. The order: **input** → wayfarer → colossus → hollow → movement → attacks → damage → recall → pickups → wake → director →
objective. `input`, `wayfarer` (steering, the weapon: combat.md#the-weapon, the skills:
skills.md), `colossus` (its walk, footfalls, body, supports: colossus.md), `hollow` (hollow.md), `movement` (below), `projectiles`, `attacks` and `damage` (combat.md), `recall`, `pickups` and `wake` (exploration.md), `director` (hollow.md#the-director) and `objective` (journey.md#the-end-of-a-map) run. A card adds
its system as one line in its place; reordering changes every run (raise `RULES_VERSION`). `runSteps(world, count,
frames)` steps with frames from a function (tests).

## Movement

Circles on the cell grid (ADR 0014). The map's `cells` (a worldgen `FLOOR` per cell; `SimMap` carries them,
`createWorld` refuses a map whose cells are not `width × height`): cliff, ruin, tree and a landmark's footprint (`prop`)
block, and so does all off the map.

- **The Wayfarer steers** (`wayfarer/steer.ts`, the `wayfarer` slot): its velocity (m/s) turns toward the stick's
  direction × strength × `speed`, changing by at most `speed / accel` a step, so `accel` steps take it from rest to top
  speed and as many back to rest. It faces the aim when the frame has one, else the way it moves; below 0.01 m/s its
  facing stays.
- **Bodies move** (`move/collide.ts`, `move/system.ts`, the `movement` slot): `moveBody(grid, body, radius)` moves a
  body by velocity / 60, never more than `MAX_MOVE_PER_STEP` (0.5 m). The move is cut into pieces of at most 0.1 m and
  half the radius; after each the circle is pushed out of the deepest blocked cell it overlaps, along the line from
  that cell's nearest point, and the velocity loses its part into that wall. So a body slides: pushed diagonally into a
  wall it moves along it at its velocity's part along the wall. A piece still overlapping after four push-outs is
  refused and the body stops: it never ends a step inside a wall, never passes a gap narrower than its diameter,
  never crosses two cells touching corner to corner. `overlapsBlocked(grid, x, z, r)` is the test the property checks.
  The colossus's standing feet are circles a body slides round as it does along walls (`moveBody`'s `circles`); a
  foot that landed on the Wayfarer pushes it out first (`pushOut`; colossus.md#the-feet-as-obstacles).
- **Drift** (`~` cells): a body whose centre stands on one moves at its own `drift` share of its velocity (the Wayfarer's
  and each enemy's data, 0.7 now; `hollow/move.ts` `floorSpeed`). The Hollow move after the Wayfarer (hollow.md#moving).

**Tests** (`move/collide.test.ts`, `wayfarer/steer.test.ts`): 16 runs of 5,000 steps of a restless player on random maps
(a quarter ruin) and `TEST_MAP`, any radius 0.2–1, speed 1–15 and accel 1–60, never inside a wall and never faster than
its speed; a diagonal slide along the strip's east cliff at the stick's speed along it; a one-cell gap passed below a
radius of 0.5, never above; a corner-to-corner pair never crossed; accel steps to top speed and back. `TEST_MAP` has a
cliff rim, a ruin wall with a one-cell gap and a corner-to-corner pair (`fixtures.ts`).

## The InputFrame

`input.ts`, the one boundary (ADR 0004). `InputFrame { x, y, ax, ay, buttons, choose }`, all whole numbers:

| Field | Range | Meaning |
| ----- | ----- | ------- |
| `x`, `y` | −127..127, length ≤ 127 | move direction and strength in map axes (x east, y north) |
| `ax`, `ay` | −127..127 | aim offset from the Wayfarer in half metres (±63.5 m); 0, 0: no aim |
| `buttons` | 6 bits | `Button.dash` 1, `burst` 2, `mark` 4, `interact` 8, `recall` 16, `pause` 32 |
| `choose` | −1..2 | a boon from the offer, or `NO_CHOICE` (−1) |

`step` sanitizes every frame (`sanitizeFrame`: rounding half away from zero, clamping, a too-long move truncated to a
full stick, unknown buttons dropped), so a broken adapter cannot break determinism; sanitizing twice changes nothing.
Adapters build frames with `quantizeMove(dx, dz)` (a vector longer than 1 is a full stick) and `quantizeAim(dx, dz)`
(metres); the rules read them with `frameMove` (unit direction and strength 0..1) and `frameAim` (metres).
`packFrame` / `unpackFrame` turn a frame into one 41-bit safe integer and back (for the log and the hash). The
input system keeps `held`, `pressed` (down now, up the step before) and `released` buttons.

## Events

`events.ts`: `EVENT_TYPES` lists every event (the technical design's list); `SimEvent { type, step, x, z, subject?,
amount?, ref?, shape? }` — `subject` an index into its table, `amount` a number, `ref` an id from the data, `shape`
the area a `warned` attack will strike (combat.md). `emit(world, …)`
stamps the current step. `world.events` after `step` holds that step's events only; past `MAX_EVENTS_PER_STEP` (512)
events are dropped and counted in `world.eventBuffer.dropped` (a bug, never a rule). Rendering, sound and the HUD read
them; nothing outside `game-core` writes the world. The Hollow's (`hollow_*`, `phase`): hollow.md; `weak_point_*`, `boss_roared`: boss.md; `elite_entered`, `objective`: journey.md; `projectile_*`: combat.md#projectiles.
The colossus's (`footfall`, `staggered`, `support_*`, `zone_*`): colossus.md.

## The hash

`hashWorld(world)` (`hash.ts`) is a 64-bit fingerprint (16 hex characters) of everything a run can change: the rules'
version, the seed, the map's id, the step, then every system's state in `hashWorld`'s fixed order, the streams last
(sorted by name). Floats are hashed by their exact bits (little-endian; −0 as 0; every NaN alike), so any drift shows;
content and map are fixed for a run and are not hashed here. A card that adds state adds it to `hashWorld` in a stable
order. `Hasher` is the streaming hash under it.

**The contract** (`step.test.ts`): equal seeds and frames give equal hashes over 10,000 steps; a different frame, seed
or step count changes it; the golden hash of 10,000 scripted steps on `TEST_MAP` is pinned with `RULES_VERSION` 15
(M3.A3). When it changes on purpose: raise `RULES_VERSION`, re-pin, say why in
the commit. Not on purpose: a bug.

## The input log

`log.ts`. A map's play is its map, content, seed, start and **input log**: one frame per step, stored as runs of equal
packed frames (`InputLog { runs: { frame, count }[], steps }`). `recordFrame(log, frame)` appends a step's frame as
`step` sees it (sanitized), `logOf(frames)` builds one, `logFrames(log)` gives the frames back in order.

**The text** (`encodeLog` / `decodeLog`): `w1;` then the runs, `,` between; a run is the packed frame in base 36, then
`*count` in base 36 when it is longer than one (`w1;zdk7zz*1c,2tlyb0qn`). It is canonical, one log one text, and
`decodeLog` refuses (`LogError`) anything `encodeLog` would not write: another format, a leading zero, upper case, a
count of 0 or a written count of 1, equal neighbouring runs, a number that is not a frame `packFrame` writes (a move
longer than a stick, `choose` past 2, past 41 bits). **Bounds:** `MAX_LOG_STEPS` an hour (216,000 steps; `recordFrame`
refuses past it) and `MAX_LOG_CHARS` (3.46 M characters, checked before parsing). `checkLog` holds a log object from
elsewhere to the same rules. A steady minute is a dozen characters; a restless one a few KB.

## `run`

`run({ map, content, seed, start, log })` (`run.ts`) builds the world, checks the log (text or object) before the first
step and plays every frame with `step`, nothing else: it returns `{ world, hash }`. A log recorded while playing step by
step replays to the same hash (`run.test.ts`); the client's replays, the GameDriver's browser-equals-Node check
(M0.D3) and the scripted players (scripted.md) use it.

## Golden runs

`src/golden/*.json`: a map sample (worldgen's `sample_causeway` from the game's modules), a seed, the start, the log and
the pinned hash, steps and end, the `encounter` its map runs (all: `causeway_crossing`), with the player that recorded it (scripted.md).

| File | Player | Steps | Ends | Hash (rules 15) |
| ---- | ------ | ----- | ---- | -------------- |
| `causeway_follow.json` | follower | 9,775 | yes | `18ad17687d1053c6` |
| `causeway_wander.json` | random | 3,600 | no | `a14fb096c0d07384` |
| `causeway_guardian.json` | guardian | 9,639 | yes, the colossus whole | `0373004919ba0bfc` |
| `causeway_careless.json` | careless | 11,246 | yes, the legs broken | `7c3db445f023e9d0` |

`run.test.ts` replays each to its hash. They play the game's content and modules, so a change to the rules
(`RULES_VERSION`), to the Wayfarer, the colossus or the causeway's modules moves them. On purpose: re-pin with
`PIN_GOLDEN=1 pnpm -F @ww/game-core exec vitest run src/run.test.ts` (PowerShell: `$env:PIN_GOLDEN=1` first),
which records each run again with its player and rewrites its file; say why in the commit.

## The cost

`cost.slow.test.ts` (slow tier): the sample causeway with the game's content, its encounter and the random player, 1,200 steps of warm-up,
then 30 batches of 1,000 steps; the median batch is the cost of a step, held under the aim of **0.5 ms on a mid phone**
(docs/architecture/technical-design.md#the-simulation). Measured 2026-12-24 on the dev desktop (Node, Windows), with the
causeway's Hollow (60 alive, the cap, from about step 6,000): **120–140 µs a step** on a quiet machine (the Hollow about
40 µs, their moving about 65 µs), up to 3× that while the desk is busy; a mid phone is some 4–6× slower, so 60 Hollow
already fill the aim. Before the Hollow: 4–7 µs. With the colossus's blows (M1.A5), fewer stand: 58 µs; 2026-12-25,
46–50 µs. **The boss fight** (card M3.D2), its second test: the Black Gate (`gate-1`) played by the guardian to the
Ashen Maw's entrance, then every step to its fall timed in batches of 250 (133 s, two roars, at most 15 Hollow alive
at once with its adds): **median 45–58 µs a step, worst batch 260–330 µs** (the first 750 steps after its entrance,
9 alive: likely the JIT and the collector under vitest, a plain Node run of them measures 82 µs), the slowest step
3.4 ms. Held under the aim on the desk; on a mid phone (4–6×) the median fits, the first seconds after the entrance
do not. In the browser: client.md#frame-time.
