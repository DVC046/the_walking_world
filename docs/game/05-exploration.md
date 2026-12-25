# 05 · Exploration beyond the colossus

The feature that sets the game apart from other auto-attack survival games. The player should not spend the journey
standing next to the giant: there must be **meaningful reasons to leave its protection**, and leaving must never feel
like a punishment.

## The Wake

The **Guardian's Wake** is the colossus's area of protection: a circle of **14 m** round its body's centre, shown on
the ground as a faint ring of teal light when the Wayfarer is near its edge, outside it, or in a quiet phase.

| Inside the Wake | Outside the Wake |
| --------------- | ---------------- |
| The Wayfarer takes 20 % less damage | The Hollow hit with their full damage |
| Health returns 1 per second when not hit for 3 s | No regeneration |
| Pickup radius ×1.5 | The Hollow Stalker hunts |
| Guardian's Mark answers in 45 steps, cooldown ×0.8 | The mark answers in 90 steps, only within 40 m of the colossus |
| Resonance Pulse can trigger | Hidden sites, side pockets, relics |
| A carried relic counts as delivered | A carried relic drops where the Wayfarer falls |

The farther the Wayfarer goes, the greater the reward; the colossus keeps walking, so the player decides how long they
can stay away.

## Distance bands

| Distance from the colossus | What happens |
| -------------------------- | ------------ |
| ≤ 14 m | Inside the Wake |
| 14–45 m | Exploring: the compass appears with the distance |
| > 45 m | Far: the colossus slows to half speed; the compass pulses; the mark is out of reach beyond 40 m; the colossus holds (below) |
| > 70 m | Lost: the Resonator offers the **recall** at once (no cooldown wait) |

**A waiting colossus.** The Hollow keep coming while the Wayfarer is away, but no faster than the colossus walks: their
groups come by its walk, so waiting for the Wayfarer brings no more of them on its way. While the Wayfarer is far or
lost, the colossus **holds**: the Hollow wear it down to a quarter of its vitality and no lower, its zones still
breaking. A journey never ends because the Wayfarer was far away; coming back to a colossus at a quarter with the Hollow
at its legs is the price, and the reason to hurry (07-fairness.md).

## The way back

The player never becomes permanently separated from the colossus.

- A **compass** at the screen's edge points to the colossus whenever it is off screen or the Wayfarer is outside the
  Wake, with the distance in metres.
- The colossus's **route** ahead is drawn as a faint line on the ground for a few seconds after leaving the Wake, and
  in quiet phases while the Wayfarer is outside it.
- A **transition warning** appears when the colossus is 20 s from the map's end; it then waits for the Wayfarer.
- **The recall:** hold the recall button (or R; 14-controls.md) for 1 s when outside the Wake: the Resonator pulls
  the Wayfarer back to the safe side of the colossus, a free place beside it inside the Wake away from the Hollow (a
  teal tether line, a short flight). A hit restarts the hold; a carried relic comes too.
  Cooldown 60 s, or none beyond 70 m. Built in M2.A4.

## Sites

Each map holds several optional **sites** (`discoveries/*.json`), placed in side modules at a depth of one to three
modules from the route (06-maps.md). Interacting is holding the button in the site's circle (2.5 m) for its `channel` (1.5–2.5 s);
letting go keeps the progress, and a hit restarts it when it is interruptible.

| Kind | MVP site | Reward |
| ---- | -------- | ------ |
| Forgotten Shrine | `forgotten_shrine` | A story memory, a boon offer, half health |
| Ancient Workshop | `ancient_workshop` | Relic parts and ashstone (colossus materials) |
| Hidden workshop | `hidden_workshop` (Hollow Ravine, depth 3, guarded by the Hollow Stalker) | The **Crystal Lens** (once per profile) and relic parts |
| Abandoned Settlement | `hidden_settlement` | Ashstone, full health, a lore line |
| After the MVP | Living Grove, Collapsed Sanctuary, Hollow Nest, Hidden Passage | Biological upgrades, equipment, rare materials, a shorter or richer route |

Not every discovery is a chest: some tell something about the world. Sites glow (discovery cyan or gold) and are visible
from the route through gaps, so curiosity has something to see.

## Rewards that only exploration gives

Exploration's rewards cannot be farmed in combat: the Crystal Lens (the turret), memories, relic parts in quantity,
Archive entries of sites. Some of the strongest upgrades need them (09-progression.md).

## Relics carried home

A **relic** (the Crystal Lens) is carried: it shows on the Wayfarer's back and on the HUD, weighs it down (70 % of its
speed, no Dash: carrying it home is the risk), is taken up by holding Interact beside it, counts only once inside the
Wake, and drops where the Wayfarer falls (a beam marks it; it can be picked up again). Delivering it is a small colossus
moment (its back glows where the turret will grow).

## Risk and reward

The player chooses between staying close and fighting safely, exploring nearby for moderate rewards, venturing far for a
rare find, and entering a guarded place for a powerful one. **They always know when they take a risk:** the Wake's ring,
the compass, the Stalker's growl before it shows, a site's guard visible from its entrance. No unavoidable surprise
attack hides a major danger (07-fairness.md).

## The MVP proof

In Hollow Ravine: leave the Wake in the quiet phase, follow a side canyon to the hidden workshop, beat or avoid the
Stalker, open the workshop, carry the lens back before the colossus leaves the map, and grow the turret at the sanctuary.
If players do not want to do this, the system needs work (M2.G1).
