# Combat

`packages/game-core`: `damage.ts` and `attack/`. The rules are in docs/game/07-fairness.md (the floors) and
docs/game/08-enemies.md#attacks; the design in docs/architecture/technical-design.md#the-simulation. This page is what
the code does now (M1.A1, A2; the skills, M1.A3: skills.md). The Hollow (M1.A4: hollow.md) and the colossus's blows
(M1.A5: colossus.md#combat) build on it.

## The damage path

Every hit goes through `damage.ts`:

- **`dealtDamage(amount, armour, taken)`**: armour (a share, 0–0.8) takes its part, then the multiplier (the Wake's
  `damageTaken` on the Wayfarer inside it, exploration.md; × `stats.damageTaken`, and a body's own share × `stats.eliteDamage`
  on an elite: progression.md#the-effects); rounded to a whole number, at least 1 when anything is left.
- **The Wayfarer: `hurtWayfarer(world, blow)`.** Refused while it is down (health 0) or in its **mercy** (the steps up to
  `wayfarer.mercyUntil`, set to the hit's step + the data's `mercy`, 40). Otherwise at most `MAX_HIT_DAMAGE` (35), `hurtAt` is the step, the
  mercy starts, the knockback starts, and `wayfarer_hurt` is emitted at its place (`subject` the attack's id, `amount`
  the damage, `ref`); at no health left `wayfarer_fell` once. What falling does is the journey's (M1.C4, M3).
- **The colossus: `hitColossus(world, blow, zone?)`.** Its `armour`, then vitality (down to `vitalityFloor`: it holds
  while the Wayfarer is far, exploration.md#a-waiting-colossus); the zone's integrity when the zone is
  given and the colossus has it (`zone_hit`: `subject` the zone's index, −1 for none, `amount`, `ref` the zone's name).
  A zone at no integrity is `broken` once (`zone_broken`). The blow sets `hurtAt`, and its `stability` (an attack's,
  from a maul's data) wears the colossus's to a stagger: colossus.md#combat, with what breaking costs.
- **The colossus never hurts the Wayfarer:** its blows call `pushWayfarer(world, fromX, fromZ, distance)`, a knockback
  with no damage and no mercy, skipped while an invulnerable dash runs.
- **The Hollow: `hitTarget(world, target, subject, x, z, amount, { armour, taken, ref })`** on anything with `health`:
  no cap, no mercy; `hit` with the target's index. The caller removes what fell. The blade, Arc Burst and the
  colossus's blows pass each body's `armour` and `taken` (a boss's open weak points, boss.md).

### Knockback

A shove away from the blow's origin, spread over `KNOCKBACK_STEPS` (8): the Wayfarer's `kx`, `kz` (m/s) and
`knockSteps`. The **damage** system (`runDamage`, after movement) moves it its share each step with `moveBody`, sliding
along walls and round standing feet; a wall takes away the part of the shove into it. A Hollow's hit shoves the
attack's `knockback` from the data (0.8 m for every hurting attack of the MVP; none when a spec leaves it out);
`knockDistance(knockback, mass)` scales a shove by a Hollow's `mass` (0 takes it all, 1 never moves).

## Shapes

`attack/shape.ts`: `circle(x, z, radius)`, `ring(x, z, inner, radius)`, `line(x, z, tx, tz, length, width)` (from a place
toward a target), `cone(x, z, tx, tz, radius, angle)` (`angle` the full spread in degrees; its half-angle's cosine and
sine are kept so the test needs no trigonometry). Toward its own place a shape points north.

`inShape(shape, x, z, pad = 0)`: the edge is inside. **The Wayfarer is struck when its centre is inside:** stepping out
of the marking is always enough. `pad` widens the test by a body's radius where part of a body is enough (the
colossus's feet).

**Big areas:** `shapeReach` is a radius, or half a line's width; past `BIG_AREA` (3 m) the shape `isBig` and
`minWarning(shape)` is `MIN_BIG_WARNING_STEPS` (60), else `MIN_WARNING_STEPS` (30). A long, narrow charge is not big.

## Attacks

`attack/system.ts`. An attack is a state machine **warn → strike → recover**:

- **`startAttack(world, spec)`** (`AttackSpec`: `owner`, `ref`, `shape`, `warn`, `rest`, `damage`, `colossusDamage`, `zone`,
  `knockback`). The warning is raised to the shape's floor when it hurts the Wayfarer (to 30 when it hurts nobody);
  the rest is raised to the warning (the attacker rests at least as long as it warns). The floors hold by construction,
  whatever the data or a caller asks. `warned` is emitted at once at the shape's anchor (`subject` the attack's id,
  `amount` the warning in steps, `ref`, **`shape`**): the shape is fixed from this step on.
- **The strike** happens on the step `warned + warn`, in the **attacks** system (after movement): `struck` at the
  anchor; the Wayfarer is hurt if its centre is inside the shape then; the colossus is hit if a foot (padded by its
  radius) or its centre is inside, on the spec's zone, else its legs when a foot was in it.
- **The rest** runs `rest` steps after the strike; then the attack ends. `isAttacking(world, owner)` is true from the
  warning to the end of the rest.
- **`cancelAttack(world, id)`**, **`cancelAttacksOf(world, owner)`**: a cancelled warning never strikes (the attacker
  died, Groundbreaker interrupted a maul).

State: `world.attacks` (in the order they started) and `world.nextAttackId`; both in the hash (`hashAttacks`).

## From the data

`planAttack(attack, x, z, tx, tz, owner, ref)` (`attack/plan.ts`) turns an `Attack` of the data, from an attacker at
(x, z) at a target standing at (tx, tz) when the warning starts, into a spec:

| Kind | Shape | Hurts |
| ---- | ----- | ----- |
| `bite` | a line toward the target, `lunge + reach` long, `2 × reach` wide | `damage`, `colossusDamage` |
| `charge` | a line toward the target, `length` × `width` | `damage`, `colossusDamage` |
| `spit` | a circle of its `radius` (0.8 m) at the target, at most `range` away; the warning grows by its flight | `damage`, `colossusDamage` |
| `leap` | a circle of `radius` at the target, at most `range` away | `damage` |
| `ring` | a circle of `radius` round the attacker | `damage` |
| `scream` | a circle of `radius` round the attacker | nobody (the haste is the Hollow's: hollow.md#the-step) |
| `maul` | a circle of its `radius` (1.5 m) at the target on the colossus | `colossusDamage` on its `zone` |

The attacker's own movement (a lunge, a charge's run, a leap's flight) is the Hollow's (M1.A4): the shape does not move.
Rings with a hole and cones come from code for now (the Ashen Maw, M3). Every size and shove is the data's (M5.A3); a
spit's `radius` counts as an area for the schema's warning floor.

## Projectiles

`projectiles/` (M3.A2). A spit is an attack (its landing circle warned at once, the warning its wind-up plus its flight)
and a **projectile** that carries it there; the attack system strikes the circle, the projectile decides whether it gets
there. The table (`table.ts`, typed arrays, the Hollow's capacity): `attack`, `owner`, `fromX`/`fromZ`, `toX`/`toZ`,
`launchAt`, `landAt` (the strike), `x`/`z`; `hashProjectiles` in the world's hash. `addSpit(world, attack, flight, owner,
x, z)` adds one as the attack starts (none free: the attack is cancelled; `hasRoom` asks first).

`runProjectiles` (the `projectiles` system, after movement, before the attacks), each in slot order:

- **In the mouth** until `launchAt` (`landAt` − the flight): it follows its owner. Its attack gone (the owner fell):
  `lost`.
- **The launch**: it leaves from where its owner stands (`projectile_launched`, `amount` the flight in steps) and moves on
  its straight line so that it reaches the circle's middle on `landAt`, checked in pieces of 0.1 m.
- **Stopped**: a blocked cell (`wall`) or a foot of the colossus (`colossus`: its `colossusDamage` hits the legs) under a
  piece; a `swung` shape of this step (the blade, Arc Burst) reaching within its `radius` (the spit's `projectile`,
  0.25 m, kept in the table) of where it was in flight (`cut`). Its attack is cancelled: the warned circle never strikes.
- **Landed** on `landAt`: the attack strikes this step.

Each end is a `projectile_ended` at its place (`subject` the slot, `amount` its `PROJECTILE_END`: landed 0, wall 1,
colossus 2, cut 3, lost 4, `ref` the attacker). The blade swings at the Hollow, not at projectiles: it cuts the ones its
arc happens to cover.

## The weapon

`wayfarer/weapon.ts` (M1.A2): the Wayfarer's weapon swings by itself, its numbers from the data's `arc` attack (a
`shot` does nothing until its primitive, after the MVP). It sees the Hollow as a `WeaponTargets` view (columns `x`, `z`,
`radius`, `health`, `armour?`, index for index), so it knows nothing of how they are kept.

- **Range** runs from the Wayfarer's edge to the body's edge (`inRange`). **`chooseTarget`**: the current target while it
  stands in range, else the nearest (ties by index); −1 for none.
- **`runWeapon(world, frame, state, targets)`**, each step: the rest (`cooldown`) counts down; the target is chosen;
  while the stick is idle (no move, no aim) the Wayfarer turns to it; when ready, the arc swings toward it: a cone from
  the Wayfarer's centre, its radius plus the range, `arc` degrees wide (`swingShape`). It hits up to `maxTargets`
  bodies any part of which it reaches, the target first, then the nearest (`swingHits`), each through `hitTarget`
  (armour, `hit` with the body's index and the weapon's id). A swing is critical with `critChance` (one draw from the
  world's `crit` stream) and deals `damage × critMul`. `swung` at the Wayfarer: `shape` the arc, `subject` the bodies
  hit, `amount` the blow before armour (above the data's damage: critical), `ref` the weapon. The rest restarts at
  `every`; with no target it swings at once when one comes. Moving does not stop it; a Wayfarer that is down does
  nothing. A target that fell is let go (the Hollow's system removes it).
- **State:** `WeaponState` (`def`, `cooldown`, `target`, `swings`) from `createWeaponState(world)`; `hashWeapon(h, state)`.
  It is `world.weapon`, in the hash, and runs in the `wayfarer` slot after steering on the Hollow's table (M1.A4,
  hollow.md).

## The skills

Dash, Arc Burst and the Guardian's Mark (M1.A3): docs/systems/skills.md.

## Tests

`shape.test.ts`: each shape's edges, padding, wide cones, the big-area floor. `damage.test.ts`: armour and multipliers,
the cap and the mercy step by step, falling once, a knockback's length and a wall stopping it, the colossus pushing
without hurting, zones breaking once, `hit` on a Hollow. `system.test.ts`: the phases step by step, floors raised, a
miss after stepping out, a cancelled warning, hits on the colossus's feet and zones, every kind's shape from the data;
`projectiles.test.ts`: a wall and a foot stop a projectile (none past the wall, the legs hit), a swing cuts it in flight
and not in the mouth, Arc Burst cuts it, an owner's fall loses it; the circle never strikes after any of them;
**the warning rule**: 3 × 4,000 steps of random input under random attacks (every kind, cones, rings, warnings from 0 to
90 steps) find no hit without a warning of its floor before it, none outside the shape the `warned` event showed, none
over 35 or inside the mercy, with dozens of hits and misses each; equal runs give equal hashes. `weapon.test.ts`: range
and arc edges (a body's edge in the arc is enough), the max count and its order, armour, the rest between swings, the
sticky target, the facing, nothing while down, the critical rate over 10,000 swings within 1 %, equal hashes for a run
against a circling ring of bodies.
