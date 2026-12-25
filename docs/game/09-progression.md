# 09 · Progression

Two kinds of progress (ADR 0021): **boons** that last one journey, and **development** that lasts. Both reward
several activities (combat, exploration, discoveries, bosses, finishing a map), so nothing depends on farming one
enemy.

## Resources

| Resource | Kind | From | For |
| -------- | ---- | ---- | --- |
| Resonance Fragment | fragment (one journey) | Every fallen Hollow | Filling the Resonator: boons |
| Ashstone | material (kept) | Some Hollow, workshops, settlements, bosses | Colossus development |
| Relic Parts | material (kept) | Workshops, bosses | Colossus development |
| Crystal Lens | relic (kept, carried) | The hidden workshop, once per profile | The Crystal Turret |

Fragments, ashstone and relic parts drift to the Wayfarer within the pickup radius. Materials found are kept even
when the journey is lost.

## Boons

Collecting fragments fills the **Resonator**; when full, the game pauses and offers **three boons** (`boons/*.json`).
The bar needs 10 fragments, then 6 more each time (10, 16, 22, …), and starts empty on each map. A shrine also offers one.

- A boon strengthens the **Wayfarer** (blue cards) or the **colossus** (teal cards); the player sometimes chooses
  between improving themselves and improving the giant.
- Up to three ranks; a later rank replaces the earlier rank's effects. Rarity: common, uncommon, rare.
- The offer is controlled (ADR 0022): rarity weights, never two of one tag, one of each target when both have any
  left, ranks before new boons when the build is small, boons that need a structure only when it stands.
- The choice is a frame in the log; boons end with the journey.

| Wayfarer | Effect per rank | Colossus | Effect per rank |
| -------- | --------------- | -------- | --------------- |
| Swift Strikes | attacks +15 % | Heavy Hands | Groundbreaker damage +25 % |
| Keen Edge | critical chance +8 % | Wider Quake | Groundbreaker radius +1 m |
| Long Dash | +30 % distance (II: +60 %, cooldown −15 %) | Steady Pulse | Pulse heals +10 |
| Wide Arc | Arc Burst radius +25 % | Stone Skin | armour +5 % |
| Quick Mark | mark cooldown −15 % | Quick Recovery | recovery +50 % (II: ×2) |
| Gatherer | pickup radius +40 % | | |
| Elite Hunter | +30 % damage to elites and bosses | | |
| Trail of Light | dash leaves a burning line (rare) | | |
| Sturdy Cloak | health +20 | | |

## Colossus development

At the **sanctuary** (between maps, and from the title), materials buy **upgrades** (`upgrades/*.json`) for a zone, rank
by rank. Upgrades are permanent and **show on the body** (an attachment on its sockets, ADR 0015).

| Zone | Upgrade | Cost | Effect |
| ---- | ------- | ---- | ------ |
| Arms | Stone Knuckles | 15 ashstone, 3 relic parts | Groundbreaker radius +1 m, damage +25 % |
| Arms | Quake Fists (needs Knuckles) | 30 ashstone, 6 relic parts | radius +1 m, wind-up −20 % |
| Back | Crystal Turret | 4 relic parts, **the Crystal Lens** | A turret on the back (04-colossus.md#structures) |
| Back | Twin Turrets (needs Turret) | 30 ashstone, 8 relic parts | A second turret |

After the MVP: legs (terrain resistance, faster travel), head (detection, hidden paths), chest (energy capacity and
regeneration), core (ultimate abilities), the equipping of supports, sanctuary rooms.

**The MVP's progress loop:** a first expedition earns enough for Stone Knuckles; the hidden workshop's lens gives the
turret, which changes how the Black Gate plays.

## The Living Archive

A permanent record that gives exploration a purpose (M4.C3): the colossus (its zones and what it has become),
**creatures** (each Hollow on first defeat, with its hint), **sites** (on first discovery), **resources**, **memories**,
bosses. After the MVP: rare creatures, structures, hidden forms. Archive entries come from discovering, not from
repeating.

## Wayfarer progression and the world (after the MVP)

Weapons, relics, skill modifications, armour and looks for the Wayfarer; new regions, alternative routes, special
encounters and ancient structures for the world; companion creatures in the sanctuary. docs/roadmap-full.md.

## What is never sold

Power. Monetisation after the MVP (docs/roadmap-full.md) is optional rewarded ads after a map, one purchase to remove
ads, cosmetics (outfits, weapon looks, colossus armour styles, energy colours, sanctuary decorations), and paid regions
or story expansions.
