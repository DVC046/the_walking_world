# The Walking World: the game in one page

**One final journey. A world worth saving.**

An auto-attack survival and exploration roguelite. The world is dying; across the ash walks the **Last
Pilgrim**, an ancient living colossus of stone, root and light. The player is a small **Wayfarer** with a
Resonator: they fight beside it while it walks its route, leave its protection to explore ruins and
workshops, bring back what they find, and grow the giant. The colossus is a companion, a fortress and a
weapon; it protects the Wayfarer, and the Wayfarer protects it. The real hook is discovering why it keeps
walking. Isometric 3D, low-poly, warm stone and teal light, epic but never grim.

Browser first, one build for phones and desktops (the upright phone is the reference), local-first (no
server before the MVP). An Android shell and an Electron desktop shell follow the MVP. Source: the
director's playbook in `concept/` (its tagline names the game "The Last Pilgrim").

## The loop

The colossus walks a map's route → the Hollow come → the Wayfarer moves, its blade swings by itself, three
skills (Dash, Arc Burst, **Guardian's Mark**: the colossus strikes the marked place) → fragments fill the
Resonator: choose one of three **boons** → a quiet stretch: leave the **Guardian's Wake** for a shrine or a
workshop, come back before the colossus is too far → the map ends at a safe transition → the sanctuary on
its back: spend materials to **develop the colossus** → the next map. Pressure, then recovery.

- **Quick journey** (one map, 3–5 min) and **expedition** (three maps, 10–20 min), saved between maps.
- **The colossus** has vitality, core energy and zones (legs, arms, back) that the Hollow attack and that
  break; its footfalls, sweep, Groundbreaker and Resonance Pulse fight beside you.
- **The Hollow:** swarms, pursuers that go for its legs, ranged screamers, an elite stalker outside the
  Wake, a colossus breaker as the mini-boss.

## Pillars (a feature that breaks one is wrong)

1. **The colossus is a character, not a vehicle:** it reacts, fights, gets hurt, grows visibly.
2. **The Wayfarer stays the hero:** movement, positioning and three skills decide fights.
3. **Exploration is worth it:** the best finds lie off the route, and coming back is always possible.
4. **Fair by construction:** everything that hurts warns first; nobody is lost far from the giant.
5. **Pressure, then recovery:** encounters vary; no session is one long fight.
6. **Short and readable on a phone:** a map in minutes, the screen clear at a glance.
7. **Every journey counts:** a lost one keeps materials, Archive entries and memories.

## The MVP

One region (the Ashen Marches), three maps (Broken Causeway, Hollow Ravine, The Black Gate), the colossus
with walking, footfalls, the sweep, Groundbreaker and Resonance Pulse, core vitality and two upgradeable
zones (arms, back); the Wayfarer with the blade and three skills; the Hollowling, Ravager, Screamer, the
elite Hollow Stalker and the Ashen Maw; three discovery kinds (shrine, workshop, settlement) and a far hidden
workshop; boons, colossus upgrades, materials, the Living Archive and one story memory. The exact list:
15-scope.md#the-mvp.

**The first thing to prove (M1):** a small Wayfarer fights a group; behind them the giant walks; the player
marks the group and the colossus answers with a massive ground strike. If fighting beside the giant is not
fun, more content will not fix it: we stop and fix that first. **Then (M2):** do players want to leave it?

## Assets

In-house models are **simple low-poly on purpose**: they carry the game to the MVP. The Compendium
(`compendium/`) holds each asset's detailed redesign with its image and 3D prompts, and a rework replaces
the model behind the same id without touching the game.

## Chapters

01 world · 02 story · 03 Wayfarer · 04 colossus · 05 exploration · 06 maps · 07 fairness · 08 enemies ·
09 progression · 10 journey · 11 art direction · 12 audio · 13 UI/UX · 14 controls · 15 scope ·
16 design guidance · `compendium/` assets
