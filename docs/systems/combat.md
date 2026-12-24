# Combat

`packages/game-core`: `damage.ts` and `attack/`. The rules are in docs/game/07-fairness.md (the floors) and
docs/game/08-enemies.md#attacks; the design in docs/architecture/technical-design.md#the-simulation. This page is what
the code does now (M1.A1, A2, A3). The Hollow (M1.A4) and the colossus's blows (M1.A5) build
on it.

## The damage path

Every hit goes through `damage.ts`:

- **`dealtDamage(amount, armour, taken)`**: armour (a share, 0–0.8) takes its part, then the multiplier (the Wake's
  `damageTaken`, boons: not applied yet, M2 and M4); rounded to a whole number, at least 1 when anything is left.
- **The Wayfarer: `hurtWayfarer(world, blow)`.** Refused while it is down (health 0) or in its **mercy** (the steps up to
  `wayfarer.mercyUntil`, set to the hit's step + the data's `mercy`, 40). Otherwise at most `MAX_HIT_DAMAGE` (35), the
  mercy starts, the knockback starts, and `wayfarer_hurt` is emitted at its place (`subject` the attack's id, `amount`
  the damage, `ref`); at no health left `wayfarer_fell` once. What falling does is the journey's (M1.C4, M3).
- **The colossus: `hitColossus(world, blow, zone?)`.** Its `armour`, then vitality; the zone's integrity when the zone is
  given and the colossus has it (`zone_hit`: `subject` the zone's index, −1 for none, `amount`, `ref` the zone's name).
  A zone at no integrity is `broken` once (`zone_broken`); what breaking costs, stability and stagger are M1.A5.
- **The colossus never hurts the Wayfarer:** its blows call `pushWayfarer(world, fromX, fromZ, distance)`, a knockback
  with no damage and no mercy.
- **The Hollow: `hitTarget(world, target, subject, x, z, amount, { armour, taken, ref })`** on anything with `health`:
  no cap, no mercy; `hit` with the target's index. The caller removes what fell.

### Knockback

