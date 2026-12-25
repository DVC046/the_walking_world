# Compendium · Effects

Effects are built in the client from particles, rings, decals and light (`apps/client/src/rendering/`), not models.
Each has a now and a later. A warning's look is part of fairness (07-fairness.md): its shape grows or fills toward the
strike and ends exactly when the hit lands.

| Effect | Now (simple) | Later (rework) |
| ------ | ------------ | -------------- |
| Footfall | A dust ring the size of the footfall's radius, a short camera shake, cracks decal fading in 3 s | Layered dust, stones bouncing, ash rolling outward |
| Groundbreaker wind-up | A teal circle at the mark filling in stripes over the wind-up (the warnings' look), the fists glow | Runes circling in the ring, light gathering up the arms |
| Groundbreaker impact | A white-teal flash, a shock ring to its radius, debris cubes, a crater decal | Shattered ground plates lifting, a glowing crater |
| Resonance Pulse | The body rises and the core swells; a core-white ring and a teal one behind it spreading on the ground to 12 m; rings of light rising round the Wayfarer it mends | Waves of light rolling over the ground, flowers blooming briefly |
| Defensive Sweep | A 9 × 3 m teal strip filling along the arm's path (the colossus's help), then dust rolling outward | A trail of stone dust and ember sparks |
| Crystal Turret shot | The turret turns to its target; a teal bolt with a halo from its crystal to the body, a flash on the crystal; dim while the back is broken | A focused beam with lens flare |
| Blade arc | A teal crescent trail on each swing, brighter on a critical | A layered trail with sparks |
| Dash | A short teal streak, the Wayfarer semi-transparent while invulnerable | Afterimages of light |
| Trail of Light | A 1 m teal line with round ends glowing on the ground along the dash, flaring at each burn, fading at its end | Light pooling in the cracks, embers rising |
| Arc Burst | A teal ring 3.5 m expanding, knocked-back Hollow flash | A burst of runes |
| Guardian's Mark | Aimed: its reach, a preview ring snapped to a group (ember if it would fail); placed: a teal sigil, a line from the resonator to it; failed: an ember cross | A rotating glyph and a beam to the colossus's eyes |
| Hollow warning | Ember-red shapes on the ground (circle, line, cone) filling toward the strike; a violet tell on the creature | The same, with a distortion at the edge |
| Projectile | A violet glowing ball arcing in with a trail of ghosts, an ember ring on its landing circle beating toward the strike; a violet splash where it lands, sparks where it is stopped, a teal flash where it is cut | A shard of corruption with smoke |
| Scream | Its warned ring (the Hollow warning's), a violet wave out to it as it strikes; the Hollow it hastens burn warm | Visible rings of sound, ash shaken off the ground |
| Hit on the Wayfarer | A red edge flash, a small knockback | — |
| Hit on a zone | The zone's plates flash red, cracks glow violet; a broken zone smokes | Chunks fall off |
| The Wake | A faint teal circle 14 m on the ground round the colossus, brighter at its edge when the Wayfarer crosses it | Dust of light and small flowers growing where it walks |
| Route ahead | Faint teal dashes along the colossus's way for 40 m, a few seconds after leaving the Wake | Footprints of light ahead of its feet |
| Recall | A ring filling round its button; a teal tether from the Wayfarer to the colossus while held; a bright streak and a ring where it lands | The Wayfarer drawn along the tether in a short arc of light |
| Pickups drift | Each spinning (its `spin`), lifted as it drifts, three motes trailing to the Wayfarer | — |
| Resonator full | The bar glows gold, the resonator pulses | — |
| The boon moment | Time stops, the field dims, three cards rise in gold light | — |
| Discovery | A gold column of light (a white core) over the site's light, seen from far, sinking once found; a gold ring of its reach; a white flash and a gold ring running out on the find | A beam with motes rising, the site's carvings lighting |
| Hollow death | The body crumbles to ash and a violet wisp rises | — |
| Colossus stagger | Dust, the core flickers, a low groan | — |

The ash motes in the air, the fog at the map's edge and the sky's colour are the scene's (rendering/palette.ts).
