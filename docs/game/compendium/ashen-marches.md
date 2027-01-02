# Compendium · The Ashen Marches

Style lines: [README](README.md#the-style-lines). The world is grey and rust; what matters glows: teal is ancient
power, gold is something to find.

## Resonance Fragment

`resonance_fragment` · pickup · 0.25 u · slots: `glow_energy` · nodes: `root`, `body` · sockets: none · clips: `spin`

- **Now:** a faceted teal crystal shard, all light (`glow_energy`), spinning and bobbing.
- **Source:** `source/resonance_fragment.glb`, by `pnpm rework` (M5.B4) from `draft/props/resonance_fragment.glb`
  (smart-assets: a Google image, a v2fun model, 2026-12-30; licence unchecked).
- **Redesign:** a shard of teal crystal with a spark inside, trailing motes as it drifts to the Wayfarer.
- **Image prompt:** A small floating shard of glowing teal crystal with a spark of light inside on grey ash.
- **3D prompt:** A stylized small elongated crystal shard 0.25 units long, faceted, origin at its centre. Under 600
  triangles.

## Ashstone

`ashstone` · pickup · 0.35 u · slots: `stone_dark`, `glow_ancient` · nodes: `root`, `body` · sockets: none · clips: `spin`

- **Now:** a low heap of dark stones split by amber cracks, the cracks on `glow_ancient`; it turns slowly with a small
  bob.
- **Source:** `source/ashstone.glb`, by `pnpm rework` (M5.B3) from `draft/props/ashstone.glb` (smart-assets: a Google
  image, a v2fun model, 2026-12-30; licence unchecked).
- **Redesign:** a dense dark stone shot through with warm amber veins, warm to the touch, the colossus's own material.
- **Image prompt:** A fist-sized dark stone with glowing amber veins lying in grey ash.
- **3D prompt:** A stylized rough dark rock 0.35 units across with a separate inset mesh of thin veins, origin at its
  base. Under 600 triangles.

## Relic Parts

`relic_parts` · pickup · 0.4 × 0.38 × 0.09 u · slots: `gold` · nodes: `root`, `body` · sockets: none · clips: `spin`

- **Now:** a toothed bronze wheel with a small cog and a runed rod bound across it, standing on its edge facing +z,
  turning with a small bob; at 500 triangles its teeth are mostly lost.
- **Source:** `source/relic_parts.glb`, by `pnpm rework` (M5.B4) from `draft/props/relic_parts.glb` (smart-assets: a
  Google image, a v2fun model, 2026-12-30; licence unchecked).
- **Redesign:** pieces of ancient mechanism: a toothed gold wheel, a bronze rod with runes, a small lens frame.
- **Image prompt:** A small bundle of ancient bronze and gold machine parts, a toothed wheel and a runed rod, on ash.
- **3D prompt:** A stylized small cluster of a toothed wheel, a short runed rod and a ring, 0.4 units across, origin at
  the base. Under 600 triangles.

## Crystal Lens

`crystal_lens` · pickup · 0.5 u · slots: `gold`, `glow_energy` · nodes: `root`, `body`, `lens` · sockets: none · clips: `spin`

Carried in both hands to the colossus (a relic, 05-exploration.md).

- **Now:** a teal crystal disc in an engraved gold frame, standing on its edge: the teal on `glow_energy`, the middle on
  `lens`; the simplifier's last pass leaves 254 rough triangles.
- **Source:** `source/crystal_lens.glb`, by `pnpm rework` (M5.B4) from `draft/props/crystal_lens.glb` (smart-assets: a
  Google image, a v2fun model, 2026-12-30; licence unchecked).
- **Redesign:** a palm-sized lens of perfect teal crystal in a gold frame engraved with the colossus's outline.
- **Image prompt:** A glowing teal crystal lens in an engraved gold frame resting on a stone workbench in a ruined workshop.
- **3D prompt:** A stylized round gold frame 0.5 units across holding a separate thick faceted crystal disc, origin at
  the centre. Under 600 triangles.

## Forgotten Shrine

`forgotten_shrine` · structure · 4 × 4 u, 4 u high · slots: `ruin`, `glow_discovery` · nodes: `root`, `altar`, `glow` · sockets: none · clips: `wake`, `spent`

- **Now:** a stepped platform, its steps at the front, two columns carved with standing figures at its back corners, an
  altar holding a gold bowl: the bowl is the light (`glow_discovery`, on `glow`), the altar on `altar`; 2.9 m wide and
  2.6 m high (the draft is deeper than wide). `wake`: the altar grinds up and the bowl lifts and swells; `spent`: it
  sinks back, small.
- **Source:** `source/forgotten_shrine.glb`, by `pnpm rework` (M5.B4) from `draft/environment/forgotten_shrine.glb`
  (smart-assets: a Google image, a v2fun model, 2026-12-30; licence unchecked).
- **Redesign:** a small open shrine of the last people: worn steps, two broken columns carved with walking giants, an
  altar holding a gold-rimmed bowl of light.
- **Image prompt:** A small ruined open-air shrine on an ash plain, worn steps, two broken columns carved with giants,
  a stone altar with a glowing gold bowl, isometric view.
- **3D prompt:** A stylized small ruined shrine 4 units square: a stepped stone platform, two broken carved columns, a
  central altar with a separate glowing bowl mesh. Origin at the platform's centre. Under 12,000 triangles.

## Ancient Workshop

`ancient_workshop` · structure · 6 × 5 u, 4 u high · slots: `ruin`, `glow_ancient` · nodes: `root`, `door`, `glow`, `lamp` · sockets: none · clips: `open`, `spent`

Also the hidden workshop's model (the hidden one is found off the map's route).