A shove away from the blow's origin, spread over `KNOCKBACK_STEPS` (8): the Wayfarer's `kx`, `kz` (m/s) and
`knockSteps`. The **damage** system (`runDamage`, after movement) moves it its share each step with `moveBody`, sliding
along walls and round standing feet; a wall takes away the part of the shove into it. A Hollow's hit shoves
`HIT_KNOCKBACK` (0.8 m) unless the attack says otherwise; `knockDistance(knockback, mass)` scales a shove by a Hollow's
`mass` (0 takes it all, 1 never moves).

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
| `spit` | a circle of `SPIT_RADIUS` (0.8 m) at the target, at most `range` away; the warning grows by its flight | `damage`, `colossusDamage` |
| `leap` | a circle of `radius` at the target, at most `range` away | `damage` |
| `ring` | a circle of `radius` round the attacker | `damage` |
| `scream` | a circle of `radius` round the attacker | nobody (the haste is the Hollow's, M3) |
| `maul` | a circle of `MAUL_RADIUS` (1.5 m) at the target on the colossus | `colossusDamage` on its `zone` |

The attacker's own movement (a lunge, a charge's run, a leap's flight) is the Hollow's (M1.A4): the shape does not move.
Rings with a hole and cones come from code for now (the Ashen Maw, M3).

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
  It joins the world, the hash and the step with the Hollow's table (M1.A4).

## The skills

`wayfarer/skills/` (M1.A3): Dash, Arc Burst and the Guardian's Mark from the data, by slot (the Wayfarer's
`skills.dash|burst|mark` ids; `createSkillsState(world)` throws on a missing skill or one in another slot). The Hollow
are a `SkillTargets` view: the weapon's columns plus `mass?`, `priority?` (above 0: an elite or a breaker) and
`shove?(i, dx, dz)` (the table's owner spreads a shove over its steps).

- **`runSkills(world, frame, state, targets)`**, after steering in the `wayfarer` system: every slot's rest counts down;
  a press (`world.input.pressed`, so a held button presses once) waits `BUFFER_STEPS` (6) steps beyond its own; each
  waiting slot fires the first step it is ready (rest 0 and nothing of its own under way), dash, burst, mark in that
  order. Then the dash moves and the wind-up counts down. Down (health 0): nothing fires, presses, a dash and a
  wind-up are dropped. Rests are whole steps from the press: a 300-step dash is ready again 300 steps later.
- **Dash:** `distance` m along the stick (the facing without input) over `steps` steps: it sets the velocity after
  steering, so the movement system slides it along walls, and faces it; at the end its speed is brought back to its top
  speed. With `invulnerable` its mercy (`wayfarer.mercyUntil`) is held to the dash's last step, so the damage path
  refuses every hit, and a knockback under way is dropped on each dash step (a push the colossus gives inside a dash
  step still moves it that step: M1.A5). `skill_used` (`ref` the skill, `amount` its steps).
- **Arc Burst:** `skill_used` at the press (`amount` the wind-up, `shape` the ring); `windup` steps later the ring round
  the Wayfarer, where it stands then, strikes every body any part of which is within `radius`: `swung` (`subject` the
  bodies hit, `amount` the damage, `ref`, `shape`), `hitTarget` each (armour), and a shove of `knockDistance(knockback,
  mass)` straight away from the Wayfarer to those still standing.
- **The Mark:** a tap (no aim in the frame) takes the best group with its centre within `range` of the Wayfarer: a group
  is the Hollow within the answer's radius of one Hollow (`markGroupRadius`: the colossus's first mark-triggered
  support with a radius, Groundbreaker's 4 m; else `MARK_GROUP_RADIUS` 3), so it counts what the blow would hit; the
  most Hollow win, then a group with an elite or a breaker, then the nearest centre, then the lowest index. Nothing in
  range: `MARK_AHEAD` (4 m) along the facing. An aimed mark (the frame's offset, held to `range`) snaps to the best group
  centred within `MARK_SNAP` (1.5 m) of it. The mark is refused while the Wayfarer is beyond `reach` of the colossus's
  centre (`markInReach`, for the button). Placed: `markX`, `markZ`, `markAt`, `answerAt` (`response.inWake` inside the
  Wake, the colossus's `wake.radius` round its centre: `inWake`; `response.outside` beyond); the rest is `cooldown ×
  nearCooldown` inside the Wake. `mark_placed` at the mark (`subject` the Hollow it centres on or −1, `amount` the
  response steps, `ref`). The answer, its energy and the refund of half the rest when it fails (`refundCooldown`) are the
  colossus's (M1.A5).
- **State:** `SkillsState` (the three defs; per slot `cooldown`, `full`, `buffer`, `uses`; the dash, the wind-up, the
  last mark); `hashSkills(h, state)`; `cooldownShare(state, slot)` for the HUD's rings. It joins the world, the hash
  and the step with the colossus's answer (M1.A5).

## Tests

`shape.test.ts`: each shape's edges, padding, wide cones, the big-area floor. `damage.test.ts`: armour and multipliers,
the cap and the mercy step by step, falling once, a knockback's length and a wall stopping it, the colossus pushing
without hurting, zones breaking once, `hit` on a Hollow. `system.test.ts`: the phases step by step, floors raised, a
miss after stepping out, a cancelled warning, hits on the colossus's feet and zones, every kind's shape from the data;
**the warning rule**: 3 × 4,000 steps of random input under random attacks (every kind, cones, rings, warnings from 0 to
90 steps) find no hit without a warning of its floor before it, none outside the shape the `warned` event showed, none
over 35 or inside the mercy, with dozens of hits and misses each; equal runs give equal hashes. `weapon.test.ts`: range
and arc edges (a body's edge in the arc is enough), the max count and its order, armour, the rest between swings, the
sticky target, the facing, nothing while down, the critical rate over 10,000 swings within 1 %, equal hashes for a run
against a circling ring of bodies.
`skills/*.test.ts`: the dash's distance over its steps along the stick and the facing, its speed after, its rest; a wide
blow striking mid-dash leaves the Wayfarer untouched through the dash's last step and hurts it the step after (and
always without `invulnerable`); the burst's wind-up, its edge, armour, the shove by mass, its rest; auto-aim on sets of
groups (the largest, out of range and fallen left out, an elite's tie, the nearest, ahead with none), the aimed mark's
snap and range, the response and rest in and out of the Wake, a press refused out of reach; the buffer's six steps, a
held button, nothing while down, the refund; equal hashes for a run of random presses against a circling ring.
