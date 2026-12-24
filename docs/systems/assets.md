# Assets

`tools/assetkit`: simple low-poly models from code on a lasting contract (ADR 0005). The plan is in
docs/architecture/technical-design.md#assets; this page is what the code does now. The kit is isomorphic and headless
(no `fs`, no DOM, no three): I/O, sheets and the manifest belong to `tools/pipeline` (M0.B2). Ported from underkeep's
kit (M0.B1).

## The kernel

`src/kernel/`: a `PolyMesh` is positions and polygon faces, counter-clockwise seen from outside.

- **Primitives**, closed and welded, low poly by default (8 around): `box`, `bevelBox` (chamfered edges that catch
  the light: the main block), `plate` (a slab on y = 0), `prism` (an [x, z] outline raised along +Y, concave allowed),
  `lathe` (a [radius, height] profile turned around +Y), `cylinder` (a frustum; 4–6 segments make a post), `cone`,
  `dome`.
- **Transforms**, in place and chainable: `translate`, `scale` (a negative product turns the faces back outward),
  `rotate(yaw, pitch, roll)` by the deterministic `dsin`/`dcos`, `mirror(axis)`, `symmetric(axis)` (model one side,
  get both), `merge`, `weld`, `ground` (the lowest point to y = 0), and **`jitter(rng, amount)`**, which draws only
  from the `Rng` it is given: pass a named fork (`rng.fork('wear')`), never `Math.random` (golden rule 4).
- **`toMesh`** triangulates with **flat normals**: every face gets its own vertices and normal, so each facet reads
  as one plane of light. `hashMesh` is FNV-1a over the bytes.

## The spec

`defineAsset({ id, category, size, slots, nodes?, sockets?, detailed?, build })` (`spec.ts`):

- `id` snake_case, never renamed once published; `category` one of `ASSET_CATEGORIES`.
- `size` [width x, height y, depth z] in metres: the box the model fills, centred on the origin, its bottom on the
  floor, its front +Z (`ASSET_CONTRACT`).
- `slots` from `MATERIAL_SLOTS`, every one used and no other: a model names a slot, never a colour.
- `nodes`: moving parts, name → pivot. `sockets`: named points the game attaches to, name → point; a **colossus
  declares every one of `COLOSSUS_SOCKETS`** (ADR 0015). Directions and attachment fits: M0.B3.
- `detailed`: a rework, held to `REWORK_BUDGET` instead of `ASSET_BUDGET`.
- `build({ m, rng })` adds parts: `m.part(poly, { slot, node? })`; `rng` is the asset's own stream `asset/<id>`.

A wrong spec throws `AssetSpecError` at once, every problem in one sentence each.

## The checks

`buildAsset(asset, { strict })` (`build.ts`) runs `build`, flattens each part, merges them to one mesh per slot per
node (body first, then the nodes in the spec's order, each relative to its pivot), measures them and checks
(`checkAsset`). It refuses with `AssetBuildError`, one sentence per problem:

- the category's triangle and slot **budget** (`budgetOf`; `detailed` takes the rework's triangles, same slots);
- a slot used but not declared, or declared but unused; a part on an undeclared node, a node with no parts;
- a model **outside its declared size** on any axis, or filling less than half of it (`MIN_FILL`: the size is wrong);
  a model that only fits turned a quarter is told its front is +Z; one whose lowest point is above y = 0 floats;
- a socket outside the declared size.

`strict: false` returns the build with its `problems` instead (for a sheet of what is wrong). `assemble` is the same
measuring and checking for meshes that come from elsewhere (a rework's import, later).

## The glb

`toGlb(built)` (`glb.ts`, gltf-transform) writes one scene whose root node is named by the id and carries the body's
mesh; each node is a child at its pivot with its own mesh; each socket an **empty child** at its point. One primitive
per slot, the material named by the slot and nothing else (the client owns the look); POSITION and NORMAL, no
textures, no extensions. The root's extras carry `ww`: the `AssetInfo` (id, category, size, slots, nodes, sockets,
stats). The bytes depend only on the spec: two builds are byte-identical, and `glb.test.ts` pins the sample's size
and hash, so a change in the kit or in gltf-transform shows there. `readGlb(bytes)` reads a file back: what it says
of itself and what it holds, measured.

## The sample

`src/sample.ts`, `kit_sample`: a small reliquary using each feature once (three slots, a lid on its hinge, a gem
node, a socket, a mirrored band, jitter from a named fork). Only the kit's tests build it; no content names it.

## Not yet

Clips and declared motion (`MOTION_KINDS`), variants, the pipeline (`pnpm assets`, `pnpm asset <id>`, the manifest,
sheets): M0.B2. Sockets with directions and attachments: M0.B3. Reworks from a 3D tool (`source/*.glb`): after the MVP.
