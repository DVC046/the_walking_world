# Compendium · The Hollow

Style lines: [README](README.md#the-style-lines). The Hollow are what remains when life is drained: dark, ragged,
shapeless, with **violet eyes and violet cracks**; they read against the grey ash by their darkness and their glow.
Every attack has a pose the player learns (08-enemies.md); the telegraph itself is an effect (effects.md).

## Hollowling

`hollowling` · enemy · radius 0.35, 0.6 u high · slots: `hollow_flesh`, `glow_eye` · nodes: `root`, `body`, `jaw` · sockets: none · clips: `crawl`, `bite_wind`, `bite`, `hurt`, `die`

- **Now:** a low spiky lump (a squashed icosahedron, `hollow_flesh`) on four stub legs, two `glow_eye` dots. `bite_wind`:
  it rears back; `bite`: lunges. `die`: crumbles into ash.
- **Redesign:** a dog-sized crawling thing of ash and shadow, ribs showing through a ragged hide, too many joints in
  its legs, a split jaw glowing violet inside. They come in packs and skitter.
- **Image prompt:** A pack of small crawling shadow creatures of black ash and ragged hide with glowing violet eyes
  and split jaws, skittering across a grey ash plain, isometric view from above.
- **3D prompt:** A stylized small crawling creature 0.7 units long, facing +Z, low on four thin many-jointed legs, a
  ragged black hide with visible ribs, a separate split jaw mesh, two small glowing eyes. Under 6,000 triangles.

## Ravager

`ravager` · enemy · radius 0.7, 1.3 u high · slots: `hollow_flesh`, `hollow_shell`, `glow_eye` · nodes: `root`, `body`, `head`, `claw_l`, `claw_r` · sockets: none · clips: `run`, `charge_wind`, `charge`, `bite`, `climb`, `hurt`, `die`

The pursuer that goes for the colossus's legs.

- **Now:** a hunched wolf-like body of boxes, `hollow_shell` plates on the back, long front claws. `charge_wind`: it
  crouches and scrapes; `charge`: a straight run. `climb`: claws up against a leg.
- **Redesign:** a lean bull-sized hound of shadow with bone plates along its spine, long hooked foreclaws for climbing,
  a violet glow leaking from cracks in its shell.
- **Image prompt:** A lean shadow hound with bone-white plates along its spine and long hooked claws, charging across
  ash toward the stone leg of a giant, violet glow from its cracked shell, isometric view.
- **3D prompt:** A stylized hunched quadruped predator, 1.6 units long, facing +Z, lean body of dark ragged hide with
  pale bone plates along the spine, separate head mesh with glowing eyes, separate long hooked foreclaws. Under 6,000
  triangles.

## Screamer

`screamer` · enemy · radius 0.5, 1.6 u high · slots: `hollow_flesh`, `glow_hollow`, `glow_eye` · nodes: `root`, `body`, `head`, `sac` · sockets: none · clips: `idle`, `spit_wind`, `spit`, `scream_wind`, `scream`, `hurt`, `die`

- **Now:** a thin upright body on three stilt legs (knees above the hips), a long neck, an eyeless head with three
  petal jaws round a `glow_eye` mouth, a `glow_hollow` sac on the throat that swells. `idle` sways (it moves with
  it too). `spit_wind`: the sac swells and glows, the head draws back; `spit`: the head jerks forward. `scream_wind`: it
  sinks on its stilts, the neck curled down; `scream`: the head throws back.
- **Redesign:** a tall, thin, stilt-legged horror with a long neck and an eyeless head that opens like a flower,
  a glowing violet throat sac that swells before it spits.
- **Image prompt:** A tall thin shadow creature on three stilt legs with a long neck, an eyeless head opening like a
  dark flower, a glowing violet throat sac, standing on a ruined wall, isometric view, ash wasteland.
- **3D prompt:** A stylized tall thin creature 1.6 units high, facing +Z, on three stilt legs, a long neck with a
  separate head mesh whose petal jaws open, a separate translucent sac on the throat. Under 6,000 triangles.

## Hollow Stalker

`hollow_stalker` · enemy · radius 0.6, 2 u high · slots: `hollow_flesh`, `hollow_shell`, `glow_hollow`, `glow_eye` · nodes: `root`, `body`, `head`, `arm_l`, `arm_r`, `leg_l`, `leg_r` · sockets: none · clips: `stalk`, `leap_wind`, `leap`, `bite`, `hurt`, `die`

The elite that hunts outside the Wake.

- **Now:** a tall lean biped, hunched, `hollow_shell` mask, long arms with blade fingers, a `glow_hollow` stripe down
  the back, digitigrade legs on nodes of their own. `leap_wind`: it folds its legs and crouches deep, arms flung wide;
  `leap`: an arc to the marked spot (the clip carries the height).
- **Redesign:** a gaunt hunter in a mask of pale bone, long blade-fingered arms trailing on the ground, a tattered
  shroud of shadow, a violet light in its chest where a heart should be.
- **Image prompt:** A gaunt tall shadow hunter wearing a pale bone mask, long arms with blade fingers dragging on the
  ash, tattered shroud, violet glow in its chest, crouching to leap, isometric view, ruins.
- **3D prompt:** A stylized gaunt bipedal hunter 2 units tall, facing +Z, hunched, a pale bone mask as a separate head
  mesh, very long separate arms with blade fingers, a tattered cloth-like shroud of shadow, a glowing opening in the
  chest. Under 6,000 triangles.

## Ashen Maw

`ashen_maw` · boss · radius 2.6, 5 u high · slots: `hollow_flesh`, `hollow_shell`, `ash`, `glow_hollow`, `glow_eye` · nodes: `root`, `body`, `head`, `jaw`, `arm_l`, `arm_r`, `weak_l`, `weak_r` · sockets: none · clips: `walk`, `maul_wind`, `maul`, `ring_wind`, `ring`, `roar`, `stagger`, `hurt`, `die`

The colossus breaker at the Black Gate. Two weak points (`weak_l`, `weak_r`) glow on its flanks.

- **Now:** a huge hunched mass (`hollow_flesh`) with `hollow_shell` plates, a wide head with a lower jaw, two thick
  arms knuckled on club fists, two `glow_hollow` blisters on the flanks (`weak_l`, `weak_r`, nodes of their own that
  swell), `ash` heaped on the hump and down its back, two `glow_eye` embers. As wide as the Last Pilgrim's shoulders.
  `walk`: a knuckle-walk. `maul_wind`: both fists rise over its head; `maul`: slammed down before it. `ring_wind`: it
  rears, arms spread, the blisters swell; `ring`: it drops, the arms slam down at its sides. `roar`: head up, jaw wide.
  `stagger`: it falls to its knees, weak points swollen open.
- **Redesign:** a mountain of ash and fused bone, an enormous lower jaw that drags a furrow, arms like collapsed
  towers, violet blisters pulsing on its sides; ash pours from its back.
- **Image prompt:** A huge hunched monster of grey ash and fused bone with an enormous dragging lower jaw, arms like
  ruined towers, glowing violet blisters on its flanks, facing a stone colossus at a black gate, isometric view.
- **3D prompt:** A stylized huge hunched creature, 5 units high, facing +Z, a massive body of ash and bone plates, a
  wide head with a separate heavy lower jaw, two separate thick arms ending in club-like fists, two separate glowing
  blister meshes on its flanks. Under 30,000 triangles.
