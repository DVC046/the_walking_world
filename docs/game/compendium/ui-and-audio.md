# Compendium · UI and audio

## Icons

Icons are simple line drawings in `apps/client/src/ui/kit/icons.tsx` (24 × 24, a 1.75 px stroke, `currentColor`), so the
kit's tokens colour them. Every boon, skill, resource, upgrade, zone, site kind, Archive section, memory and screen has
one (`icons.test.ts` checks them against the content; the gallery shows them at 24 and 48 px). What names no `icon`
in its data finds it there: `ZONE_ICONS`, `ARCHIVE_ICONS`, `upgradeIcon` (its id, else its zone), `siteIcon` (its kind, else
discovery), `memoryIcon` (its id, else memory).

- **Now:** blade, dash, burst, mark, colossus, slam, pulse, armour, recover, wake, health, gather, elite, fragment,
  ashstone, relic, discovery, memory, compass, warning, objective, archive, expedition; the zones (zone_head, zone_chest,
  zone_arms, zone_back, zone_legs, zone_core); the upgrades by id (stone_knuckles, quake_fists, turret_mount,
  twin_turrets); hollow and boss (the Archive's creatures and bosses); the site kinds shrine, workshop, settlement; the
  memory the_keepers_hands; play, pause, settings, back, info.
- **Later:** carved-stone icons with a gold rim and a teal glow inside, drawn as a set by one hand, still readable at 24
  px. **Image prompt:** A set of game UI icons carved into dark basalt with pale-gold rims and teal glowing symbols: a
  sword, a dash streak, a burst ring, a target sigil, a giant's fist, a shield, a crystal shard, a cog, a scroll; flat
  front view, consistent style, on a plain background.

## The title picture

- **Now:** the live title scene (`rendering/title/`): the colossus walking across the ash from primitives, pillars
  passing, embers, the Wayfarer beside its hand.
- **Later:** the same scene with the reworked models, plus a painted key art for the stores. **Image prompt:** Key art:
  an enormous ancient stone colossus with a ruined temple on its back walking across a grey ash wasteland at dusk, a
  small hooded pilgrim with a glowing teal chest walking beside its hand, a vast black gate far ahead, warm light
  breaking through an amber sky, epic and hopeful, wide composition with space for a title at the top.

## Memory stills

One memory in the MVP (The Keeper's Hands, 02-story.md): three stills shown with words.

- **Now:** the stills are three small staged scenes rendered from the kit's models with a sepia grade.
- **Later:** painted stills. **Image prompts:** (1) Many small robed people building a stone colossus with ropes and
  scaffolds under a golden sky, the colossus's hands open on the ground. (2) A keeper in robes placing a glowing teal
  crystal into the chest of a kneeling stone giant. (3) The giant walking away across green land while the people wave
  from its hand, sunset, painterly.

## Sounds

Synthesised from recipes (12-audio.md, docs/systems/audio.md from M5.B1); the cue list is the recipes' index.

- **Later:** recorded or designed sounds for the colossus (stone, roots, a heart of light), the Hollow (whispers, dry
  clicks, screeches), the resonator (a glassy hum) and a score for the colossus's theme. **Audio prompt (for a music
  tool):** Slow, melancholic and hopeful orchestral theme, a low drone, a solo cello melody, distant deep drums like
  giant footsteps, a soft choir, ancient and warm, 70 bpm.
