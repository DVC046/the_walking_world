# Compendium · The Wayfarer

Style lines: [README](README.md#the-style-lines). The player looks at the Wayfarer all journey from above: the **hood,
the cloak's shape and the bright resonator** are the character; the face is barely seen.

## The Wayfarer

`wayfarer` · character · 1.7 u high, radius 0.4 (0.95 × 0.8 u with the cloak) · slots: `cloth`, `glow_resonator` · nodes: `root`, `body`, `head`, `arm_l`, `arm_r`, `leg_l`, `leg_r`, `cloak`, `resonator` · sockets: `hand_r`, `back`, `chest` · clips: `idle`, `run`, `attack`, `dash`, `burst`, `mark`, `interact`, `hurt`, `fall`, `rise`

- **Now:** a hooded pilgrim in a sand cloak with teal hems, leather straps, a satchel and wrapped boots, the bronze
  Resonator on the chest with its teal light (`glow_resonator`, a few triangles), all on one texture (`cloth`). Posed
  out of the draft's T-pose, the arms down; **skinned smooth**: each vertex on its two strongest nodes, so it bends at
  the shoulders and hips; the cloak's back panel blends onto `cloak` from the shoulders down (its hem streams in `run`
  and `dash`), the Resonator rides its node alone. Left is −x, as the colossus's (the draft's own left is +x).
  `hand_r` holds the blade forward and a little down at the draft's hand; `back` and `chest` as before. The clips are
  the game's own, unchanged (M5.B5: the cloak's spread made the box 0.95 wide, from 0.8).
- **Source:** `source/wayfarer.glb`, by `pnpm rework` (M5.B5) from `draft/characters/wayfarer.glb` (smart-assets: a Google
  image, a v2fun model, mesh2motion's rig, 2026-12-30; licence unchecked).
- **Redesign:** a young pilgrim of the last people, small and determined. A hooded travel cloak of weathered sand
  cloth with teal-stitched hems, layered leather straps and a satchel, wrapped boots, bracers. On the chest a round
  Resonator of old bronze and gold with a teal crystal at its centre, its light catching the hood's inside. A scarf
  half covers the face; two bright eyes show. Charm: a small carved stone charm of the colossus hanging from the belt.
- **Image prompt:** A small hooded pilgrim in a weathered sand-coloured cloak with teal-stitched hems, leather straps
  and a satchel, a glowing round bronze and teal Resonator on the chest, a long thin blade in hand, standing on grey
  ash beside the enormous stone hand of a giant, isometric view from above, dim amber sky.
- **3D prompt:** A stylized small hooded traveller, 1.7 units tall, facing +Z, standing in a relaxed ready pose. A
  long hooded cloak of thick cloth split at the back into a separate mesh, leather straps across the chest, a small
  satchel, wrapped boots and bracers. A separate round bronze disc with a glowing teal crystal on the chest. A scarf
  over the lower face, two eyes visible under the hood. Hands empty, the right one shaped to hold a blade. Separate
  meshes for the head, arms, legs and cloak with pivots at the joints. Under 12,000 triangles.

## The Wayfarer's Blade

`wayfarers_blade` · weapon · 1.1 u long · slots: `metal`, `glow_energy` · nodes: `root`, `edge` · sockets: `hand_r` · clips: `swing`

- **Now:** a slender curved blade of pale steel with a teal fuller (`glow_energy`, on the `edge` node), a bronze
  guard of clawed fingers, a wrapped grip and a round pommel, on one texture. It points +Y from the pommel at the origin,
  as every attachment along its socket (the draft leaned in its picture: stood up by `rotate`). `swing`: it follows
  the arm, with a teal arc trail from the client; its own clip stretches the glow a little.
- **Source:** `source/wayfarers_blade.glb`, by `pnpm rework` (M5.B5) from `draft/weapons/wayfarers_blade.glb`
  (smart-assets: a Google image, a v2fun model, 2026-12-30; licence unchecked).
- **Redesign:** an ancient Keeper's blade, slightly curved, pale steel with a fuller of teal light, a bronze guard shaped
  like two colossus hands meeting, a grip wrapped in leather.
- **Image prompt:** A slender slightly curved ancient sword of pale steel with a glowing teal line along the blade, a
  bronze guard shaped like two great stone hands, leather-wrapped grip, on grey ash.
- **3D prompt:** A stylized slender slightly curved sword, 1.1 units long, pointing +Y from the pommel at the origin. Pale
  steel blade with a separate thin inset strip along its length for an emissive edge, a bronze crossguard shaped like
  two hands, a leather-wrapped grip and a round pommel. Under 2,000 triangles.
