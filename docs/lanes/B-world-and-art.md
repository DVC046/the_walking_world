# Lane B · World and art

What the world is made of: `tools/assetkit` and `tools/pipeline` (models from code), `assets/` (the specs), map modules
as data, the Compendium, and later sound recipes.

**Owns:** `tools/assetkit/**`, `tools/pipeline/**`, `assets/**`, `docs/game/compendium/**`,
`packages/game-data/data/{modules,sounds}`, `packages/shared/src/rules/assets.ts`.
**Shared hubs:** `packages/game-data/data/maps` and `regions` (with lane A), `apps/client/vite.config.ts` (asset serving).

**Golden rules that bite here:** assets are **simple low-poly from the kit** on a lasting contract (ADR 0005): ids,
slots, nodes, sockets and clip names never change once published; every asset has its Compendium entry, written
before or with it (now, redesign, image prompt, 3D prompt); budgets are tests (`ASSET_BUDGET`); deterministic bytes
(jitter only from a named `Rng`); materials are slots, never colours. A module passes `moduleProblems` and reads
clearly from the isometric camera.

**Look before you finish:** `pnpm asset <id>` writes a sheet at the game's angle; look at it, and at the asset in
the game on a phone (`pnpm dev:phone`). A model that does not read at 64 px from 50° above is not done.

**Models to look at** (read, never edit): `underkeep/tools/assetkit` and `tools/pipeline` (ported in M0.B1/B2),
`verdant_crown/assets` for low-poly building from primitives.

**Docs you keep:** `docs/systems/assets.md`, `audio.md` (from M5.B1); the Compendium entries; GDD 06 and 11 when a
rule changes.

**Talks to:** A through feet places, radii, sockets and clip names · C through the manifest, the slots and the
clips it plays.
