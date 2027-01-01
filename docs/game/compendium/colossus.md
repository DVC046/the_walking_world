# Compendium · The colossus

Style lines: [README](README.md#the-style-lines). One rig with sockets (ADR 0015); attachments sit on sockets with
their origin on the socket point.

## The Last Pilgrim

`last_pilgrim` · colossus · 12.07 u high (the shrine's pediment), 9 u long, 8.2 u wide; feet at the data's four places · slots: `stone`, `ruin`, `glow_core` · nodes: `root`, `body`, `head`, `fore_l`, `fore_r`, `leg_l`, `leg_r`, `core` · sockets: `back_1`, `back_2`, `back_shrine`, `shoulder_l`, `shoulder_r`, `arm_l`, `arm_r`, `crown`, `chest`, `knee_l`, `knee_r` · clips: `walk`, `idle`, `slam`, `pulse`, `sweep`, `stagger`, `hurt`, `fall`, `rise`, `rest`

The game's face: seen at a slant from above for minutes at a time, it must read as **old, huge, warm and alive**. It
knuckle-walks on four limbs with a lateral gait: long front arms and shorter hind legs, the head low and forward.

- **Now:** the redesign as an AI draft on one texture (2048 px, ~27,200 triangles): a broad body of mossy stone
  plates bound by roots, a calm bearded stone face with teal eyes, teal crystal clusters on both shoulders, glowing teal
  cracks in the chest; on its back a ruined temple from code (a stepped floor, two rows of columns, broken beams, a gable's end),
  for the draft's had crumpled. Posed into a wide stance so
  that its four limbs stand on the data's feet: the arms brought in under the shoulders, the hind legs back and out,
  fists and soles kept flat; the last few centimetres by moving each limb onto its place (`import.feet`). Smooth: the
  rig's weights kept onto the nodes, so the shoulders and hips bend rather than tear when the limbs swing; the head with
  its beard and the chest's glowing plates (the `core`) are boxes blended into the body. Every teal light (eyes,
  crystals, chest) is on `glow_core`. The clips are the simple model's, the core swelling a third as far (it is the chest
  now, not a gem): `walk`, the lateral gait swaying 4°; `slam`, both fists rise over 45 steps and fall; `pulse`, the
  chest flares and the body straightens; `sweep`, one arm low across 9 m; `stagger`, onto one knee; `fall`/`rise`/
  `rest`, sunk to its elbows in the ash, the head bowed (stretched out, it tore the skin its arms are fused to). The turrets stand side by side on the flat of the back behind the temple.
- **Source:** `source/last_pilgrim.glb`, by `pnpm rework` (M5.B6) from `draft/characters/last_pilgrim.rig-2.glb`
  (smart-assets, 2026-12-30; licence unchecked). Of mesh2motion's two horse rigs, `rig-2` (turned 0°) is taken: the first
  (turned "Auto") laid the skeleton across the body, one side's fore and hind legs on the two fists, so no limb could be
  cut; the second stands it along the body, each limb in its own. The draft is squat beside the contract's long walker:
  stood on the data's feet it is 12 u high, not 14 (the data's `height`, which the recall's arc and the HUD aim at, is
  kept).
- **Redesign:** an ancient guardian grown from a mountain. Weathered basalt plates fitted like armour over a body of
  root and living stone, deep cracks glowing faintly teal; moss and small white flowers along the spine; a ruined
  temple with three broken columns and a gold-trimmed arch on its back, steps carved into its flank; shoulder
  outcrops of teal crystal; huge hands with knuckles worn smooth by walking. The head is long and calm, like a stone
  ox, with two deep-set teal eyes and a carved gold circlet half buried in stone. The core in the chest is a slow
  heartbeat of warm teal light seen between plates. Charm: a small bird's nest in the crook of its left shoulder.
- **Image prompt:** A gigantic ancient stone colossus knuckle-walking across a grey ash wasteland, seen from an
  isometric camera above, body of weathered basalt plates, roots and moss, a ruined temple with broken columns and a
  gold arch on its back, teal crystal outcrops on its shoulders, a glowing teal core in its chest, calm long head with
  deep-set teal eyes, a tiny cloaked figure with a glowing chest walking beside its huge hand, dim amber sky.
