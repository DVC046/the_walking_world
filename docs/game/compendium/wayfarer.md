# Compendium · The Wayfarer

Style lines: [README](README.md#the-style-lines). The player looks at the Wayfarer all journey from above: the **hood,
the cloak's shape and the bright resonator** are the character; the face is barely seen.

## The Wayfarer

`wayfarer` · character · 1.7 u high, radius 0.4 · slots: `cloth`, `leather`, `skin`, `metal`, `glow_resonator` · nodes: `root`, `body`, `head`, `arm_l`, `arm_r`, `leg_l`, `leg_r`, `cloak`, `resonator` · sockets: `hand_r`, `back`, `chest` · clips: `idle`, `run`, `attack`, `dash`, `burst`, `mark`, `interact`, `hurt`, `fall`, `rise`

- **Now:** a six-sided tapered `cloth` robe flared over the thighs, a pointed hood (a cone tipped back) over a `skin`
  face with two `glow_resonator` eyes, a `leather` belt, satchel, bracers and boots, small `skin` hands, short box limbs,
  a cloak panel behind on its own node, the Resonator a bright `glow_resonator` disc in a `metal` rim on the chest.
  Left is −x, as the colossus's. `hand_r` holds the blade forward and a little down; `back` (up) and `chest` (ahead,
  above the Resonator) have room for small attachments. `run`: a quick light jog, the cloak's back panel
  swinging. `attack`: a sideways swing of the right arm. `dash`: a lean forward, the cloak streaming. `burst`: arms out,
  the resonator flares. `mark`: the right arm points, the resonator beams. `fall`: kneels, the light dims.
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

- **Now:** a long thin flat box blade (`metal`) with a pointed tip, a short guard, a grip and a round pommel, a
  `glow_energy` line along it (the `edge` node) that brightens on a critical. It points +Y from the pommel at the
  origin, as every attachment along its socket. `swing`: it follows the arm, with a teal arc trail from the client; its
  own clip only stretches the glow a little.
- **Redesign:** an ancient Keeper's blade, slightly curved, pale steel with a fuller of teal light, a bronze guard shaped
  like two colossus hands meeting, a grip wrapped in leather.
- **Image prompt:** A slender slightly curved ancient sword of pale steel with a glowing teal line along the blade, a
  bronze guard shaped like two great stone hands, leather-wrapped grip, on grey ash.
- **3D prompt:** A stylized slender slightly curved sword, 1.1 units long, pointing +Y from the pommel at the origin. Pale
  steel blade with a separate thin inset strip along its length for an emissive edge, a bronze crossguard shaped like
  two hands, a leather-wrapped grip and a round pommel. Under 2,000 triangles.
