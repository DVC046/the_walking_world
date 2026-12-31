# Assets

`tools/assetkit`: simple low-poly models from code on a lasting contract (ADR 0005). The plan is in
docs/architecture/technical-design.md#assets; this page is what the code does now. The kit is isomorphic and headless
(no `fs`, no DOM, no three): I/O, sheets and the manifest belong to `tools/pipeline`. Both come from underkeep
(M0.B1, B2).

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

`defineAsset({ id, category, size, slots, nodes?, sockets?, on?, clips?, motion?, variants?, detailed?, build })` (`spec.ts`):

- `id` snake_case, never renamed once published; `category` one of `ASSET_CATEGORIES`.
- `size` [width x, height y, depth z] in metres: the box the model fills, centred on the origin, its bottom on the
  floor, its front +Z (`ASSET_CONTRACT`).
- `slots` from `MATERIAL_SLOTS`, every one used and no other: a model names a slot, never a colour.
- `nodes`: moving parts, name → pivot. `sockets`: named points the game attaches to, and `on`: the sockets of
  another model this one goes on (below).
- `clips`, `motion`: below.
- `variants` (1 to `MAX_VARIANTS` = 8): looks of one contract (a ground tile's). `build` runs once per variant with
  `variant` set, each on its own stream (`asset/<id>`, then `asset/<id>#<n>`); every variant is checked as the first
  and a problem says which. An asset with clips or motion has one look.
- `detailed`: a rework, held to `REWORK_BUDGET` instead of `ASSET_BUDGET`.
- `build({ m, rng, variant })` adds parts: `m.part(poly, { slot, node? })`; `rng` is the asset's own stream.
- `import` instead of `build`: an imported rework (below), `detailed` of itself.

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

## Sockets and attachments

`sockets.ts` (ADR 0015). A socket is a bare point, or `{ at, dir?, node?, room? }`: its point at rest; its
**direction**, where an attachment's +Y points (any length but zero, kept of unit length; default up); the declared
**node** it moves with (the colossus's fist rides its arm; default the body); its **room**, [width, height along
`dir`, depth], the largest attachment it takes (default none). A **colossus declares every one of
`COLOSSUS_SOCKETS`**, a **character every one of `CHARACTER_SOCKETS`** (`hand_r`), each with its direction.

An **attachment** names the sockets it goes `on` (1 to `MAX_ON` = 4, the upgrades' `shows.sockets`); a weapon may
(the blade `on` `hand_r`); no other category does. Its origin, the centre of its base, sits on each socket, its +Y
along the socket's direction, its front as close to the body's +Z as the turn allows. `checkFit(body, part)` holds two
built assets' infos to each other, one sentence per problem, and `fitOn` throws `AttachmentError`: a socket the body
lacks, a socket without a room, an attachment larger than the room on any axis, a base not at y = 0 or an origin
outside its footprint. `sockets.test.ts` holds it.

`strict: false` returns the build with its `problems` instead (for a sheet of what is wrong). `assemble` is the same
measuring and checking for imported meshes (a rework's).

`pnpm assets` fits each attachment on every colossus, each weapon on every character (`fit.ts`): a misfit
fails, its build kept. Validation (`attachments.ts`) holds an upgrade's `shows.sockets` to its asset's `on`.

## Clips and motion

`clips.ts`, `motion.ts`. A **clip** is keyframes on the named nodes, of normalized length (t from 0 to 1; the client
stretches it to the state the simulation publishes): each key sets a node's `rotate` ([yaw, pitch, roll], as the
kernel's), `translate` (from its pivot) or `scale` and says how it gets there (`ease`: `step`, `linear`, `out-back`,
`bounce`). glTF interpolates linearly, so the easings are **baked** into LINEAR keys; every clip keys every channel any
clip moves, so each makes a whole pose. Clip names are the contract the Compendium's facts line writes; no category
requires any. Refused: a key outside 0–1 or closer than `MIN_GAP` (0.01) to the one before, a key that sets nothing,
an undeclared node, clips with no nodes.

A **motion** is a node moving on its own for ever (`MOTION_KINDS`): `spin` (turns per period), `pulse` (grows by
amount), `bob` (metres up and down), `slide` (out and back), `sway` (radians to each side, about x by default). The
spec names the kind and its period (≤ 60 s); the glb carries it as a looping animation `motion/<node>`. A motion and a
clip on the same node's channel are refused (they would fight).

## The glb

`toGlb(built)` (`glb.ts`, gltf-transform) writes one scene whose root node is named by the id and carries the body's
mesh; each node is a child at its pivot with its own mesh; each socket an **empty node by its name**, a child of
the node it moves with (else of the root), at its point and **turned from +Y to its direction** by the shortest arc
(straight down: half a turn about +Z), its extras `ww.socket`; the client finds it by name. One primitive
per slot, the material named by the slot and nothing else (the client owns the look); POSITION and NORMAL, no
textures, no extensions (an imported rework adds TEXCOORD_0 and its one WebP texture on every slot's material:
below). The root's extras carry `ww`: the `AssetInfo` (id, category, size, slots, nodes, sockets,
`on`, stats, clips, motion, variants). `readGlb` reads each socket back from its node: point, direction, node (the
room from the extras). Each clip is an animation by its name, each motion `motion/<node>`, LINEAR keys only.
Each further variant is a **scene of its own**, `<id>#<n>`. The bytes depend only on the spec; `glb.test.ts` pins
the sample's size and hash, so a change in the kit or gltf-transform shows there. `readGlb(bytes)` reads a file back
(what it says of itself, the first scene measured, its animations, its count of scenes).

## The sample

`src/sample.ts`, `kit_sample`: a small reliquary using each feature once (`pnpm asset kit_sample`).

## The game's assets

The Last Pilgrim (feet: `feet.test.ts`), its attachments, the Wayfarer, its blade, the ground kit, props, the
Hollow (the Stalker's legs fold: `crouch.test.ts`). `lib/pose.ts`: clips as whole poses. `lib/ground.ts`: `heightTile`; `SURFACE`: a tile's surface is 0.04 u up, so **the client
sets tiles 0.04 u low**. `module.test.ts` lays `marches_road_a` as the client does, finds no gap from above or the
game angle, draws the causeway from each role's first two modules.

The sites: their light on `glow`/`fire` (M2.C3's column) from the game camera (`sites.test.ts`).
The pickups: `spin` (`lib/spin.ts`) on `body`; told apart at 24 px (`pickups.test.ts`).

## The pipeline

`tools/pipeline` (Node, under tsx). Specs live in `assets/<category>/<id>/asset.ts` (the `@ww/assets` workspace
package), one `defineAsset(...)` each, its id the folder's name, its category the parent's; `assets/lib/` holds
helpers several specs share. A folder that breaks the layout is reported, not skipped silently.

- **`pnpm assets [--force]`** builds every spec to `.build/assets/<id>.<hash>.glb` (the first 10 hex digits of the
  bytes' SHA-256) and writes `manifest.json`. An asset whose sources are unchanged (its folder, `assets/lib/`, the
  kit, the pipeline, `packages/shared/src`, gltf-transform's version; cache in `.build/assets-cache.json`) is
  skipped; a changed one gets a new file and the old is removed; one that fails keeps its last good build in the
  manifest and says why. Nothing generated is committed.
- **`pnpm asset <id> [--view game|front|side|top|wire] [--baseline] [--diff]`** draws a review sheet to
  `.build/sheets/<id>.png`, even for a build that breaks its contract (`strict: false`): see below. `--baseline` keeps
  it in `.baselines/assets/`, `--diff` writes the changed pixels (`<id>.diff.png`) and their count.

## The manifest

`manifest.ts`, browser-safe (`@ww/pipeline/manifest`): `{ version: 2, assets: { <id>: entry } }`, sorted by id. An
entry: `file`, `hash`, `bytes`, `category`, `size`, `slots`, `nodes`, `sockets` (name → `{ at, dir, node?, room? }`), `on` (an attachment's), `clips`, `motion` (node →
kind and period), `variants` (the glb's scenes), `triangles`. `parseManifest` checks a fetched one; `modelUrl(m,
id)` throws on an unknown id (never a silent miss); `manifestUrl()` is `/models/manifest.json`.

## In the client

`assetsPlugin` (`vite.ts`, in `apps/client/vite.config.ts`): `pnpm dev` builds the assets at start and again when
`assets/` or the kit changes (a child process under tsx), serves `.build/assets` at `/models/` (the manifest
`no-cache`, the hashed glbs `immutable`; only plain names) and tells the page with the HMR event `ww:assets`.
`vite build` builds them first and copies them into `dist/models/`. The scene loads them: client.md#the-map.

## The sheet

A software renderer (`raster.ts`: flat shading, a depth buffer, `dsin`/`dcos`), so a sheet is the same pixels every
time and can be diffed. One sheet: the **game view** (yaw 45°, pitch 50°, fov 30°, ADR 0024) and the **front**, a
**wireframe**, the **numbers** against the budget (triangles, slots, draws, size and fill, nodes, sockets, motion, clips,
the glb's size and hash, every problem in the problem colour) with a 64 px thumbnail; then every **variant** at the
game's angle; then every **clip** as six moments of 64 px in black and white (`states.ts`: a state is told by its
outline and light, never by colour; glows rise over a `*_wind` clip and fade as it dies). The floor's tile grid, the
declared size as a dashed box, sockets as crosses and pivots as squares are drawn over each view. Slot colours
come from the client's material library (`rendering/materials/looks.ts`): a sheet shows what the game draws. An
attachment's sheet ends with its body bare and fitted, at the game's angle (`fitFrame`).

## The table and the tests

`pnpm gen` writes `docs/game/compendium/assets.md`: every spec as it builds now (triangles against the budget,
slots, nodes, sockets, clips, motion, variants; a broken one gets its row with its problem count). `assets/assets.test.ts`
holds every spec to its folder, budget and contract, to the same bytes twice, read back as built.

## Imported reworks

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

## Not yet

Card pictures and a `pnpm asset` command for scenes: when a card asks. KTX2 textures: when a texture's memory
shows on a phone.
