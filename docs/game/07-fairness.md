# 07 · Fairness

Combat must stay readable with a tiny Wayfarer, an enormous colossus and many Hollow on a phone screen. Fairness is
**by construction**: rules in the schemas and the simulation, proved by tests, not hoped for.

## The floors

| Rule | Value | Where it is enforced |
| ---- | ----- | -------------------- |
| Every attack that hurts the Wayfarer warns first | ≥ 30 steps (0.5 s) | `MIN_WARNING_STEPS`, the `Enemy` schema |
| An area wider than 3 m warns longer | ≥ 60 steps (1 s) | `MIN_BIG_WARNING_STEPS`, `BIG_AREA` |
| One hit takes at most | 35 of 100 health | `MAX_HIT_DAMAGE` |
| An attacker rests at least as long as it warns | cooldown ≥ warn | the `Enemy` schema |
| No hit during the mercy after a hit | 40 steps | the Wayfarer's `mercy` |
| Nothing spawns near the Wayfarer | ≥ 14 m, off screen where possible | `MIN_SPAWN_DISTANCE`, the director |
| The colossus never hurts the Wayfarer | its blows, sweeps and footfalls push only | game-core, a property test |
| The colossus's blows are shown before they land | windup ≥ 30 steps | the `Support` schema |
| A breaker's blow at the colossus can be interrupted | Groundbreaker, stuns, weak points | 08-enemies.md |
| The way back is always open | the recall, the colossus waits | 05-exploration.md |
| Every site can be reached and left | reachability by radius, return ≤ 45 s | worldgen checks, `MAX_SITE_RETURN` |

A property test (M1.A1) plays thousands of steps of random input and finds no damage without a warning of the right
length before it, and no hit outside the area that was shown. Over seeds (M3.A6): 5,000 maps of each pass every map
check and the colossus's feet on its walked path, and 500 scripted runs on them find no hit without its warning, no
Hollow entering within 14 m, nobody stuck and the colossus never blocked (docs/systems/testing.md#the-slow-tier).

## How danger shows

- **Ground markings** in ember red-orange, the shape of the area (circle, line, cone), filling as the warning runs out.
- **A pose** for each attack: the Hollow rears, crouches or inflates; the warning reads from the silhouette alone.
- **Direction:** a charge shows its line from the start; a spit shows a small target circle where it will land.
- **Sound:** a rising cue per attack family, the same everywhere (12-audio.md).
- **Off screen:** an ember chevron at the screen edge for any warning aimed at the Wayfarer that started off screen.
- **The colossus's blows** wind up in teal, never in the warning colour: teal is help, ember is harm. With the
  colour-blind safe setting, help fills with a grid and harm with stripes: told apart without colour.

The reach of an attack is fixed when its warning starts; moving out of the shown area is always enough.

## Readability

- At most **120 Hollow** alive at once (an encounter's `cap` is lower), and at most 40 projectiles.
- Clear silhouettes per family; the Wayfarer always drawn on top with a thin outline when hidden behind the colossus.
- Large effects are limited (two big ones at a time); the background calms during intense phases.
- The camera keeps the Wayfarer prominent (ADR 0024).

## No unavoidable surprises

A major danger never hides behind an unavoidable surprise: the Stalker growls and its eyes show before it attacks; a
guarded site's guard is visible from its entrance; the boss's arrival is announced; an ambush comes from spawn spots at
least 14 m away. Optional danger is always visibly optional.

## Being lost

The player is never lost: the compass, the route line, the colossus that slows and waits, the recall without cooldown
beyond 70 m (05-exploration.md). A journey never ends because the Wayfarer was far away.
