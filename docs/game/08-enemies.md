# 08 · The Hollow

Each enemy has a **clear purpose**; none is a basic monster with more health. Enemies are data (`enemies/*.json`): a
role, targets, behaviours and attacks as primitives (ADR 0013). The rules read roles, never ids.

## Roles

| Role | Purpose | MVP |
| ---- | ------- | --- |
| `swarm` | Threat by numbers; nibble the colossus's legs | Hollowling |
| `pursuer` | Attack the colossus's legs; charge whoever blocks them | Ravager |
| `ranged` | Hit from a distance; strengthen the others | Screamer |
| `elite` | Hunt the Wayfarer outside the Wake; guard sites | Hollow Stalker |
| `breaker` | Attack a zone of the colossus with heavy blows; must be interrupted | The Ashen Maw (mini-boss) |
| `defender` | Block narrow ways, protect others (after the MVP: Rootbound) | — |
| `burrower` | Travel underground, rise near the legs (after the MVP: Burrower) | — |

## Targets

An enemy goes for the Wayfarer when they are within its `aggro` (and, for `outsideWakeOnly`, outside the Wake), else
for what it `prefer`s; at the colossus it attacks its `zone`, standing at the nearest foot (legs) or under the body
(back, from range). The Hollow never enter the colossus's feet; footfalls throw them out.

## Behaviours

First that applies, in order: `swarm` (keep `spacing` from kin, encircle), `chase` (straight toward the target, around
blocked cells by a flow field per target), `keep_distance` (stay between `min` and `max` from the target), `guard`
(keep its post until the Wayfarer comes within `radius` of it or hurts it; then growl half a second and hunt; back to
the post when it may no longer go for the Wayfarer: down, or in the Wake for `outsideWakeOnly`), `flank` (after the
MVP: approach at an angle to the colossus's way), `burrow` (after the MVP).

## Attacks

Every attack is a phase machine: **warn** (the pose and the ground marking), **act**, **rest** (07-fairness.md).

| Attack | What it does |
| ------ | ------------ |
| `bite` | A lunge to `reach`; hits the Wayfarer (`damage`) or the colossus's zone (`colossusDamage`) |
| `charge` | A run along a line fixed at the warning's start (`length` × `width`) |
| `spit` | A slow projectile to the place the target stood when the warning started; a wall stops it, the colossus's legs take it, the blade and Arc Burst cut it |
| `leap` | A jump to a place within `range`; hurts in `radius` where it lands |
| `ring` | A circle round the attacker |
| `scream` | Nearby Hollow move faster for a while; hurts nobody |
| `maul` | A breaker's heavy blow at a zone: damage and stability; **interrupted** by Groundbreaker or by breaking a weak point |

## The MVP's Hollow

| Enemy | Health · speed · radius | Attacks | Drops |
| ----- | ----------------------- | ------- | ----- |
| **Hollowling** | 18 · 4.2 m/s · 0.35 m | bite 6 (legs 2), warn 30 | 1 fragment, 5 % ashstone |
| **Ravager** | 90 · 3.4 · 0.7 | bite 12 (legs 12); charge 18 (legs 30), 6 m line, warn 45 | 3 fragments, 25 % ashstone |
| **Screamer** | 40 · 2.5 · 0.5; keeps 10–14 m | spit 8 (back 10), warn 40; scream +20 % speed, 7 m, warn 60 | 2 fragments, 15 % ashstone |
| **Hollow Stalker** (elite) | 420 · 5 · 0.6; outside the Wake only, never enters it, withdraws when the Wayfarer returns; guards a site | bite 16, warn 30; leap 24 in 2 m, 9 m range, warn 50 | 15 fragments, 5 ashstone |
| **The Ashen Maw** (boss) | 2,400 · 2.4 · 2.6 | phases below | 40 fragments, 20 ashstone, 4 relic parts |

## The Ashen Maw

A colossus breaker that surfaces before the Black Gate and goes for the giant's legs. A boss combines the Wayfarer's
fighting, the colossus's support and the place.

1. **Above 60 %:** it mauls the legs (60, stability 25, warn 75) and rings the ground round itself (22 in 5 m, warn 60).
   A Groundbreaker landing during a maul's warning **interrupts** it and stuns the Maw.
2. **Below 60 %:** it rears before each maul and opens **two glowing sacs** for 3 s (150 health each; the rear is the
   maul's warning): it takes half again from every blow meanwhile, and breaking one interrupts the maul and stuns it
   for 2 s; harder mauls.
3. **Below 30 %:** it burrows and erupts under the Wayfarer's place (leap 30 in 4 m, warn 90), then mauls faster.

Between phases it **roars** for 2 s, attacking nothing, and calls Hollow: five Hollowlings into the second, two
Ravagers and four Hollowlings into the third. It surfaces as the colossus enters the arena, and the colossus stands
there until it falls, then walks on to the gate. Hollowlings keep coming in small groups. The colossus's sweep and footfalls matter here; the arena (`B`) is open.

## After the MVP

Burrowers (underground, rise at the legs, leave hazards), Rootbound (durable, protect others, block narrows), more
breakers (one per zone), and the bosses of later regions: the Bell Warden (sound against the core; ancient structures
in the arena weaken it), the Root Devourer (feeds on the energy channels; destroy its growths first), the Hollow
Shepherd (turns ordinary waves into coordinated attacks).
