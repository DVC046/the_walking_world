# 0027 · AI reworks imported before the MVP, contract first

- Status: accepted (2026-12-31, the director) · Amends: 0005 · Superseded by: —

## Context

ADR 0005 kept every model simple and from code until a rework after the MVP. The director made detailed drafts of
29 assets from their Compendium prompts with AI tools (`draft/<family>/<id>.glb`, local): about 2 million triangles
each, every triangle's corners written apart, no normals, 8k PNG textures, metal-roughness maps; the characters
carry mesh2motion skeletons with generic clips. A phone cannot draw them, and the game relies on each asset's
contract (size, front, origin, nodes, sockets, clip names, slots), which the drafts know nothing of.

## Decision

The drafts come into the game **before the MVP, contract first**: the contract does not move for a draft, the draft
is made to fit it.

- **`pnpm rework <id>`** (`tools/pipeline/src/rework`) makes a draft the asset's **source**: weld, simplify to
  `REWORK_BUDGET` with meshoptimizer (keeping the texture's seams where it can), quarter turns to +Z, an even scale
  to the spec's `size` on the floor, creased normals, triangles cut onto the declared nodes (a static draft by
  region, a skinned one by bone) and onto a glow slot where the texture paints light (by hue), the gutters of the
  texture padded from its islands, the texture WebP at the budget's size. Only the base colour is kept: the client
  owns the look. (`pnpm import` is pnpm's own command, hence the name.)
- The source, `assets/<category>/<id>/source/<id>.glb`, is committed through Git LFS (at most 2 MB); `draft/` stays
  local. Re-running the import is deterministic, so a source is remade, never edited.
- A spec takes **`import`** instead of `build` and is held to `REWORK_BUDGET` (its slots to the simple budget's).
  `pnpm assets` reads the source back, checks the contract as for any model, adds the spec's clips and motion, and
  meshopt-compresses the glb; the manifest's `texture` says it is textured.
- **Phones first:** a texture may be smaller than the budget allows (the colossus 2048, not 4096).
- The game's clips stay the contract's (`*_wind` warnings included); a draft's own clips are not used unless a card
  maps them (M5.B8).

## Consequences

- The game code does not change for a rework; the client learns textures once (M5.C10).
- Each draft's family is one card (M5.B4–B7); a family is never half reworked (Compendium README).
- Simplifying 2 million triangles to a few thousand smears the texture where triangles stretch across its islands;
  padding hides most of it, and the sheet shows the rest (`pnpm asset <id>`).
- The simple specs are kept in git history, not beside the imported ones.
