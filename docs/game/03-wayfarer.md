# 03 · The Wayfarer

The player's character (`wayfarers/wayfarer.json`). A capable fighter, small against the world: the
colossus is the greater power, but the Wayfarer decides fights by **movement, positioning and three skills**.
Attacks are automatic; there is no attack button.

## Numbers

| Value | MVP | Notes |
| ----- | --- | ----- |
| Health | 100 | One hit takes at most 35 (`MAX_HIT_DAMAGE`, 07-fairness.md) |
| Speed | 5.5 m/s | Faster than every common Hollow; the Hollow Stalker runs 5 |
| Acceleration | 8 steps | To full speed and back to rest |
| Radius | 0.4 m | A circle on the cell grid (ADR 0014) |
| Pickup radius | 2.5 m | Fragments and materials drift in; ×1.5 inside the Wake |
| Mercy | 40 steps | No further damage after a hit |

## Movement

Acceleration toward the stick's direction at its strength; sliding along cliffs and ruins; the colossus's feet push
the Wayfarer out gently and never trap them. Facing follows movement, except while an attack swings (it faces the
target). Drift cells (`~`, ash drifts) slow to 70 %.

## The weapon

The equipped weapon attacks by itself (`weapons/*.json`). The MVP has one, the **Wayfarer's Blade**:

| Blade | Value |
| ----- | ----- |
| Range | 2.2 m from the Wayfarer's edge |
| Arc | 120° toward the target |
| Damage | 12 per hit, up to 4 targets in the arc |
| Every | 36 steps (0.6 s) |
| Critical | 5 % chance, × 1.75 |

**Targeting** (the same for every weapon): the nearest Hollow in range, ties broken by entity order; a target stays
chosen until it dies or leaves range; a marked target (by the colossus's gaze, after the MVP) wins. Moving does not
stop the swing. After the MVP: Resonance Staff (long range, slow), Twin Blades (fast, short), Storm Bow
(projectiles, long range), each a different `attack` primitive.

## Skills

Exactly three, always in the same order on screen (`skills/*.json`, slot `dash`, `burst`, `mark`).

### Dash · mobility

A burst of 5 m in the stick's direction (or the facing, without input) over 11 steps; **nothing touches the Wayfarer
during it**. Cooldown 300 steps (5 s). Uses: leave a group, cross a warning, reach pickups, slip between formations.
Boons: longer dash, Trail of Light (a line that burns the Hollow). After the MVP: resistance after the dash, a partial
reset on an elite kill.

### Arc Burst · area

A ring round the Wayfarer: radius 3.5 m, 30 damage, knockback 1.5 m, after a wind-up of 6 steps. Cooldown 600 steps
(10 s). Uses: clear a crowd, break a formation, hurt an elite, protect a channel at a shrine. Boons: wider ring. After
the MVP: more waves, elements, bonus damage to marked Hollow.

### Guardian's Mark · colossus synergy

**The signature skill.** The Wayfarer marks a place within 9 m; the colossus answers with its directed support
(Groundbreaker in the MVP, 04-colossus.md#supports). Placement:

- **Tap** (or E with no mouse): auto-aim at the densest group of Hollow within 9 m, a breaker or elite winning ties;
  nothing in range: 4 m ahead.
- **Drag from the button** (or E at the mouse cursor): a reticle shows where; release marks, dragging back cancels.

The colossus answers after **45 steps inside the Wake, 90 outside**, and only within **40 m** of its body (beyond that
the button shows the colossus is out of reach). Its blow is shown on the ground from the moment of the mark. Cooldown
900 steps (15 s), ×0.8 inside the Wake. The colossus spends core energy for it (25); without energy, the mark fails
with a sign and refunds half its cooldown.

The player should feel they are not only fighting beside the giant: they are learning to coordinate with it.

## Falling

At 0 health the Wayfarer falls. If the colossus has **40 core energy**, its core flares and a Resonance Pulse lifts the
Wayfarer onto its back after 3 seconds, with half health (a colossus moment; carried relics drop where they fell). If
not, the journey ends. The fall and the lift: M1.A6 (the core's flare, the lift onto its back); M4.A4 makes it the
Pulse's and lands the Wayfarer beside it.

## Equipment (after the MVP)

Slots: weapon, armour, Resonator, two relics (relics change play: damage near the colossus, better exploration
rewards, faster cooldowns, survival outside the Wake). Wayfarer progression unlocks weapons, relics and looks;
docs/roadmap-full.md.