- **Now:** a stone house of the Keepers under a broken gabled roof, a bronze door in a round arch at the front (on
  `door`), a timber porch over a bench of gears and lenses, rubble round it; 4.7 m wide and 3.5 m high (the rubble
  makes the draft as deep as it is wide). Its two teal lamps either side of the door are its light (`glow_ancient`):
  the one by the door on `glow`, where the column of light stands, the other on `lamp`; the draft's lamps,
  0.25 m wide, are grown whole 2.9 times about their backs (`scale` on their regions) so they show from the game's
  camera, from its front's left (from the porch's side the porch hides them). `open`: the door slides into the wall and
  the lamps flare. `spent`: they sink to embers.
- **Source:** `source/ancient_workshop.glb`, by `pnpm rework` (M5.B9) from `draft/environment/ancient_workshop.glb`
  (smart-assets: a Google image, a v2fun model, 2026-12-30; licence unchecked): 2 M triangles to 11,206, the lamps'
  757 locked through the simplifier.
- **Redesign:** a workshop of the Keepers sunk into the ash: a stone arch with a bronze door, gears and lenses on a
  long bench under a collapsed roof, cold teal lamps still burning.
- **Image prompt:** A half-buried ancient stone workshop with a collapsed roof, a bronze door in a stone arch, gears and
  lenses on a bench, cold teal lamps glowing, isometric view, ash wasteland.
- **3D prompt:** A stylized half-buried stone building 6 by 5 units, a collapsed roof, an arched doorway with a separate
  sliding bronze door, a large bronze wheel on the outer wall, one large glowing teal lamp hung in the doorway, bright
  and plainly coloured. Origin at the floor's centre. Under 12,000 triangles.

## Hidden Settlement

`hidden_settlement` · structure · 8 × 8 u, 3 u high · slots: `ruin`, `cloth`, `dead_wood`, `glow_discovery` · nodes: `root`, `fire` · sockets: none · clips: `wake`

- **Now:** three small stone huts with cloth roofs and an awning on two poles each, turned to a ring of stones with a
  `glow_discovery` fire on crossed logs; crates, a broken wall at the back, the front corner left open. `wake`: the fire
  rises, overshoots and settles tall.
- **Draft** (2026-12-30): not imported (M5.B4): an L of walls with cloth awnings and no
  fire, the `fire` node the column stands on and the thing to find; the simple one stays (M5.B10; its 3D prompt sharpened).
- **Redesign:** the last camp of survivors in a ruin: patched cloth awnings, a cold firepit, wind chimes, drawings of
  the colossus on the walls. Empty, but someone was here.
- **Image prompt:** An abandoned survivors' camp in a stone ruin, patched cloth awnings, a firepit, wind chimes, chalk
  drawings of a walking giant on the walls, isometric view, ash wasteland.
