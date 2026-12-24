# 12 · Audio

Sound tells the player what they cannot watch: the colossus's footsteps, a warning behind them, a boon ready. All
sound is synthesised in code from recipes (`sounds/*.json` from M5.B1, docs/systems/audio.md): no recorded files
before the full release.

## Rules

- **Every warning has a sound** that starts with its telegraph; a big attack's sound is lower and longer.
- **The colossus is heard before it is seen:** deep footfalls, stone grinding, a low hum from its core, a distant
  roar when it strikes. Footfalls fade with distance, so the player knows how far they have strayed.
- **Distance from the Wake** is heard: the music thins and the wind rises outside it; a soft chime at the edge
  coming back.
- **The Hollow** whisper and screech; elites have their own cue when they appear.
- **Discoveries** have a warm bell; a memory a longer theme.
- Sound is never the only channel (07-fairness.md): everything heard is also shown.
- One mix: music, effects and the colossus are three volumes in the settings; mute works at once; the game is fully
  playable silent.

## Music

| Moment | Music |
| ------ | ----- |
| Title, sanctuary | Calm and melancholic: a drone, a slow melody, the colossus's hum |
| Exploration | Mysterious, sparse; the colossus's steps as the beat |
| Combat | The same theme with drums tied to the colossus's footfalls; rises with the encounter's phase |
| Boss | Heavy, a choir pad, the colossus theme in a minor key |
| Memory, ending | Emotional: the colossus theme alone |

**The colossus's theme** (M5.B1) is a short motif heard at the title, at each safe transition and when it strikes.

## Cues for the MVP

Footfall (near, far), core hum, stone strain (stagger), Groundbreaker charge and impact, pulse, sweep, turret shot; the
blade's swing and hit, dash, Arc Burst, the mark placed; hollowling, ravager, screamer, stalker, maw calls and
warnings; fragment pickup, Resonator full, boon chosen; site discovered, relic delivered, upgrade bought; recall; Wake
edge; menu tap and back. The list lives with the recipes.
