# Imported reworks

ADR 0027: the AI drafts in `draft/<family>/<id>.glb` (local, gitignored) come in contract first. A spec takes
`import` instead of `build` (`imported.ts`): the `slot` its surface is on; a `glow` slot and the `hues`
(degrees, round the wheel) whose saturated, bright texels go on it; `turn` (quarter turns to +Z); the `node` the
rest rides; `regions` (node → box, a static draft) or `bones` (bone → node, a skinned one; an unnamed bone follows
its parent); `crease` (45°); `triangles` and `texture` below the budget (phones first); `draft` (another file).

**`pnpm rework <id> [--from <glb>]`** (`tools/pipeline/src/rework`; pnpm's own `import` took the name): the draft
flattened (`draft.ts`: its base colour only), welded by place and uv, simplified to `REWORK_BUDGET` with
meshoptimizer (keeping the uv seams, then across them weighing the uvs, last by clustering: `mesh.ts`; a small light, its
glowing triangles at most `SMALL_LIGHT` of the budget, locked through every pass: `lockOf`, card M5.B9), turned,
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
their Compendium entries, card M5.B10); `ancient_workshop` (M5.B9: its lamps, ~760 of 2 M triangles, locked
through the simplifier, then grown whole by `scale` on their regions, which grows a region about its
node's pivot once cut). A draft on its side (`stone_path`'s) is stood up before `--from`:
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

## Mending

The drafts' unwrapping is torn: on every imported model 12–43 % of the surface has texels stretched over five times or
packed far off the rest's density (the Pilgrim ~35 %), seen as smears. `tools/pipeline/src/mend.ts` finds those triangles
when the asset is built, gives each its own vertices and writes the colour its corners had in the texture to `_MEND`
(rgb, 1); the material shows that instead of the texel (`library.ts`, `merge.ts`). No texture is changed.

## Characters and the Hollow (card M5.B5)

Contract first (the director, 2026-12-31): the AI rig only cuts the mesh onto the contract's nodes; the game's own clips
play, `*_wind` included. The spec's `import` grows for them (`imported.ts`, `checkImport`):

- `pose`: bone → a turn (radians about x, y, z of the draft) about where it stands at rest, its children following; every
  vertex moves by its four strongest bones blended by their weights (`repose.ts`), so a T-posed draft comes down to the
  contract's rest smoothly (the arms down, the Stalker's hunch). `draft.ts` keeps each bone's rest place (its inverse
  bind matrix) and four influences a vertex.
- `smooth`: the weights kept onto the nodes, two a vertex (`nodeSkin`, a mesh's `skin`: [a, b, wa, wb], a and b the root
  then the declared nodes in order), written as the glb's `_SKIN`. Only the Wayfarer: the Hollow stay rigid (the crowd bakes
  each part's matrix). A region of a smooth import rides its node alone, or with `fade` (metres) blends into it by its depth
  inside the box (the cloak hinged at the shoulders).