- **3D prompt:** A stylized small camp 8 units square: three low huts of stone and wood with cloth roofs, a ring of
  stones in the middle with a separate bright glowing fire mesh (the camp's light, seen from above), a few crates, the
  front side open. Origin at the centre. Under 12,000 triangles.

## Ash ground

`ash_ground` · terrain · 1 × 1 u tile · slots: `ash`, `dry_grass` · nodes: `root` · sockets: none · clips: none

- **Now:** a thin slab, its surface 0.04 u above the origin, gently bumped inside while its edges stay flat (any two
  tiles meet without a step); `dry_grass` tufts, one small, then two, then three by variant (every variant uses every
  slot).
- **Draft** (2026-12-30): not imported (M5.B4): tried in the game: a raised block with
  earthen sides, 0.28 u high, whose seams outline every cell; the code tile stays (M5.B10; its 3D prompt sharpened).
- **Redesign:** soft grey ash with footprints, cinders and a few blades of pale grass.
- **Image prompt:** A top-down tileable texture of soft grey ash with cinders and sparse pale grass.
- **3D prompt:** A flat stylized ground tile exactly 1 by 1 unit and at most 0.05 units thick, lying flat (up is +Y), no
  raised sides, no kerb and no earth showing at its edges, its border level all round so any two tiles join without a
  seam; gentle bumps and a few grass tufts inside. Under 1,500 triangles.

## Ancient road

`stone_path` · terrain · 1 × 1 u tile · slots: `road`, `ash` · nodes: `root` · sockets: none · clips: none

- **Now:** a bed of ash to the edges (its top the ground's surface) and four cut-cornered slabs, a hair tilted, the
  joints between them as wide as those between tiles; each variant cracks a different slab in two.
- **Draft** (2026-12-30): not imported (M5.B4): tried in the game (stood up a quarter:
  the draft lies on its side): a slab 0.23 u thick, a kerb of blocks round its edge, every cell outlined; the code tile
  stays (M5.B10; its 3D prompt sharpened).
- **Redesign:** wide worn paving of the old pilgrim road, slabs tilted and cracked, ash drifted in the joints.
- **Image prompt:** A top-down tileable texture of an ancient cracked stone road half buried in grey ash.
- **3D prompt:** A flat stylized ground tile exactly 1 by 1 unit and at most 0.05 units thick, lying flat (up is +Y):
  four worn cracked paving slabs flush with its top, ash in the joints, no kerb or border of blocks, its edges level so
  any two tiles join without a seam. Under 1,500 triangles.

## Cliff

`cliff` · terrain · 1 × 1 u, 3 u high · slots: `cliff`, `ash` · nodes: `root` · sockets: none · clips: none

- **Now:** three strata of dark rock, each drawn in at its top (ledges, and joints between neighbours), a cap of ash
  to the edges with a ragged top so that a mass of cliffs reads as one plateau, a spur or two of rock through it.
- **Draft** (2026-12-30): not imported (M5.B4): a block 1.4 × 1 × 1, which a 1 × 3 u
  cell would have to stretch fourfold; the code block stays (M5.B10; its 3D prompt sharpened).
- **Redesign:** layered dark rock with ash on its ledges, cracks glowing nothing: the world here is dead.
- **Image prompt:** A layered dark rock cliff face with grey ash on the ledges, isometric view.
- **3D prompt:** A stylized cliff column 1 by 1 unit and 3 units tall (three times as tall as it is wide), layered rock
  strata, a jagged top with ash on it, four flat sides that join their neighbours' without gaps. Under 1,500 triangles.

## Ruined wall

`ruin_wall` · prop · 2 × 0.6 u, 2 u high · slots: `ruin` · nodes: `root` · sockets: none · clips: none

- **Now:** a stretch of wall of cut blocks, its top broken, 1.5 m long and 1.3 m high (the draft is thicker than the
  contract's 0.6 m allows), the dark stone in its texture.
- **Source:** `source/ruin_wall.glb`, by `pnpm rework` (M5.B4) from `draft/props/ruin_wall.glb` (smart-assets: a Google
  image, a v2fun model, 2026-12-30; licence unchecked).
- **Redesign:** a fragment of a city wall with a carved band of walking figures.
- **Image prompt:** A broken fragment of an ancient stone wall with a carved frieze of walking giants, on ash.
- **3D prompt:** A stylized broken stone wall 2 units long and 2 high, jagged top, a carved band. Under 1,500 triangles.

## Broken pillar

`broken_pillar` · prop · 1 × 1 u, 2.2 u high · slots: `ruin` · nodes: `root` · sockets: none · clips: none

A lone ruin cell (06-maps.md#the-legend); pillars in a row line the narrows like a fallen colonnade.

- **Now:** a fluted column on a square plinth, its top drum slipped, a carved band of walking figures, the dark stone in
  its texture.
- **Source:** `source/broken_pillar.glb`, by `pnpm rework` (M5.B3) from `draft/props/broken_pillar.glb` (smart-assets: a
  Google image, a v2fun model, 2026-12-30; licence unchecked).
- **Redesign:** a fluted column of the builders, snapped at two thirds, carved with a band of walking figures, a root
  from the ash climbing it.
- **Image prompt:** A broken fluted stone column on a square plinth in grey ash, its top drum slipped, a carved band of
  walking figures, isometric view, warm low light.
- **3D prompt:** A stylized broken stone column 1 unit wide and 2.2 high on a square plinth, the top drum tilted. Under
  1,500 triangles.

## Dead tree

`dead_tree` · prop · 3.2 × 2.5 u, 3.6 u high · slots: `dead_wood` · nodes: `root` · sockets: none · clips: none

- **Now:** a twisted grey tree, a wide crown of bare branches over its cell and its neighbours, roots spread in the ash
  (M5.B4: the draft's crown is as wide as the tree is tall, so the contract grew from 1 × 1 × 4).
- **Source:** `source/dead_tree.glb`, by `pnpm rework` (M5.B4) from `draft/props/dead_tree.glb` (smart-assets: a Google
  image, a v2fun model, 2026-12-30; licence unchecked).
- **Redesign:** a grey, twisted dead tree, its bark split, one small green bud hidden on a branch.
- **Image prompt:** A twisted dead grey tree on an ash plain with one tiny green bud, isometric view.
- **3D prompt:** A stylized twisted bare tree 4 units high with three branches. Under 1,500 triangles.

## Fallen statue

`fallen_statue` · structure · 3.4 × 3.4 u, 5.6 u high · slots: `stone`, `ruin` · nodes: `root` · sockets: none · clips: none

A landmark (01-world.md#landmarks): the statue of a kneeling Pilgrim, on a map's `L` anchor (the Hollow Ravine, the
Black Gate). The first hint that the colossus is not the first of its kind.

- **Now:** (2027-01-02) a colossus kneeling with its own broken head in its lap, every muscle and crack of the draft baked onto
  6,000 triangles (1024 px; docs/systems/reworks.md#carving), on a stepped plinth of cut stone from code that lifts it over the cliffs.
- **Source:** `source/fallen_statue.glb`, by `pnpm rework fallen_statue` from `draft/props/fallen_statue.glb` (licence unchecked).
- **Redesign:** a weathered statue of a colossus like the Last Pilgrim, kneeling with its head bowed, moss of ash in
  its carvings, its fallen head face up with closed eyes, roots from the ground climbing its braced arm, a dark empty
  socket where its core once glowed.
- **Image prompt:** A huge weathered stone statue of a kneeling colossus with a bowed back on a sunken plinth in a grey
  ash plain, its head fallen beside its knee, an empty socket in its chest, dusk light, isometric view.
- **3D prompt:** A stylized stone statue of a kneeling giant 5.5 units high on a square plinth 3.4 units wide and deep
  (the figure tall and narrow, no deeper than its plinth), back bowed forward, one arm braced on the ground, the other
  broken off, the head lying beside the knee. Under 1,500 triangles.

## Broken aqueduct

`broken_aqueduct` · structure · 7 × 2 u, 7 u high · slots: `ruin` · nodes: `root` · sockets: none · clips: none

A landmark (01-world.md#landmarks) on a map's `L` anchor (the Broken Causeway), its length along the route: the
builders once carried water across the marches.

- **Now:** (2027-01-01) from code: two bays of great arches on battered piers, each ring of its own stones, a dry channel and
  a tier of small arches over the first; the second bay's crown lies in blocks at the last pier's foot; 7 m high. The
  draft (M5.B4) was crumpled at a prop's budget and only 3.8 m.
- **Redesign:** a tall two-tier aqueduct of pale cut stone, its channel dry and choked with ash, one end collapsed
  into a heap of blocks, a thin dead vine hanging from the arch, carvings of walking figures on the piers.
- **Image prompt:** A ruined two-tier stone aqueduct across a grey ash plain, one end collapsed into fallen blocks,
  warm amber light, isometric view.
- **3D prompt:** A stylized ruined stone aqueduct 7 units long, 7 high and only 2 deep: two piers with an arch and a channel on
  top, a small upper tier, a third pier broken short, a leaning broken span. Under 1,500 triangles.

## Fallen rocks

`fallen_rocks` · structure · 6 × 3 u, 2.5 u high · slots: `cliff`, `ash` · nodes: `root`, `piece_1`, `piece_2`, `piece_3` · sockets: none · clips: `break`

The siege's obstacle (10-journey.md#the-siege).

- **Now:** three big split boulders (`assets/lib/rock.ts`), each with a slab and stones broken off it, ash drifted at their feet; `break`: in each third of
  the clip one cracks (a jolt), tips over and sinks into the ash as rubble, the middle one last.
- **Draft** (2026-12-30): not imported (M5.B4): one heap 1.6 × 1 × 1.5, which at the
  contract's 3 m depth spans 3.2 m of the 6 m road; the three boulders from code stay (M5.B10; its 3D prompt sharpened).
- **Redesign:** a rockfall across the road, cracked slabs and boulders, ash sliding off.
- **Image prompt:** A rockfall of huge cracked boulders blocking an ancient road in a ravine, isometric view.
- **3D prompt:** A stylized rockfall of three large separate boulders in a row, 6 units wide, 3 deep and 2.5 high, the
  biggest in the middle, ash at their feet. Under 1,500 triangles.

## Ash rubble

`ash_rubble` · prop · 1 × 1 u, 0.42 u high · slots: `ruin`, `road` · nodes: `root` · sockets: none · clips: none · 5 variants

Scenery at the cliffs' feet, round ruins and along the road's edge; walked through, never an obstacle.

- **Now:** four to six faceted stones half sunk in the ash, one of them big, a shard of paving tipped among them.
- **Redesign:** broken blocks of the old builders' masonry, a carved edge on one, ash in their lee.
- **Image prompt:** A small scatter of broken grey stones and a tipped paving shard on dark ash, isometric view.
- **3D prompt:** A stylized scatter of five broken grey stones of different sizes and one tipped paving shard, 1 unit
  across and 0.4 high, flat undersides. Under 400 triangles.

## Dry grass

`dry_grass` · prop · 0.7 × 0.7 u, 0.55 u high · slots: `dry_grass` · nodes: `root` · sockets: none · clips: none · 4 variants

Scenery in the lee of cliffs and ruins and in patches on the open ash; the client bends it before the wind.

- **Now:** a tuft of eleven to seventeen thin spikes leaning out from one root, the outer ones lower.
- **Redesign:** brittle straw-coloured grass, a few seed heads, broken stems at its rim.
- **Image prompt:** A tuft of brittle dry straw-coloured grass on grey ash, isometric view.
- **3D prompt:** A stylized tuft of dry grass, fifteen bent blades from one root, 0.7 units across and 0.55 high, each
  blade a thin closed spike. Under 200 triangles.

## The Black Gate

`black_gate` · structure · 16 × 4 u, 14 u high · slots: `stone`, `ruin_dark`, `glow_ancient` · nodes: `root`, `door_l`, `door_r` · sockets: none · clips: `open`

The end of the Ashen Marches (02-story.md).

- **Now:** (2027-01-02) the AI draft carved and baked (docs/systems/reworks.md#carving; 2048 px, 11,900 triangles): two towers of
  black stone banded in bronze, between them corroded bronze doors under an arch, a frieze of walking giants over it, the
  Hollow's violet burning in the cracks. The draft's arch is shut over a 5 m door, and the colossus (7 m wide, 14 m high) must
  walk through: the whole middle is drawn out to 8.8 m and split down its seam, so arch and frieze swing away with the doors
  (`open`: a shudder, then back on their outer edges) and the way is open to the sky, a teal line on the threshold (from code).
- **Source:** `source/black_gate.glb`, by `pnpm rework black_gate` from `draft/environment/black_gate.glb` (smart-assets, 2026-12-30; licence unchecked).
- **Redesign:** a vast gate of black stone and corroded bronze, older than the Hollow, sealed with violet corruption,
  carvings of the colossus walking through it.
- **Image prompt:** A vast gate of black stone and corroded bronze between two towers in a ravine, violet corruption in
  the cracks, carvings of a walking giant, a stone colossus approaching, isometric view, red sky.
- **3D prompt:** A stylized huge gate 16 units wide and 14 high: two towers and two separate door slabs between them,
  carved reliefs, cracks. No lintel, arch or wall over the doors: the opening, 9 units wide, is open to the sky (a
  colossus 14 units tall walks through). Origin at the centre of the threshold. Under 12,000 triangles.
