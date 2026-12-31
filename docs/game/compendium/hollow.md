# Compendium · The Hollow

Style lines: [README](README.md#the-style-lines). The Hollow are what remains when life is drained: dark, ragged,
shapeless, with **violet eyes and violet cracks**; they read against the grey ash by their darkness and their glow.
Every attack has a pose the player learns (08-enemies.md); the telegraph itself is an effect (effects.md).

## Hollowling

`hollowling` · enemy · radius 0.35, 0.45 u high, 0.9 u long with its tail · slots: `hollow_flesh`, `glow_eye` · nodes: `root`, `body`, `jaw` · sockets: none · clips: `crawl`, `bite_wind`, `bite`, `hurt`, `die`

- **Now:** a ragged hound of black ash and shards, a spiked ridge, a long tail, violet eyes and cracks (`glow_eye`), on
  one texture; rigid (the crowd bakes its parts): the jaw on its mouth bones, the rest on the body. `bite_wind`: it rears
  back about its hind end and gapes; `bite`: lunges. `die`: crumbles into ash. (M5.B5: the hound is narrow and long, so
  the box is 0.3 × 0.5 × 0.9, from 0.7 × 0.6 × 0.7.)
- **Source:** `source/hollowling.glb`, by `pnpm rework` (M5.B5) from `draft/characters/hollowling.glb` (smart-assets: a Google
  image, a v2fun model, mesh2motion's rig, 2026-12-30; licence unchecked).
- **Redesign:** a dog-sized crawling thing of ash and shadow, ribs showing through a ragged hide, too many joints in
  its legs, a split jaw glowing violet inside. They come in packs and skitter.
- **Image prompt:** A pack of small crawling shadow creatures of black ash and ragged hide with glowing violet eyes
  and split jaws, skittering across a grey ash plain, isometric view from above.
- **3D prompt:** A stylized small crawling creature 0.7 units long, facing +Z, low on four thin many-jointed legs, a
  ragged black hide with visible ribs, a separate split jaw mesh, two small glowing eyes. Under 6,000 triangles.

## Ravager

`ravager` · enemy · radius 0.7, 1 u high · slots: `hollow_flesh`, `glow_eye` · nodes: `root`, `body`, `head`, `claw_l`, `claw_r` · sockets: none · clips: `run`, `charge_wind`, `charge`, `bite`, `climb`, `hurt`, `die`

The pursuer that goes for the colossus's legs.

- **Now:** a lean hound of shadow with pale bone plates along its spine, hooked forefeet, violet eyes, on one texture;
  rigid: the head and neck on `head`, each foreleg on its claw node at the shoulder (the draft's left, +x, is
  `claw_r`). `charge_wind`: it crouches, head down, and scrapes (it reads weakly in black and white at 64 px: card
  M5.B11); `charge`: a straight run. `climb`: forelegs up against a leg. (M5.B5: 0.5 × 1 × 1.6, from 0.9 × 1.3 × 1.6.)
- **Source:** `source/ravager.glb`, by `pnpm rework` (M5.B5) from `draft/characters/ravager.glb` (smart-assets: a Google
  image, a v2fun model, mesh2motion's rig, 2026-12-30; licence unchecked).
- **Redesign:** a lean bull-sized hound of shadow with bone plates along its spine, long hooked foreclaws for climbing,
  a violet glow leaking from cracks in its shell.
- **Image prompt:** A lean shadow hound with bone-white plates along its spine and long hooked claws, charging across
  ash toward the stone leg of a giant, violet glow from its cracked shell, isometric view.
- **3D prompt:** A stylized hunched quadruped predator, 1.6 units long, facing +Z, lean body of dark ragged hide with
  pale bone plates along the spine, separate head mesh with glowing eyes, separate long hooked foreclaws. Under 6,000
  triangles.

## Screamer

`screamer` · enemy · radius 0.5, 1.5 u high, 2 u long with its tail · slots: `hollow_flesh`, `glow_hollow` · nodes: `root`, `body`, `head`, `sac` · sockets: none · clips: `idle`, `spit_wind`, `spit`, `scream_wind`, `scream`, `hurt`, `die`

- **Now:** a gaunt thing on four stilt legs with a long tail and a long curved neck, its head a dark flower of petals
  round a violet light (`glow_hollow`), on one texture; rigid: the neck on `head` from its base, the flower is the
  `sac`, carried by the neck's turn in every clip. `idle` sways. `spit_wind`: the flower swells to twice its size and
  draws back; `spit`: it jerks forward. `scream_wind`: it sinks on its stilts, the neck tucked, the flower full;
  `scream`: the head throws back. (M5.B5: the draft has no throat sac and four legs, not three.)
- **Source:** `source/screamer.glb`, by `pnpm rework` (M5.B5) from `draft/characters/screamer.glb` (smart-assets: a Google
  image, a v2fun model, mesh2motion's rig, 2026-12-30; licence unchecked).
- **Redesign:** a tall, thin, stilt-legged horror with a long neck and an eyeless head that opens like a flower,
  a glowing violet throat sac that swells before it spits.
- **Image prompt:** A tall thin shadow creature on three stilt legs with a long neck, an eyeless head opening like a
  dark flower, a glowing violet throat sac, standing on a ruined wall, isometric view, ash wasteland.
- **3D prompt:** A stylized tall thin creature 1.6 units high, facing +Z, on three stilt legs, a long neck with a
  separate head mesh whose petal jaws open, a separate translucent sac on the throat. Under 6,000 triangles.

## Hollow Stalker

`hollow_stalker` · enemy · radius 0.6, 2 u high · slots: `hollow_flesh`, `glow_hollow` · nodes: `root`, `body`, `head`, `arm_l`, `arm_r`, `leg_l`, `leg_r` · sockets: none · clips: `stalk`, `leap_wind`, `leap`, `bite`, `hurt`, `die`

The elite that hunts outside the Wake.

- **Now:** a gaunt biped in a pale bone mask and a tattered shroud, bandaged limbs, clawed hands, a violet light in its
  ribs (`glow_hollow`, a few triangles), on one texture; posed out of the draft's T-pose: the arms down to the ash,
  hunched above the hips, the head up. Rigid: the head, each arm at its shoulder and each leg at its hip on nodes of
  their own. `leap_wind`: it folds its legs and crouches deep, arms swept back; `leap`: an arc to the marked spot.
- **Source:** `source/hollow_stalker.glb`, by `pnpm rework` (M5.B5) from `draft/characters/hollow_stalker-2.static.glb`
  with the weights of `hollow_stalker-2.glb` (`import.skin`). Of the two drafts of one picture, `-2` is rigged
  (`hollow_stalker.static.glb` has no skin: its T-pose could not come down to the hunch); its rig rebuilt the mesh torn
  into borders no simplifier takes under ~18,000 triangles, so the clean static twin is the mesh (smart-assets, 2026-12-30;
  licence unchecked).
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
