# The boss on screen

The client's side of the boss and the Black Gate (card M3.C2; the rules: boss.md, journey.md#the-boss, the design:
docs/game/08-enemies.md#the-ashen-maw), reading the world and never writing it: `apps/client/src/game/boss/`
(`look.ts`, pure and tested: what the bar shows, the clips, the weak points' light, the camera's points, the gate's
place; `BossActor.tsx`: the boss; `BossGate.tsx`: the gate; `roar.ts`: the roar's cue and what was drawn), and the
HUD's `ui/hud/BossBar.tsx`. Nothing names a content id: a boss is a rank (ADR 0013), the gate the map's data.

## The boss

- **Its own actor**: the crowd (`HollowCrowd.tsx`) leaves every `boss` kind to `BossActor`, one body a kind, drawn one
  mesh a material slot (merge.ts) but for the weak points, so each blister lights alone. Loaded with the map and drawn
  `WARM_FRAMES` (30) far under the ground first, so its pipelines are built as the map opens, not as it surfaces
  (the first-draw stall, M3.C6).
- **Its pose** (`bossPose`): the maul's and the ring's `…_wind` stretched over their warnings and their strikes (the
  Hollow's `hollowPose`), a flinch at most every `FLINCH_GAP` (90) steps; between phases the `roar` over the phase's
  roar (`boss_roared`, `subject` its slot, `amount` the phase); while stunned (a weak point broken, Groundbreaker)
  `stagger`. The roar holds it on the stun clock (`stunUntil` = the roar's end − 1): the client tells a stun from a
  roar by that. **The burrow**: an attack kind that carries it over the ground (`FLIGHT_STEPS`, the leap) with no
  wind clip of its own sinks it into the ash over the first `SINK_STEPS` (40) of its warning (under before it moves:
  the flight is the simulation's), and it erupts where it strikes, rising over `RISE_STEPS` (24) with the roar's
  start.
- **Its weak points** (`weakGlow`, the model's `weak…` nodes in their names' order, the simulation's order): dull
  (`WEAK_SHUT`) while shut, pulsing bright (`WEAK_OPEN` ± `WEAK_PULSE`) while open, a flash (`WEAK_FLASH`) fading over
  12 steps when one breaks, then dark through the stun.
- **Its fall**: `die` where it fell over `FALL_STEPS` (90), then it sinks over 90 more.
- **The roar's cue** (`cueRoars`): who roars, into which phase, where; nothing plays yet: the audio (M5.C1) listens
  (`listenRoars`). The dev handle's `__game.boss()` gives the last cue and what the actor and the gate drew.

## The bar

`project` carries `boss` (`bossLook`): the body `shownBoss` names, the encounter's `marked` (an elite or a boss, from
`elite_entered`) else the first boss on the field. `BossBar` under the HUD's top (where the siege's bar stands: the
two never meet) shows its name and health, a boss's phases as notches at their thresholds (dimmed once passed), beats
while it roars, and while its weak points are open a pip each (filled by what is left, hollow once broken) with the
line to strike them (`ui.hud.boss_weak`). An elite's bar is red and has no notches. It is in the HUD's `Warm`.

## The camera

While a boss is on the field (`bossFocus`) the frame is `boss` and the boss and the colossus, those within
`SHOW_REACH` (14 m) of the Wayfarer, are shown beside it (camera.md), the Wayfarer kept clear of the stick at the window's bottom (`keepInView`, M5.C4); a
slam's points take their place while it lands. The colossus fades its parts on the line to the boss too (it goes for the
legs and stands half behind them; `game/colossus/sight.ts`).

## The gate

`MapDef.gate` names a model of `assets/structure` (the Black Gate's map: `black_gate`). `BossGate` stands it across
the route at the map's `X` (`gatePlace`: x on the route at that row, z the mark's), turned half round to face the
colossus coming up from the south; drawn one mesh a slot, each slab apart, culled by the view once warmed. Its doorway
is open ground (the colossus walks it, the reach check covers it): the shut slabs fade (a hashed fade) from 10 m to
`SLAB_NEAR` (0.35) at 4 m as the Wayfarer comes near. Once the script's boss has fallen (`bossBeaten`) the slabs swing
open (`open`) over 3.5 s.

## Tests

`look.test.ts` (the bar on a world with the Maw sent in, its roar into the next phase, the clips, the burrow, the
roar, the stagger, the fall, the weak points' light, the camera's points, the gate's place and the slabs' fade);
e2e `boss` (`pnpm e2e boss --all`): the Maw sent onto the Black Gate's map, its bar with two notches, its model shown,
the `boss` frame, a warning's wind on its body with both weak points lit, the Wayfarer clear of the window's bottom, the gate placed and shut, within the frame
budget; screenshots `boss-bar`, `boss-warning`.
