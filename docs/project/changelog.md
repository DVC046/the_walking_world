# Changelog

One line per card or piece of work, newest last: `- YYYY-MM-DD <card or area> (<name>): what, numbers`.
Append only (git merges it by union); read by grep; rotated to archive/ at each milestone gate.

- 2026-12-24 M0.D0a (dvc046): The repository and the tooling, from the evobloom base (itself from underkeep): pnpm workspace, Turborepo, TypeScript 7, Biome, Vitest, the board (`pnpm work`), sync, quick, quiet, the pre-push hook, generation and validation, CI by hand, the skills; renamed to @ww/, ports 5530/5535.
- 2026-12-24 M0.D0b (dvc046): The GDD (16 chapters) from the concept, the Compendium (colossus, Wayfarer, Hollow, Ashen Marches, effects, UI and audio: now, redesign, image and 3D prompts), the technical design, 25 ADRs, four lane briefs, the cards of M0–M5 and the outline beyond. Nothing waits on the director before the MVP; the remote is still to be created.
- 2026-12-24 M0.D0c (dvc046): Schemas (units, content, hollow, world) and the MVP's content as data (61 files, 140 text keys), worldgen, game-core and host as empty packages, the client shell (kit with boon cards and the carved-stone theme, four layouts, the colossus title diorama, settings, gallery), e2e on five screens and WebGL 2.
- 2026-12-24 M0.A1 (dvc046): The simulation's core in game-core: createWorld({ map, content, seed, start }) with a SimMap and the Content type, step(world, frame) over the ordered system list (input first, empty slots for the rest), the InputFrame with sanitizing, quantizing and 41-bit packing, the event buffer, named counted Rng streams, hashWorld over exact float bits, RULES_VERSION 1 and a pinned golden hash of 10,000 scripted steps. docs/systems/simulation.md written.
