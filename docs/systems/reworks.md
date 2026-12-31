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
(`compress.ts`) and the manifest's entry says `texture` (px). The client's loader decodes meshopt; it draws the
texture from M5.C10. The sheet colours each triangle by its texel. A source that is a Git LFS pointer says
`git lfs pull`. Imported: `broken_pillar`, `ashstone`.

Not yet: KTX2 textures, when a texture's memory shows on a phone.
