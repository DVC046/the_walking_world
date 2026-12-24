# Simulation

`packages/game-core`: the game without a picture, a fixed 60 Hz step over plain state (ADR 0002). The design is in
docs/architecture/technical-design.md#the-simulation; this page is what the code does now.

## The world

`createWorld({ map, content, seed, start })` (`world.ts`) builds a world at step 0:

- **map** — a `SimMap`: `id`, `width` and `height` in cells (a cell is 1 m; x east, z north), the Wayfarer's
  `start`, the colossus's `route` (a polyline of ≥ 2 points). Worldgen's map (M0.A2) fits it; tests use the
  hand-written `TEST_MAP` in `fixtures.ts`. Cards add the fields their systems read.
- **content** — `Content`: the by-id records of every kind the rules read (wayfarers, weapons, skills, colossi,
  supports, structures, upgrades, boons, enemies, resources, discoveries, memories, encounters). The generated
  registry's `*_BY_ID` maps fit it as they are; `game-core` never imports `@ww/game-data`.
- **start** — `WorldStart`: the ids of the Wayfarer and the colossus, the boons and upgrades carried, the colossus's
  vitality carried from the last map (full when left out, never above its maximum).

It throws on content that is not there and on a map that cannot be walked (no size, a route of one point, a start or a
route outside the map): those are programming errors, not player states.

State now: `step` (steps done), `input`, `wayfarer` (position, velocity, facing, health), `colossus` (position,
heading, distance along its path, speed, arrived, feet, vitality, core energy; colossus.md), `colossusPath`, the boons and
upgrades held, `ended` (the map has ended), `events`, the named streams.
Angles are radians from north (+z) towards east (+x), from `datan2(dx, dz)`.

**Randomness:** `stream(world, name)` gives a named `Stream`, seeded from `<seed>/<name>`: adding a stream never shifts
another. A stream counts its draws (the hash covers seed, name and count) and does not fork further.

## The step

`step(world, frame)` (`step.ts`) empties the event buffer, sanitizes the frame, runs `SYSTEMS` in order and counts the
step. The order: **input** → wayfarer → colossus → hollow → movement → attacks → damage → pickups → wake → director →
objective. `input`, `wayfarer`, `colossus` (colossus.md) and `movement` run (below); each empty slot names the card that fills it. A card adds
its system as one line in its place; reordering changes every run (raise `RULES_VERSION`). `runSteps(world, count,
frames)` steps with frames from a function (tests, scripted players).

## Movement

Circles on the cell grid (ADR 0014). The map's `cells` (a worldgen `FLOOR` per cell; `SimMap` carries them,
`createWorld` refuses a map whose cells are not `width × height`): cliff and ruin block, and so does all off the map.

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
`packFrame` / `unpackFrame` turn a frame into one 41-bit safe integer and back (for the log, M0.A5, and the hash). The
input system keeps `held`, `pressed` (down now, up the step before) and `released` buttons.

## Events

`events.ts`: `EVENT_TYPES` lists every event (the technical design's list); `SimEvent { type, step, x, z, subject?,
amount?, ref? }` — `subject` an index into its table, `amount` a number, `ref` an id from the data. `emit(world, …)`
stamps the current step. `world.events` after `step` holds that step's events only; past `MAX_EVENTS_PER_STEP` (512)
events are dropped and counted in `world.eventBuffer.dropped` (a bug to fix, never a rule). Rendering, sound and the HUD
read them; nothing outside `game-core` writes the world.

## The hash

`hashWorld(world)` (`hash.ts`) is a 64-bit fingerprint (16 hex characters) of everything a run can change: the rules'
version, the seed, the map's id, the step, the input state, the Wayfarer, the colossus, boons, upgrades and the streams
(sorted by name). Floats are hashed by their exact bits (little-endian; −0 as 0; every NaN alike), so any drift shows;
content and map are fixed for a run and are not hashed here. A card that adds state adds it to `hashWorld` in a stable
order. `Hasher` is the streaming hash under it.

**The contract** (`step.test.ts`): equal seeds and frames give equal hashes over 10,000 steps; a different frame, seed
or step count changes it; the golden hash of 10,000 scripted steps on `TEST_MAP` is pinned with `RULES_VERSION` 3
(2 when the Wayfarer began to move, M0.A3; 3 when the colossus began to walk, M0.A4). When it changes on purpose: raise `RULES_VERSION`, re-pin, say why in
the commit. Not on purpose: a bug.

## Not yet

The input log, `run` to the end state, golden runs as files, a browser-equals-Node check and the cost of a step:
M0.A5. Drift cells slowing bodies to
70 %: M1.A4.