- `rotate` turns the whole draft first (the blade drawn leaning); `glow.node` puts the glowing triangles on a node (the
  blade's `edge`); `skin` names a rigged draft whose weights a static one takes, nearest point to point, the two boxes
  fitted (`transfer.ts`: the Stalker's rig rebuilt its mesh torn into borders no simplifier takes under ~18,000
  triangles; its static twin simplifies to 3,759; slow: 7 min for 6 M vertices).
- `pnpm rework` prints where each bone the spec names stands, posed and fitted: a node's first is the pivot its spec
  declares, the hand the socket's point. The draft's left (+x) is the contract's right: map by place, not by name.

The client skins a smooth body to its two nodes (`smoothSkin`, `merge.ts`: the nodes follow the parts as bones); the
sheet bends it the same (`trianglesOf`'s joints). A WebGPU pipeline takes eight vertex buffers: a textured skinned body
(position, normal, uv, two skin buffers, the kit's look, light and `trim` = [metalness, dim]) has eight, and the crowd
drops its normals (it shades its faces flat). Imported: `wayfarer`, `wayfarers_blade`, `hollowling`, `ravager`,
`screamer`, `hollow_stalker`; their boxes and slots changed to the drafts' (Compendium). The Screamer's flower is its `sac`,
carried by the neck's turn in its clips.

## Carving

`import.carve` (2027-01-02; `carve.ts`, `solid.ts`, `bake.ts`): the full draft's look on a low model whose every part is
closed and rigid, so nothing stretches and no cut shows an inside. The draft (2 M triangles) becomes a field of distances
on a grid of `voxel` m, its pinholes up to `holes` taken as shut; the field is cut onto the nodes (`regions` boxes, `cut`
planes, else the rig's weights), a limb and the body both keeping stone under the surface in the `joints` balls; each
part is drawn again, what nobody sees dropped (`wholePieces`), all simplified under one error (`simplifyTogether`: the parts
a tenth of a millimetre apart, or the cuts they share lock the simplifier and the outside crumples), unwrapped (watlas) and
baked on six workers: colour with the field's shade, and a normal map in the frame three finds without tangents. Inside a cut it
paints stones of its own. Limbs are carved as sculpted, then posed whole. `warp` sets a static draft in its box axis by axis.

- `REWORK_TEXTURE=512 pnpm rework <id>` for a shape (about 50 s the giant, 30 s the rest); whole at 2048 px 90 s and 42 s.
- In the client the normal map is `carveLight` (`library.ts`), kept apart on load so that a slot's material is still shared.
- Carved: `last_pilgrim`, `black_gate`, `fallen_statue`. The others can follow when their drafts meet their contracts.

## The colossus and its attachments (card M5.B6)

The Last Pilgrim's feet are the simulation's (`colossi/last_pilgrim.json`): the model stands on them, not they under it.

- `pose` does the bulk: the limbs turned at the shoulders and hips into the data's stance, each wrist and ankle turned
  back so fists and soles stay flat. `shift` (metres) moves the fitted draft so its feet, not its box, are centred.
- `feet` (node → x, z) does the last centimetres: once cut, each limb moves so its lowest point is on the floor and
  the middle of what touches (`contactOf`, assetkit: the points within `CONTACT_BAND`, 0.2 m, of its lowest) is on
  its place; a smooth body's vertices by the limb's weight in their skin, so no seam opens. `pnpm rework` prints how far
  each moved: what the pose left to do (the Pilgrim's ≤ 0.16 m). feet.test.ts measures with the same `contactOf`.
- `crop` (a box of the draft's space) keeps one of a pair the picture made (the Quake Fists' two gauntlets).
- `blend` (node → how, card M5.B12) keeps a smooth body's bends to its joints. mesh2motion weighs half the Pilgrim's
  chest to each arm and fuses each arm to its flank from the shoulder to the hip: a big swing stretched that seam into
  sheets metres long. `band` [from, to] redraws a node's weight over that range of the draft's (`narrowSkin`: the
  Pilgrim's arms from 0.55, so the half-weighted chest stays on the body); `bend` (metres) cuts a seam triangle further
  than that from the node's joint wholly onto the side most of its corners ride (`cutSeams`: the arm leaves the flank,
  no sheet; 1.8 m, the shoulder still bends). The slam's fists go over its head again (2.25 rad). Tried and dropped: a
  reach about the limb's bones (the fists are wider than the flank is far). The Ashen Maw's slivers are at its neck
  (body and head), not its forelegs: neither serves it (debt.md).
- `clear` (boxes of the finished body) takes out what is inside them, and `build` may stand beside `import`: parts from code on
  slots of their own, riding the import's nodes (the statue's plinth, the Gate's threshold).
- The Pilgrim no longer uses `blend`: it is carved (#carving). A source over 2 MB is written meshopt-compressed (`compress.ts`), as the download is;
  `readSource` decodes it. A source may weigh 4 MB (the Pilgrim's: 30,000 triangles, 2048 px and its normal map, 2.2 MB).
- The colossus is smooth: its sight fade (ColossusActor.tsx) fades a smooth vertex by its strongest node, a bone after the
  parts (`SkinnedBody.nodes`, merge.ts).

Imported: `last_pilgrim`, `crystal_turret`, `quake_fists`, `stone_knuckles` (their Compendium entries say how and why).

## The boss (card M5.B7)

The Ashen Maw is smooth, as the colossus is (BossActor.tsx skins it by `skinBySlot`). A region with `glow` takes only the
glowing triangles in its box (`split.ts`): its weak points are the shoulder blisters' light, the flesh round them on its
bone; drawn alone on their own material (its texture kept, `mapOf`), they ride their forelegs in the asset's clips
(the leg's turn about its shoulder, `ride`). Its clips are the contract's, written for the draft's body on four legs;
a smooth body scales no node but a rigid one (the blisters) or its joints tear. Imported: `ashen_maw` (Compendium).

Not yet: KTX2 textures, when a texture's memory shows on a phone.
