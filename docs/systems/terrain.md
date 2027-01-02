# The ground and the picture

How a map's ground is sculpted and painted, the giant's stone, and the last hand over the whole picture (the look pass,
2027-01-01). What the map holds (walls, trees, landmarks): client.md#the-map. The light: client.md#materials. The targets:
the paintings in `apps/client/public/art/web/` (11-art-direction.md).

## The relief

`rendering/map/relief.ts` (no three) turns the cells (docs/game/06-maps.md#the-legend) into one height field: the open
ground level to 3.5 cm where the simulation walks, the cliffs rising 3 m with a broken rim that never leans more than
`OUT` (0.25 m) over an open cell, the plateaus behind them rolling. In chunks of 12 m (`CHUNK`, four vertices a metre)
with a normal and `surf` a vertex: how much road, how deep into the cliff, how much drift, how open to the sky (the shade
at a cliff's foot). Chunks meet exactly (relief.test). `Terrain.tsx` holds the chunks in view in 64 slots of one geometry:
**one draw and one shadow** whatever the map; a chunk is built once, a few a frame.

## The textures

`pnpm ground [names] [--size=384]` (`tools/pipeline/src/ground/bake.ts`, ~50 s for all at 1024): flagstones in courses,
some split, some sunk; ash with ripples, grit and, here and there, a dry crust cracked; rock in beds broken by fractures;
each one seamless height field with its colour, normals and shade read from it, seeded, no source picture. Two WebP a
surface in `public/art/ground/`: `<name>.webp` (colour) and `<name>_nh.webp` (normal x, y, height). `noise.webp`: stains,
clouds and wind in r, g, b, which every effect shares too (`noiseMap`, effects.md#the-light). Look at a bake before it is
committed: what repeats shows first. `pnpm ground:cliff` (`cliff-face.ts`, ~20 s): the cliffs' walls, the cliff's AI draft seen
square on from three sides, laid side by side into one strip that meets itself (`cliff`, `cliff_nh`); of `rock` only the colour is left, on bare tops.

## The material

`ground-material.ts`, one TSL material: the higher of slab and ash shows, so a slab's edge comes out of the ash and never
fades; rock on what is steep, read from the side its face looks to. What must not repeat is laid over in metres of the
world: stains, cloud shadows, dust low before the wind. Two pools of light on it, `setPool('wayfarer' | 'core', …)`: the
Resonator's round the Wayfarer and the core's under the giant; no light is added to the scene for them.

**Strewn on it** (`pieces.ts` `strewer`): rubble (`ash_rubble`) at cliffs' feet, round ruins and along the road's edge,
dry grass (`dry_grass`) in their lee and in beds; from a stream of its own named by the map. Scenery: walked through. The
grass bends in the vertex stage before the gusts the dust runs on.

## The giant

`rendering/materials/living-stone.ts`: over the carved paint and its normal map (reworks.md#carving), worked out at the body at
rest: grey where the draft is cream, moss on what looks up (high on the body), ash on the feet, the core's light breathing in
some of its darkest joints, and its two eyes lit under the brow (placed by hand: a new source moves them). What has a colour of
its own (crystals, gold, roots) keeps it. Nodes first used inside a TSL `select` are nought outside it: blend with `mix`.

It looks at the Wayfarer (`gazeAt`, `game/colossus/pose.ts`): the head turns up to 36° aside and bows to what is near, over its
clips, and lets go while it strikes.

## Contact

`game/Contacts.tsx`: one batch of soft dark rounds under the Wayfarer, each Hollow and the giant's planted feet, so that
nothing floats where the sun's shadow falls away from the body or the frame governor has put it out.

## Masonry

`rendering/materials/masonry.ts`: what is built in code (the aqueduct, the Black Gate) has no texture; its stone is laid in
courses in the material, by the model's own metres: a tone a block, dark joints with a lit lip, streaks, ash on what looks
up. Metal and light keep their slot's look. `builtStone` takes either: a carved draft (the Black Gate) keeps its paint, and
the violet in it burns in slow waves. `carved`: an imported statue's paint read as light and dark only.

## The clearing

The rest, the sanctuary and the story stand in `rendering/scene/Clearing.tsx`: a map of its own (`layout.ts`: a road, ruins,
rock apart) drawn by `Ground` in the map's air and grade, its bodies dressed as in the game (`sceneBody`). The cameras there
are low, so a sky shows: `SkyDome.tsx` (banked cloud, the light under it, three ranges of hills; every pattern a whole number of times round, or its ends show). `Terrain`'s `low` gathers the
ground about the scene's middle. At rest the giant sits sunk to its elbows in the ash
(`rest`, and `SUNK` m more); in the sanctuary it stands (`RestCanvas` `stance`), so that what is built on its fists shows.

## The picture

`rendering/post/Grade.tsx`: the scene is drawn to a texture in full light; its glows spill (bloom from 0.95 up, a quarter of
the side), then the sky's grade (`SkyLook.grade`: what shade and light are multiplied by, saturation, exposure, the
corners), on three's neutral tone mapping (it keeps the palette's hues, so a warning is the interface's ember). Two
pipelines, with the bloom and without: the governor sheds it (performance.md#the-frame-governor). `&pin` (development) holds
the best of everything for a picture.
