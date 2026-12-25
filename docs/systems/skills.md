# Skills

`packages/game-core/src/wayfarer/skills/`: the Wayfarer's three skills. The design: docs/game/03-wayfarer.md#skills and
docs/game/14-controls.md#rules; the damage path, shapes and knockback they use: combat.md.

## How they work

`wayfarer/skills/` (M1.A3): Dash, Arc Burst and the Guardian's Mark from the data, by slot (the Wayfarer's
`skills.dash|burst|mark` ids; `createSkillsState(world)` throws on a missing skill or one in another slot). The Hollow
are a `SkillTargets` view: the weapon's columns (with `priority?`, above 0: an elite or a boss) plus `mass?` and
`shove?(i, dx, dz)` (the table's owner spreads a shove over its steps). The defs are the content's with the boons and
upgrades held folded in (progression.md#the-effects).

- **`runSkills(world, frame, state, targets)`**, in the `wayfarer` system after steering and the weapon (`runWayfarer`:
  `world.skills` on the Hollow's table; tests may pass another state and targets): every slot's rest counts down;
  a press (`world.input.pressed`, so a held button presses once) waits `BUFFER_STEPS` (6) steps beyond its own; each
  waiting slot fires the first step it is ready (rest 0 and nothing of its own under way), dash, burst, mark in that
  order. Then the dash moves, the dashes' lines of light burn (`trail.ts`, the `dash_trail` effect:
  progression.md#the-effects) and the wind-up counts down. Down (health 0): nothing fires, presses, a dash and a
  wind-up are dropped. Rests are whole steps from the press: a 300-step dash is ready again 300 steps later.
- **Dash:** `distance` m along the stick (the facing without input) over `steps` steps: it sets the velocity after
  steering, so the movement system slides it along walls, and faces it; at the end its speed is brought back to its top
  speed. With `invulnerable` its mercy (`wayfarer.mercyUntil`) is held to the dash's last step, so the damage path
  refuses every hit, and a knockback under way is dropped on each dash step; the colossus's pushes skip it through the
  dash's last step (`dashLast`, `dashShields`). `skill_used` (`ref` the skill, `amount` its steps).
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
  colossus's: colossus.md#supports.
- **State:** `SkillsState` (the three defs; per slot `cooldown`, `full`, `buffer`, `uses`; the dash, the wind-up, the
  last mark); `hashSkills(h, state)`; `cooldownShare(state, slot)` for the HUD's rings. It is `world.skills`, in the
  hash and the step (M1.A5).

## Tests

`skills/*.test.ts`: the dash's distance over its steps along the stick and the facing, its speed after, its rest; a wide
blow striking mid-dash leaves the Wayfarer untouched through the dash's last step and hurts it the step after (and
always without `invulnerable`); the burst's wind-up, its edge, armour, the shove by mass, its rest; auto-aim on sets of
groups (the largest, out of range and fallen left out, an elite's tie, the nearest, ahead with none), the aimed mark's
snap and range, the response and rest in and out of the Wake, a press refused out of reach; the buffer's six steps, a
held button, nothing while down, the refund; equal hashes for a run of random presses against a circling ring.
