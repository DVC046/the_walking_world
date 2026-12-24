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
heading, distance along the route, vitality, core energy), the boons and upgrades held, `events`, the named streams.
Angles are radians from north (+z) towards east (+x), from `datan2(dx, dz)`.

**Randomness:** `stream(world, name)` gives a named `Stream`, seeded from `<seed>/<name>`: adding a stream never shifts
another. A stream counts its draws (the hash covers seed, name and count) and does not fork further.

## The step

`step(world, frame)` (`step.ts`) empties the event buffer, sanitizes the frame, runs `SYSTEMS` in order and counts the
step. The order: **input** → wayfarer → colossus → hollow → movement → attacks → damage → pickups → wake → director →
objective. Only `input` does anything yet; each empty slot names the card that fills it. A card adds its system as one
line in its place; reordering changes every run (raise `RULES_VERSION`). `runSteps(world, count, frames)` steps with
frames from a function (tests, scripted players).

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
or step count changes it; the golden hash of 10,000 scripted steps on `TEST_MAP` is pinned with `RULES_VERSION` 1.
When it changes on purpose: raise `RULES_VERSION`, re-pin, say why in the commit. Not on purpose: a bug.

## Not yet

The input log, `run` to the end state, golden runs as files, a browser-equals-Node check and the cost of a step:
M0.A5. The Wayfarer moving: M0.A3. The colossus walking: M0.A4.
