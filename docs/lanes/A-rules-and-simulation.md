# Lane A · Rules and simulation

The game without a picture: `packages/game-core` (the world, the step, the Wayfarer, the colossus, combat, the Hollow,
encounters, scripted players), `packages/worldgen` (modules along a route → a map, its checks), the rules in
`packages/shared/src/rules`, and the data of what it builds (schemas first).

**Owns:** `packages/game-core/**`, `packages/worldgen/**`, `packages/shared/src/rules/**` (except `assets.ts`),
`packages/game-data/data/{wayfarers,weapons,skills,colossi,supports,structures,upgrades,boons,enemies,resources,discoveries,memories,encounters,maps,regions,journeys,lessons}`.
**Shared hubs** (additive edits, fresh read first): `packages/game-core/src/step.ts` (one line per system),
`packages/shared/src/schemas/*.ts`, `tools/validation/src/kinds.ts` (one entry per kind), `references.ts`.

**Golden rules that bite here:** headless; determinism (no `Math.random`, `Math.sin`, dates; loops in stable order,
never over an object's keys or a `Set` filled in changing order); whole steps for every duration; content as data (no
tuning number in code, no content id in code: match roles, kinds, triggers, zones and primitives, ADR 0013); events out,
never a call into the interface. Content reaches `game-core` and `worldgen` as an argument, not by importing
`@ww/game-data`. Fair by construction: every attack warns ≥ 30 steps (≥ 60 for big areas), hits ≤ 35
(docs/game/07-fairness.md).

**When a golden hash changes:** on purpose → raise `RULES_VERSION`, re-pin, say why in the commit. Not on purpose → it
is a bug, even when all other tests pass.

**Models to look at** (beside this repository; read, never edit): `underkeep/packages/game-core` for the 60 Hz step,
the log, circles on a grid, attacks that warn and scripted players; `evobloom/packages/worldgen` for modules and
fairness checks. Plain typed arrays and a spatial hash, no ECS library.

**Verify:** `pnpm -F @ww/game-core exec vitest run <file>` while working, `pnpm quick` after each step, slow tests at
the end of a mechanic. Prefer properties ("never inside a wall", "every hit was warned") and golden runs to examples.

**Docs you keep:** `docs/systems/simulation.md`, `worldgen.md`, `combat.md`, `colossus.md`, `exploration.md`,
`journey.md`; the tables of GDD 03–10 when a number changes.

**Talks to:** B through state names, sockets, feet and radii (a clip is as long as the data says) · C through events
and the HUD projection · D through `run`, the map summary and the profile's rules.
