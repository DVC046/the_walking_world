# Imported reworks

ADR 0027: the AI drafts in `draft/<family>/<id>.glb` (local, gitignored) come in contract first. A spec takes
`import` instead of `build` (`imported.ts`): the `slot` its surface is on; a `glow` slot and the `hues`
(degrees, round the wheel) whose saturated, bright texels go on it; `turn` (quarter turns to +Z); the `node` the
rest rides; `regions` (node → box, a static draft) or `bones` (bone → node, a skinned one; an unnamed bone follows
its parent); `crease` (45°); `triangles` and `texture` below the budget (phones first); `draft` (another file).

**`pnpm rework <id> [--from <glb>]`** (`tools/pipeline/src/rework`; pnpm's own `import` took the name): the draft
flattened (`draft.ts`: its base colour only), welded by place and uv, simplified to `REWORK_BUDGET` with
meshoptimizer (keeping the uv seams, then across them weighing the uvs, last by clustering: `mesh.ts`), turned,
fitted evenly to `size` (footprint centred, lowest point on the floor), creased normals, cut onto nodes and slots
(`split.ts`: a triangle glows when two of four points sampled on it do), the texture's gutters filled from the
draft's islands so stretched triangles sample stone, WebP at the size (`texture.ts`). It writes
`assets/<category>/<id>/source/<id>.glb` (Git LFS, ≤ 2 MB) as the kit writes a glb, prints one line (triangles,
the pass, scale, glowing, KB) and every contract problem; tune the spec, run it again. `rework.test.ts` pins each
step and the whole on a draft made in the test.

The pipeline's `loadAsset` reads the source in (`readSource`, `withSource`; the texture decoded for the sheet);
`buildAsset` checks it as any model and adds the spec's clips and motion; `pnpm assets` meshopt-compresses it
(`compress.ts`) and the manifest's entry says `texture` (px). The client's loader decodes meshopt. The sheet colours each triangle by its texel. A source that is a Git LFS pointer says
`git lfs pull`. Imported: `broken_pillar`, `ashstone` (M5.B3); the pickups, `ruin_wall`, `dead_tree`,
`fallen_statue`, `broken_aqueduct`, `forgotten_shrine` (M5.B4; the drafts that could not meet their contracts, and why:
their Compendium entries, cards M5.B9, M5.B10). A draft on its side (`stone_path`'s) is stood up before `--from`:
`turn` turns only about +Y.

## In the client

Card M5.C10: every slot of an imported glb carries its one texture (`mapOf`, `rendering/materials/library.ts`), so
the game draws it as any model, one batch or skinned mesh a texture. `kitMaterial(name, lit, map)`: the texel at the
vertex's `uv` is the colour, the slot's roughness and metalness stay, shaded smooth on the draft's creased normals;
lit, a glow slot keeps the texel's hue at its slot's brightest channel, on its uniform. `library.textured(slot, map)`
does the same for a slot alone (made once a texture; `dress` gives it). `mergePieces` carries `uv` when any piece
has one. Where: `pieceLooks` gives each look's `map`; `Ground.tsx` splits a family by texture (the broken pillar its
own batch: one draw and one shadow more); `kitLook` makes an imported landmark one lit object, glows included;
`skinBySlot` one skinned mesh for the parts from code and one a texture (`<root>/kit#<n>`, one skeleton); the
Hollow's crowd its textured kit (faces flat: its vertices move, its normals do not); `Pickups.tsx` (the ashstone).
`window.__game.scene('*')` marks a textured material `#`. The stage (`/?stage`) stands every imported rework by the
walk's start; `sites.spec` finds the pillar and the dropped ashstone on the causeway on their textures. 2026-12-31:
the stage 68 draws (85 with M5.B4's, 48k triangles), the causeway's start 26 (150 the budget).

Not yet: KTX2 textures, when a texture's memory shows on a phone.
