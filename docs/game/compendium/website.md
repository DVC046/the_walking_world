# Compendium · The website's and the loading screens' paintings

The game's website (its home page at `/`, docs/systems/site.md) shows the giant and the Wayfarer, the loop, the six
powers, the Hollow, the journey's three maps, the mystery and the Archive, and asks the visitor to play in the browser.
A map opens behind a loading screen (docs/systems/site.md#the-loading-screen) that shows one of five paintings while the
game, the map and the models load. These are the paintings both need. The models and their prompts are in the other
Compendium pages; screenshots come from the game.

**Made with** Smart Assets (`../smart_assets`: Google's image tool driven in a signed-in tab, one job per id), 2026-12-28.
The masters live in `apps/client/brand/web/<id>.jpg`; `pnpm -F @ww/client web-art` cuts the web sizes from them
(site.md#the-paintings). A new or redone painting: its entry here first, then its image, then the cut.

**Priority:** **1** the page needs it · **2** the page is better with it (until then the section shows a priority-1
painting).

## Rules for every painting

1. **No text.** No letters, numbers, logos or watermarks: every word on the page is live text over the art.
2. **Safe areas** as each entry states: there the image stays calm and darker, because text and buttons sit on it.
   Full-width paintings keep their subject inside the middle 60% (a phone crops the sides).
3. **One world.** The Last Pilgrim is always the same giant ([colossus.md](colossus.md)): four limbs, a ruined temple
   on its back, teal crystals on its shoulders, a teal core in its chest. The Wayfarer is always tiny beside it, hooded,
   the Resonator glowing ([wayfarer.md](wayfarer.md)). The Hollow as in [hollow.md](hollow.md). Colours mean what they
   mean in the game ([11-art-direction.md](../11-art-direction.md#colour-language)): warm stone and gold the colossus
   and safety, teal resonance, gold discoveries, violet the Hollow, ember red danger.
4. **Epic, never grim.** The world is dying but the light that walks is warm: no gore, no blood, no horror close-ups.
5. **Size:** as large as the tool paints (Google's: about 1344 px on the long side). PNG or high-quality JPEG, sRGB,
   opaque.

## Web style anchor (paste in place of _[web anchor]_)

> Cinematic key art for a video game, a luminous digital painting with soft painterly brushwork and stylized realism,
> like a premium fantasy game's promotional art: a dying world of grey ash, broken stone roads and dead black trees
> under a low amber and ember-red sky, the ruins of a vanished civilisation with teal and pale-gold glowing runes, warm
> golden light and teal resonance glowing against violet-black corruption, drifting ash and embers, god rays through
> dust, dramatic depth and epic scale, melancholic but hopeful, full of wonder.

**Avoid (every painting):** text, letters, words, numbers, logo, watermark, signature, UI, frame, border, photograph,
gore, blood, skulls, horror close-up, modern objects, guns, sci-fi, neon, robot, mech, anime, chibi, cluttered
composition, duplicated characters.

## The cast (paste in place of the bracketed names)

- **[the Last Pilgrim]** a gigantic ancient living colossus as large as a hill, walking on four limbs like a great ape,
  the knuckles of its long front arms on the ground and shorter hind legs; a body of weathered dark basalt plates fitted
  like armour over living root and stone, deep cracks glowing faintly teal, moss and small white flowers along its
  spine; a ruined temple with three broken columns and a gold-trimmed arch on its back; teal crystal outcrops on its
  shoulders; a long calm head like a stone ox held low, two deep-set glowing teal eyes and a gold circlet half buried in
  the stone; a living core of warm teal light glowing in its chest between the plates.
- **[the Wayfarer]** a small hooded pilgrim in a weathered sand-coloured travel cloak with teal-stitched hems, leather
  straps and a satchel, a scarf over the lower face, a round bronze-and-gold Resonator on the chest glowing bright teal,
  a slender slightly curved pale-steel blade with a glowing teal edge; tiny beside the colossus, the face hidden.
- **[the Hollowlings]** a pack of dog-sized crawling creatures of black ash and shadow, ragged hides, too many joints
  in their legs, violet glowing eyes and split jaws glowing violet inside.
- **[the Ravager]** a lean bull-sized hound of shadow with bone-white plates along its spine and long hooked
  foreclaws, violet glow leaking from cracks in its shell.
- **[the Screamer]** a tall thin creature of shadow on stilt legs with a long neck, an eyeless head opening like a dark
  flower and a glowing violet throat sac.
- **[the Hollow Stalker]** a gaunt tall shadow hunter in a mask of pale bone, long arms with blade fingers dragging on
  the ash, a tattered shroud, a violet light in its chest.
- **[the Ashen Maw]** a hunched monster as big as a house, made of grey ash and fused bone, an enormous lower jaw that
  drags a furrow, arms like collapsed towers, glowing violet blisters on its flanks, ash pouring from its back.
- **[the Marches]** the Ashen Marches: grey ash plains, the broken paved roads of a vanished civilisation, toppled
  statues, dry grass and dead black trees, distant mountains under a low red-amber sky.
- **[the shrine]** a forgotten shrine: a small ruined round temple of pale stone with a domed roof half fallen, warm
  golden light glowing from inside, gold runes waking on its pillars.
- **[the kneeling statue]** a giant weathered stone statue of a kneeling four-limbed colossus, its head bowed, half
  buried in ash and cracked by age.
- **[the Black Gate]** a colossal gate of black stone between two towers built into cliffs, sealed with ancient teal
  runes, sixteen metres high.

## The top of the page

### `web_key_art` · The key art
- **priority:** 1 · **use:** the hero, full-bleed behind the title, the tagline and the two calls (play now, how it
  plays); the source of the social card. **size:** 16:9.
- **safe area:** the left 45% calm and darker (the text and buttons on a desktop); the subject in the right 55%;
  nothing important in the top and bottom 8%.
- **image prompt:** _[web anchor]_ wide 16:9 key art: in the right half, [the Last Pilgrim] walks toward the viewer
  along a broken stone road across [the Marches], immense, its core blazing teal, dust bursting where a fist lands;
  beside its huge fist [the Wayfarer], tiny, blade drawn, the Resonator glowing; on the far horizon a dark tide of
  [the Hollowlings] with violet eyes; an ember-red sky; the left half of the image is calm open dusk sky over the ash
  plain with only drifting embers and soft light.

### `web_key_art_portrait` · The key art, upright
- **priority:** 1 · **use:** the hero on phones and tablets held upright. **size:** 9:16.
- **safe area:** the top 30% calm (the title), the bottom 35% darker (the tagline and the buttons); the giant in the
  middle band.
- **image prompt:** _[web anchor]_ tall 9:16 key art, the same scene upright: [the Last Pilgrim] fills the middle of
  the picture walking toward the viewer down a broken stone road, its teal core blazing, its long head low; [the
  Wayfarer] stands tiny in front of its fist, blade drawn; calm amber sky with drifting embers across the top third, and
  dark ash ground with long shadows across the bottom third.

## The loop (four panels)

Four panels told as the visitor scrolls, text beside them (desktop) or below (phone). **size:** 3:2; the subject
centred, the outer 10% calm.

### `web_loop_walk` · I · Walk beside the giant
- **priority:** 1 · **use:** the colossus walks the map's route; the Wayfarer at its side.
- **image prompt:** _[web anchor]_ wide 3:2 painting: [the Last Pilgrim] walks a broken stone road across [the
  Marches] at dawn, slow and heavy, ash rising from each step, a soft teal ring of light glowing on the ash around it;
  [the Wayfarer] walks small beside its hind leg, looking up at it; long golden light, dead trees, a toppled statue by
  the road.

### `web_loop_fight` · II · Fight in its shadow
- **priority:** 1 · **use:** the Hollow come; the blade, the skills, the giant's answer.
- **image prompt:** _[web anchor]_ wide 3:2 painting: [the Wayfarer] spins in the middle of [the Hollowlings], the
  blade leaving a bright teal arc; behind, [the Last Pilgrim] brings its huge stone fist down on the ash in a
  shockwave of dust and teal light that throws the creatures back; embers and ash in the air, a burning orange sky.

### `web_loop_explore` · III · Leave its protection
- **priority:** 1 · **use:** the quiet stretch: off the route for a shrine or a workshop, back before the giant is far.
- **image prompt:** _[web anchor]_ wide 3:2 painting: [the Wayfarer] stands alone at [the shrine] among dead trees and
  ruins far off the road, its golden light on the cloak; far behind, small in the haze, [the Last Pilgrim] walks on
  along the road; on a broken wall nearby the pale bone mask of [the Hollow Stalker] watches from the shadows.

### `web_loop_grow` · IV · Grow the giant
- **priority:** 1 · **use:** the sanctuary on its back: materials spent, upgrades shown on its body, the next map.
- **image prompt:** _[web anchor]_ wide 3:2 painting: night, the ruined temple on the back of [the Last Pilgrim] lit
  by a small fire and warm lanterns, [the Wayfarer] setting a glowing teal crystal into an ancient bronze-and-gold
  turret mounted on the giant's back, relic parts and stone blocks laid around; the giant's fists below now wrapped in
  heavy dark stone rings with gold runes; stars and a red moon over the ash.

## The six powers (cards)

Six cards in a grid: three skills of the Wayfarer, three answers of the giant; the name and the line live on each.
**size:** 3:4, the subject in the upper two thirds, the bottom third calmer and darker (the words).

### `web_power_dash` · Dash
- **priority:** 1
- **image prompt:** _[web anchor]_ upright 3:4 painting: [the Wayfarer] dashes forward in a streak of teal light
  through a gap between [the Hollowlings], faint afterimages of the cloak behind, ash thrown up in a line, the
  creatures' violet claws closing on empty air.

### `web_power_arc_burst` · Arc Burst
- **priority:** 1
- **image prompt:** _[web anchor]_ upright 3:4 painting: [the Wayfarer] with arms flung out, the Resonator on the
  chest flaring, a ring of bright teal light bursting outward across the ash and throwing [the Hollowlings] back on
  every side.

### `web_power_mark` · Guardian's Mark
- **priority:** 1
- **image prompt:** _[web anchor]_ upright 3:4 painting: [the Wayfarer] points the blade at a group of [the
  Hollowlings], and a golden rune circle burns on the ash under them; from above, out of the dust, the gigantic stone
  fist of [the Last Pilgrim] comes down on the mark, a beam of teal light joining the Resonator to the fist.

### `web_power_groundbreaker` · Groundbreaker
- **priority:** 1
- **image prompt:** _[web anchor]_ upright 3:4 painting: [the Last Pilgrim] seen from low on the ground, both huge
  fists raised high over its head, the stone of its forearms split open with teal light inside, about to smash the
  ground; cracks of teal light already running across the ash at its feet, [the Hollowlings] scattering.

### `web_power_sweep` · The Sweep
- **priority:** 1
- **image prompt:** _[web anchor]_ upright 3:4 painting: [the Last Pilgrim] swings one long stone arm low across the
  ash in a wide arc, a wall of dust and embers following it, [the Ravager] that clawed at its leg flung away into the
  air.

### `web_power_pulse` · Resonance Pulse
- **priority:** 1
- **image prompt:** _[web anchor]_ upright 3:4 painting: [the Last Pilgrim] straightens and its chest core flares, a
  great dome of teal light rolling outward over the ash; [the Wayfarer] kneels inside it, lit and healed, pale blue
  sparks rising; [the Hollowlings] at the dome's edge burned to drifting ash.

## The Hollow

### `web_hollow` · The Hollow
- **priority:** 1 · **use:** the enemies' band: the five Hollow and their roles, named live over it. **size:** 21:9
  (a wide band); the middle 40% of the height calmer.
- **image prompt:** _[web anchor]_ ultra-wide 21:9 panorama of the Hollow advancing across [the Marches] at dusk,
  spread evenly from left to right: [the Hollowlings] skittering in a pack, [the Ravager] charging low, [the Screamer]
  standing on a ruined wall with its throat sac glowing, [the Hollow Stalker] crouched to leap, and far behind in the
  red haze the huge shape of [the Ashen Maw]; glowing ember-red rings on the ash where their attacks will land; violet
  light against the grey ash.

## The journey (three maps)

Three cards under "Everything that hurts warns first", one per map of the expedition. **size:** 16:10, subject centred.

### `web_map_causeway` · The Broken Causeway
- **priority:** 1 · **use:** the first map: the pursuit.
- **image prompt:** _[web anchor]_ wide 16:10 painting: [the Last Pilgrim] crossing a long ruined stone causeway under
  a warm amber sky, the broken arches of a huge ancient aqueduct beside it, [the Wayfarer] running at its side; a pack
  of [the Hollowlings] and [the Ravager] pouring after them along the road.

### `web_map_ravine` · The Hollow Ravine
- **priority:** 1 · **use:** the second map: the siege.
- **image prompt:** _[web anchor]_ wide 16:10 painting: dusk in a deep rocky ravine, [the Last Pilgrim] stopped before
  a wall of violet-black Hollow growth blocking the way, tearing at it with its fists, while [the Wayfarer] defends its
  legs from [the Hollowlings] and [the Screamer] spits from the cliff above; on the ravine's rim [the kneeling statue]
  looks down.

### `web_map_black_gate` · The Black Gate
- **priority:** 1 · **use:** the third map: the boss.
- **image prompt:** _[web anchor]_ wide 16:10 painting: before [the Black Gate] under a dark blood-red sky, [the Ashen
  Maw] rises from the ash to bar the way, its jaw dragging a furrow; [the Last Pilgrim] faces it, core blazing, and
  [the Wayfarer] stands small between them with blade drawn; ember-red warning rings glow on the ground.

## The mystery

### `web_memory` · The Keeper's Hands
- **priority:** 1 · **use:** the story band: why does it keep walking? The memory of chapter 1 (02-story.md#memories).
  **size:** 16:9; the left 40% calmer.
- **image prompt:** _[web anchor]_ wide 16:9 painting in the soft golden haze of a memory, long ago before the world
  died: [the Last Pilgrim] young and green, kneeling in a field of flowers, a whole small city of white towers and
  hanging gardens on its back and shoulders; at its brow a robed keeper lifts a glowing Resonator and lays a hand on its
  stone; dreamlike light, the edges fading to gold mist; the left side calm golden haze.

## Every journey counts

### `web_archive` · The Living Archive
- **priority:** 1 · **use:** the Archive band: Hollow met, sites found, memories kept, the giant's upgrades. **size:**
  16:9; the left 40% calmer.
- **image prompt:** _[web anchor]_ wide 16:9 painting: the Living Archive, a quiet hall inside the ruined temple on
  the back of [the Last Pilgrim] at night, walls of carved stone covered in glowing teal and gold runes, shelves of
  relics, small glowing memory stones floating in niches, a carved relief of the Hollow, a great map of a winding
  route across the land on the floor; [the Wayfarer] small at a lectern, the Resonator lighting the pages; the left
  side calm and dark.

## The last call

### `web_finale` · The road ahead
- **priority:** 1 · **use:** the closing band behind the last call to play. **size:** 21:9; the middle 40% calm.
- **image prompt:** _[web anchor]_ ultra-wide 21:9 painting: at dawn [the Last Pilgrim] walks away from the viewer
  across [the Marches] toward a far golden horizon of mountains, [the Wayfarer] sitting tiny in the ruined temple on
  its back; behind it, in its huge footprints in the ash, the first small green shoots grow; the middle of the picture
  open luminous sky with god rays.

## The loading screens

A map opens behind one of these; the map's name, a tip and the load's progress sit over it. **size:** 16:9; the
subject inside the middle 40% of the width (an upright phone crops to it), the bottom 25% darker (the line and the
bar).

### `load_causeway` · The Broken Causeway
- **priority:** 1
- **image prompt:** _[web anchor]_ wide 16:9 painting, the subject in the centre: the broken arches of a huge ancient
  aqueduct over a ruined stone causeway under a warm amber sky, [the Last Pilgrim] walking under the arches in the
  distance, ash drifting; the bottom quarter dark ash ground.

### `load_ravine` · The Hollow Ravine
- **priority:** 1
- **image prompt:** _[web anchor]_ wide 16:9 painting, the subject in the centre: a deep rocky ravine at dusk, violet
  Hollow growths in its shadows, [the kneeling statue] on its rim against a purple-orange sky, a thin road winding down;
  the bottom quarter dark rock.

### `load_black_gate` · The Black Gate
- **priority:** 1
- **image prompt:** _[web anchor]_ wide 16:9 painting, the subject in the centre: [the Black Gate] rising alone from
  the ash under a dark blood-red sky, its teal runes faintly glowing, embers drifting, the road leading straight to it;
  the bottom quarter dark ash ground.

### `load_shrine` · The forgotten shrine
- **priority:** 1
- **image prompt:** _[web anchor]_ wide 16:9 painting, the subject in the centre: [the shrine] in a dead forest of
  black trees, its golden light spilling across the ash, [the Wayfarer] approaching small along an overgrown path, the
  Resonator answering with teal light; the bottom quarter dark ground.

### `load_rest` · The rest
- **priority:** 1
- **image prompt:** _[web anchor]_ wide 16:9 painting, the subject in the centre: [the Last Pilgrim] lying down to rest
  like a great hound under a starry night sky, its arms laid forward, its core glowing softly as it breathes; a small
  warm fire in the ruined temple on its back where [the Wayfarer] sits; the bottom quarter dark ash ground.
