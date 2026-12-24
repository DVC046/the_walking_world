# 0005 · Simple low-poly assets on a lasting contract

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The concept describes a stylized, painterly epic fantasy with a hero colossus of stone, tissue, roots and crystal. The
director asked to keep the in-house assets simple and low-poly now, because they may be reworked in detail later, while keeping
detailed instructions and prompts for that rework in the Compendium.

## Decision

Every model of the MVP is built from code with `tools/assetkit`: few primitives, flat-shaded, materials by slot, no
textures. Each asset has a **contract** (id, category, size, front, origin, slots, nodes, sockets, clips) and a Compendium entry
(now, redesign, image prompt, 3D prompt). Game code relies only on the contract. A rework replaces the build with an imported
model behind the same id.

## Consequences

- Art never blocks the game: a model takes an hour, not a week.
- The rework can start from any entry without asking, and changes no game code.
- Budgets (`ASSET_BUDGET`, `REWORK_BUDGET`) and the Compendium are tests.
- The MVP's look rests on scale, silhouette, light, glow and motion, not on detail (docs/game/11-art-direction.md).
