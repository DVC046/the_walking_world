# Compendium · The colossus

Style lines: [README](README.md#the-style-lines). One rig with sockets (ADR 0015); attachments sit on sockets with
their origin on the socket point.

## The Last Pilgrim

`last_pilgrim` · colossus · 14 u high, 12 u long, 7 u wide; feet at the data's four places · slots: `stone`, `stone_dark`, `tissue`, `root`, `gold`, `ruin`, `glow_core`, `glow_energy` · nodes: `root`, `body`, `head`, `fore_l`, `fore_r`, `leg_l`, `leg_r`, `core` · sockets: `back_1`, `back_2`, `back_shrine`, `shoulder_l`, `shoulder_r`, `arm_l`, `arm_r`, `crown`, `chest` · clips: `walk`, `idle`, `slam`, `pulse`, `sweep`, `stagger`, `hurt`, `fall`, `rise`, `rest`

The game's face: seen at a slant from above for minutes at a time, it must read as **old, huge, warm and alive**. It
knuckle-walks on four limbs with a lateral gait: long front arms and shorter hind legs, the head low and forward.

- **Now:** a broad faceted torso (two stretched octahedra, `stone` over `stone_dark`), a low wedge head with two
  `glow_energy` eyes, long front arms of three boxes ending in fists, short hind legs of two boxes, roots (`root`)
  winding round the joints, mossy `tissue` patches on the shoulders, a small ruined shrine of pillars and an arch on the
  back (`ruin`, `gold` trim), a teal crystal on each shoulder, a `glow_core` octahedron in the chest that pulses. `walk`:
  the lateral gait, left hind, left front, right hind, right front, the body swaying 4° and bobbing with each fall.
  `slam`: both fists rise over 45 steps and fall. `pulse`: the core flares, the body straightens. `sweep`: one arm
  swings low across 9 m. `stagger`: it sags to one knee. `fall` / `rise`: it lies down and climbs back; `rest`: lying like a resting hound, the arms laid forward side by side, breathing slowly; the
  core swells in `idle`. The shrine stands over the shoulders, `back_1` and `back_2` in a row on the hindquarters.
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

`stone_knuckles` · attachment · 1.4 u across, on `arm_l` and `arm_r` · slots: `stone_dark`, `gold` · nodes: `root` · sockets: `arm_l`, `arm_r` · clips: none

- **Now:** a ring of four blunt `stone_dark` blocks on the outer face of each fist (the socket points out of it), a
  thin `gold` band round them.
- **Redesign:** heavy rings of dark stone bolted round the knuckles with gold-inlaid runes, chipped from use.
- **Image prompt:** Massive dark stone knuckle guards with gold-inlaid runes fitted on a stone giant's fist, chipped
  edges, isometric view, ash wasteland.
- **3D prompt:** A stylized heavy ring of four blunt dark stone blocks bound by a gold band with carved runes, sized
  to fit round a giant fist 1.4 units across, origin at the ring's centre, opening along +Z. Under 4,000 triangles.

## Quake Fists

`quake_fists` · attachment · 1.6 u across, on `arm_l` and `arm_r` · slots: `stone_dark`, `gold`, `glow_energy` · nodes: `root`, `glow` · sockets: `arm_l`, `arm_r` · clips: `charge`

- **Now:** the knuckles' blocks grown taller, two `gold` bands, and a cross of `glow_energy` seams between them on
  the `glow` node. `charge`: the seams swell out of the stone during the Groundbreaker's wind-up.
- **Redesign:** the knuckle guards split open to show teal light inside; cracks spread up the forearm as it charges.
- **Image prompt:** Giant stone fists with split armour glowing teal from within, cracks of light running up the
  forearms, raised to strike the ground, isometric view.
- **3D prompt:** A stylized ring of tall dark stone blocks with gold bands and open seams between them holding a
  separate glowing teal mesh, sized for a giant fist 1.6 units across, origin at the centre. Under 4,000 triangles.

## Crystal Turret

`crystal_turret` · attachment · 1.2 u wide, 2 u high, on `back_1` / `back_2` · slots: `ancient_metal`, `gold`, `glow_energy` · nodes: `root`, `head`, `crystal` · sockets: `back_1`, `back_2` · clips: `aim`, `fire`, `idle`

- **Now:** a short `ancient_metal` drum with a `gold` band, a swivelling `head` (a turntable and a `gold` yoke)
  holding a long teal `crystal` prism that points +Z. `aim`: the head and crystal turn to its target. `fire`: the
  crystal flashes (it swells) and kicks back. `idle`: it looks a little to each side.
- **Redesign:** a bronze-and-gold ancient mechanism like an astrolabe, rings turning round a floating crystal lens that
  focuses a beam of teal light.
- **Image prompt:** An ancient bronze and gold turret mounted on a stone giant's back, turning rings around a floating
  teal crystal lens firing a thin beam of light, isometric view, ash sky.
- **3D prompt:** A stylized small ancient turret, 1.2 units wide and 2 high: a short bronze base, a separate rotating
  head of two gold rings around a long faceted crystal prism pointing +Z. Origin at the base's centre. Under 4,000
  triangles.