- **3D prompt:** A stylized gigantic quadruped stone guardian, about 14 units high and 12 long, facing +Z, standing on
  four limbs: long front arms ending in large closed fists resting on the knuckles, shorter hind legs with broad flat
  feet. Torso of fitted weathered basalt plates with root forms wrapping the joints and moss on top. A small ruined
  temple on its back: three broken columns, a gold-trimmed arch, a flat stone floor. A teal crystal outcrop on each
  shoulder. A long calm ox-like stone head held low and forward with two deep-set glowing eyes and a gold circlet.
  An open slot in the chest showing a glowing faceted core. Separate meshes for the head, each arm, each leg and the
  core, pivots at the joints. Flat areas on the back for two mounted structures. Under 60,000 triangles.

## Stone Knuckles

`stone_knuckles` · attachment · 1.5 × 0.3 × 1.9 u, on `arm_l` and `arm_r` · slots: `stone_dark`, `gold` · nodes: `root` · sockets: `arm_l`, `arm_r` · clips: none

- **Now:** the AI draft (512 px, 3,800 triangles): a heavy knuckle-duster of dark stone, four rings and a grip with
  gold-inlaid runes (the runes' bright gold on `gold`), laid flat against the outer face of each fist (the socket points
  out of it), its rings in a row along the fist.
- **Source:** `source/stone_knuckles.glb`, by `pnpm rework` (M5.B6) from `draft/props/stone_knuckles.glb`, drawn leaning
  45° and laid flat (`rotate`) (smart-assets, 2026-12-30; licence unchecked).
- **Redesign:** heavy rings of dark stone bolted round the knuckles with gold-inlaid runes, chipped from use.
- **Image prompt:** Massive dark stone knuckle guards with gold-inlaid runes fitted on a stone giant's fist, chipped
  edges, isometric view, ash wasteland.
- **3D prompt:** A stylized heavy ring of four blunt dark stone blocks bound by a gold band with carved runes, sized
  to fit round a giant fist 1.4 units across, origin at the ring's centre, opening along +Z. Under 4,000 triangles.

## Quake Fists

`quake_fists` · attachment · 1 × 0.95 × 1.9 u, on `arm_l` and `arm_r` · slots: `stone_dark`, `glow_energy` · nodes: `root`, `glow` · sockets: `arm_l`, `arm_r` · clips: `charge`

- **Now:** the AI draft (512 px, 3,800 triangles): a stone gauntlet strapped in bronze, cracked with teal light (on
  `glow_energy` and the `glow` node), laid along the outer side of each fist, pointing forward. `charge`: the cracks swell
  out of the stone during the Groundbreaker's wind-up.
- **Source:** `source/quake_fists.glb`, by `pnpm rework` (M5.B6) from `draft/props/quake_fists.glb`, which holds a pair:
  one gauntlet of the two (`crop`) (smart-assets, 2026-12-30; licence unchecked).
- **Redesign:** the knuckle guards split open to show teal light inside; cracks spread up the forearm as it charges.
- **Image prompt:** Giant stone fists with split armour glowing teal from within, cracks of light running up the
  forearms, raised to strike the ground, isometric view.
- **3D prompt:** A stylized ring of tall dark stone blocks with gold bands and open seams between them holding a
  separate glowing teal mesh, sized for a giant fist 1.6 units across, origin at the centre. Under 4,000 triangles.

## Crystal Turret

`crystal_turret` · attachment · 1.2 u wide, 1.4 u high, on `back_1` / `back_2` · slots: `ancient_metal`, `glow_energy` · nodes: `root`, `head`, `crystal` · sockets: `back_1`, `back_2` · clips: `aim`, `fire`, `idle`

- **Now:** the AI draft (512 px, 3,800 triangles): an ancient bronze astrolabe, a stepped pedestal, two carved arcs and
  a ring (the `head`, turning over the pedestal) round a teal `crystal` lens facing +Z. `aim`: the head and crystal turn to its target. `fire`: the
  crystal flashes (it swells) and kicks back. `idle`: it looks a little to each side.
- **Source:** `source/crystal_turret.glb`, by `pnpm rework` (M5.B6) from `draft/props/crystal_turret.glb` (smart-assets,
  2026-12-30; licence unchecked).
- **Redesign:** a bronze-and-gold ancient mechanism like an astrolabe, rings turning round a floating crystal lens that
  focuses a beam of teal light.
- **Image prompt:** An ancient bronze and gold turret mounted on a stone giant's back, turning rings around a floating
  teal crystal lens firing a thin beam of light, isometric view, ash sky.
- **3D prompt:** A stylized small ancient turret, 1.2 units wide and 2 high: a short bronze base, a separate rotating
  head of two gold rings around a long faceted crystal prism pointing +Z. Origin at the base's centre. Under 4,000
  triangles.
