---
name: asset
description: Make or rework a The Walking World asset — simple low-poly models from code with the in-house asset kit, on the lasting contract of their Compendium entry (size, front, slots, nodes, clips), and the entry itself (now, redesign, image prompt, 3D prompt) for a later detailed version. Use for "make the Stone Knuckles", "a model for the Screamer", "the ravine needs a fallen statue", "write the prompts for …", "replace the colossus with this detailed model".
---

# Assets: simple now, detailed later

Decision: docs/adr/0005-simple-low-poly-assets-on-a-lasting-contract.md. Look: docs/game/11-art-direction.md. Kit and
commands: docs/systems/assets.md (built by M0.B1, B2, B3). Entries: docs/game/compendium/ (its README has the contract,
the budgets, the style lines and the steps of a rework).

## Make a simple asset

1. **Its entry first** (`grep -n "<id>" docs/game/compendium/*.md`). New asset: write the whole entry in the form of its
   neighbours: the facts line, **Now**, **Redesign**, **Image prompt**, **3D prompt** (≤ 2,000 characters). The redesign is
   what the asset *should* be one day: forms, wear, materials, motion, one detail with charm.
2. **Spec:** `assets/<category>/<id>/asset.ts` with `defineAsset`: size, slots, nodes, sockets, clips, variants, exactly as the
   facts line says.
3. **Build the "Now":** few primitives, flat shading, big shapes. Ask of every part: does it change the outline at 64 px, tell a
   state, or carry a colour with meaning? If not, leave it to the redesign.
4. **Move:** clips on named nodes, with squash and overshoot; a warning must read from the outline alone.
5. **Look once:** `pnpm asset <id>`, one sheet. The outline at game distance; the states in black and white; next to the other assets
   of the map; an attachment on the colossus on its sockets.
6. **In the game:** the screenshot of a map with it, on the phone.
7. **Verify:** the asset tests (budget, contract, equal bytes) and `pnpm quick`; `pnpm gen` renews the asset table.

More than one session for one simple model means it is too detailed.

## Replace it by a detailed one

Only when the director asks for the rework (after the MVP, docs/roadmap-full.md). Follow
docs/game/compendium/README.md#reworking-an-asset: source under `source/` (Git LFS), licence and tool noted, the same id, size,
front, origin, nodes, clip names and slots, `REWORK_BUDGET`. No game code changes; if some must, the contract was broken.

## Rules

- Slots, never colours; `glow_*` slots only where the game drives them.
- Deterministic: named `Rng` forks, no `Math.random`; other assets keep their bytes.
- Props never look like a pickup or danger, never block a way, never hide one.
- An attachment fits its socket; a Hollow is modelled at its data's radius; the colossus's feet land on the data's places.
- The entry is in the same commit as the asset.
