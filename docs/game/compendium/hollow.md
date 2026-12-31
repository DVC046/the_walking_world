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
  `claw_r`). `charge_wind` (card M5.B11): it bows, chest and head to the ash and haunches high, its forelegs thrown out
  wide, and paws the ash with its right claw: at 64 px its outline is wider than at any moment of its run, every facing
  (`reads.test.ts`); `charge`: a straight run. `climb`: forelegs up against a leg. (M5.B5: 0.5 × 1 × 1.6, from
  0.9 × 1.3 × 1.6.)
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

`ashen_maw` · boss · radius 2.6, 5 u high · slots: `hollow_flesh`, `glow_hollow` · nodes: `root`, `body`, `head`, `jaw`, `arm_l`, `arm_r`, `weak_l`, `weak_r` · sockets: none · clips: `walk`, `maul_wind`, `maul`, `ring_wind`, `ring`, `roar`, `stagger`, `hurt`, `die`

The colossus breaker at the Black Gate. Two weak points (`weak_l`, `weak_r`) glow on its shoulders.

- **Now:** a hunched beast of grey ash and fused bone on four legs, tower-thick forelegs on great clawed feet, a skull
  with a huge lower jaw, a spined back and tail, violet blisters on its shoulders, chest and thighs, on one texture.
  Smooth (its skin on its nodes, as the colossus): the body (hips, hind legs, tail) leans at the hips, `head` and
  `jaw` turn on their bones, each foreleg at its shoulder (the draft's left, +x, is `arm_r`). The weak points are
  the two shoulder blisters' glowing triangles alone (`weak_l`, `weak_r`, riding their forelegs in every clip); the
  other blisters glow with the slot. About as wide as the Last Pilgrim's shoulders. `walk`: a prowl, the forelegs in
  turn. `maul_wind`: it rears, both forelegs lifted high before it; `maul`: slammed down before it. `ring_wind`: a
  half rear, the forelegs spread wide, the blisters swell; `ring`: it drops, the forelegs slam down at its sides.
  `roar`: head up, jaw wide. `stagger`: the forelegs buckle, the chest drops, the weak points swell open. `die`: it
  slumps and rolls onto its side (nothing scales but the blisters: the skin would tear); the client sinks it. Facing
  the camera its rears lower the tail, its outline's top: they read by the forelegs and the spread (reads.test.ts).
  (M5.B7: 7 × 5 × 8, the tail included, from 6.8 × 5 × 5.7; `hollow_shell`, `ash` and `glow_eye` left for the
  texture.)
- **Source:** `source/ashen_maw.glb`, by `pnpm rework` (M5.B7) from `draft/characters/ashen_maw.glb` (smart-assets: a
  Google image, a v2fun model, mesh2motion's fox rig, 2026-12-30; licence unchecked): ~23,700 triangles, 2048 px,
  1.7 MB.
- **Redesign:** a mountain of ash and fused bone, an enormous lower jaw that drags a furrow, arms like collapsed
  towers, violet blisters pulsing on its sides; ash pours from its back.
- **Image prompt:** A huge hunched monster of grey ash and fused bone with an enormous dragging lower jaw, arms like
  ruined towers, glowing violet blisters on its flanks, facing a stone colossus at a black gate, isometric view.
- **3D prompt:** A stylized huge hunched creature, 5 units high, facing +Z, a massive body of ash and bone plates, a
  wide head with a separate heavy lower jaw, two separate thick arms ending in club-like fists, two separate glowing
  blister meshes on its flanks. Under 30,000 triangles.
