# M1 · The guardian and the giant (mvp)

**Goal:** prove one thing: fighting beside the giant is fun. On the Broken Causeway a small Wayfarer fights groups of
Hollow with an automatic blade, Dash, Arc Burst and the Guardian's Mark; behind them the colossus walks, its footfalls
and sweep fight, and the marked group is crushed by Groundbreaker. Hollowlings and Ravagers warn; a map ends in
success or failure.
**The gate decides the project.** If the director says it is not fun, its fixes become cards that come before the rest
of M2; a verdict still awaited holds nothing back (collaboration.md#gates).

## Lane A

### M1.A1 · Health, damage and the warning rule
- lane: A · size: M · needs: M0.A3
- touches: packages/game-core/src/damage.ts, packages/game-core/src/attack/**
- read: docs/game/07-fairness.md#the-floors · docs/game/07-fairness.md#how-danger-shows ·
  docs/game/08-enemies.md#attacks · docs/adr/0013-effects-behaviours-and-attacks-by-primitive.md
- do: One damage path for the Wayfarer, the colossus's zones and the Hollow: armour, `MAX_HIT_DAMAGE`, mercy steps,
  knockback, `hit` and `wayfarer_hurt` events. Attacks as a state machine (warn → strike → recover) with the shape
  (circle, line, cone, ring) fixed at the warning's start; `warned` with place and shape. Write
  `docs/systems/combat.md`.
- done when: A property test finds no hit without a warning of at least 30 steps (60 for big areas); no hit lands
  outside the shown shape; equal hashes.

### M1.A2 · The blade swings by itself
- lane: A · size: S · needs: M1.A1
- touches: packages/game-core/src/wayfarer/weapon.ts, packages/game-core/src/wayfarer/weapon.test.ts
- read: docs/game/03-wayfarer.md#the-weapon
- do: The weapon from data: every `every` steps the arc hits up to `max` Hollow within range in the facing or toward
  the nearest; critical chance from `rng.fork('crit')`; facing turns to the nearest target when the stick is idle.
- done when: Tests: arc and range edges, the max count, the crit rate over 10,000 swings within 1 %; equal hashes.

### M1.A3 · Dash, Arc Burst and the Guardian's Mark
- lane: A · size: M · needs: M1.A2
- touches: packages/game-core/src/wayfarer/skills/**
- read: docs/game/03-wayfarer.md#skills · docs/game/14-controls.md#rules
- do: Skills from data by slot: Dash (distance, invulnerable steps, cooldown), Arc Burst (wind-up, radius, damage,
  knockback), the Mark (auto-aim: the largest group in range, then the nearest; an aimed offset snaps within 1.5 m;
  `mark_placed`). Six-step buffering; cooldowns in steps.
- done when: Tests for each skill's numbers, dash through a hit untouched, auto-aim on a set of groups, a buffered press;
  equal hashes.

### M1.A4 · Hollowlings and the spawner
- lane: A · size: M · needs: M1.A1, M0.A4
- touches: packages/game-core/src/hollow/**, packages/game-core/src/encounter/**
- read: docs/game/08-enemies.md#roles · docs/game/08-enemies.md#behaviours · docs/game/10-journey.md#encounters ·
  docs/game/10-journey.md#the-director
- do: Enemies from data in typed arrays with a spatial hash; the `swarm` and `chase` behaviours with separation; the
  `bite` attack; targets (Wayfarer, nearest zone). The encounter runner: phases by the route's share walked, groups
  from edges at ≥ 14 m from the Wayfarer, the cap; `phase` events. Drift cells (`~`) slow the Wayfarer and the Hollow
  to 70 % (06-maps.md), the share in data, applied where `move/` moves bodies. Wire the blade (M1.A2,
  combat.md#the-weapon): `WeaponState` on the world and in the hash, `runWeapon` on the Hollow's table in the step
  (raise RULES_VERSION).
- done when: Tests: no spawn closer than 14 m or inside a wall, the cap holds, a swarm surrounds without overlapping;
  equal hashes.

### M1.A5 · The colossus fights
- lane: A · size: M · needs: M1.A3, M1.A4
- touches: packages/game-core/src/colossus/combat/**, packages/game-core/src/colossus/supports/**
- read: docs/game/04-colossus.md#statistics · docs/game/04-colossus.md#zones · docs/game/04-colossus.md#supports
- do: Footfall damage and knockback; vitality, armour, recovery, core energy; zones taking hits and breaking with their
  effect (broken legs scale the walk in `colossus/walk.ts`); stability and stagger (a stagger stops the walk). Supports as triggered state machines: Groundbreaker on the mark (energy, wind-up ≥ 45,
  response steps in or out of the Wake), Defensive Sweep when legs are attacked. Events `footfall`, `zone_hit`,
  `zone_broken`, `support_charged`, `support_fired`, `staggered`. Wire the skills (M1.A3, docs/systems/skills.md):
  `SkillsState` on the world and in the hash, `runSkills` after steering on the Hollow's table (raise RULES_VERSION);
  Groundbreaker answers the state's mark at `answerAt`, and without energy refunds half its rest (`refundCooldown`);
  `pushWayfarer` skips a Wayfarer whose invulnerable dash runs.
- done when: Tests per support (trigger, energy, wind-up, area); a broken arm forbids the slam; stagger at the
  threshold; equal hashes.

### M1.A6 · Ravagers, the causeway and the end of a map
- lane: A · size: M · needs: M1.A5
- touches: packages/game-core/src/hollow/ravager.test.ts, packages/game-core/src/objective/**,
  packages/game-data/data/encounters/causeway_crossing.json
- read: docs/game/08-enemies.md#the-mvps-hollow · docs/game/10-journey.md#a-maps-play ·
  docs/game/10-journey.md#ending-a-journey
- do: The `charge` attack and the legs-first target rule; the Wayfarer falling and being lifted by core energy; the map
  ends at the route's end (success: the walk already emits `map_ended` there, M0.A4; the objective takes it over) or
  when the colossus falls (failure): a map summary. Tune the causeway
  encounter's phases to the GDD's rhythm (quiet, waves, a final push).
- done when: A scripted run of the causeway ends in success with the Wayfarer staying in the Wake; a run that ignores
  the ravagers breaks the legs; equal hashes.

## Lane B

### M1.B1 · The Hollowling and the Ravager, simple
- lane: B · size: M · needs: M0.B2
- touches: assets/enemy/**
- read: docs/game/compendium/hollow.md#hollowling · docs/game/compendium/hollow.md#ravager ·
  docs/game/11-art-direction.md#silhouettes
- do: `hollowling` and `ravager` as the "Now" of their entries, with every clip; the warning poses read from the game's
  angle (the rear-up before a bite, the crouch before a charge).
- done when: The asset tests pass; a sheet shows both reading dark against `ash_ground` at 40 px with their glowing
  eyes; the wind-up pose differs clearly from the idle one.

### M1.B2 · The Broken Causeway's modules and dressing
- lane: B · size: M · needs: M0.B5, M0.A2
- touches: packages/game-data/data/modules/**, assets/prop/**
- read: docs/game/06-maps.md#modules · docs/game/06-maps.md#the-legend · docs/game/06-maps.md#making-a-module ·
  docs/game/compendium/ashen-marches.md#ruined-wall
- do: Review and finish the start, road, narrows and bend modules for the causeway: readable lanes, cover for the
  Wayfarer, space for groups; at least two of each road role. Dressing props placed by module data (ruin walls, dead
  trees, broken pillars) as the "Now" of their entries.
- done when: Every module passes `moduleProblems`; the sample map from them looks like a broken road across ash in a
  sheet from the game's angle; no prop blocks the route.

## Lane C

### M1.C1 · Combat on screen
- lane: C · size: M · needs: M1.A4, M1.B1, M0.C3
- touches: apps/client/src/game/hollow/**, apps/client/src/rendering/effects/**
- read: docs/game/compendium/effects.md · docs/game/07-fairness.md#how-danger-shows ·
  docs/game/11-art-direction.md#readability-on-a-phone
- do: Hollow by instances with their clips; telegraphs as ground decals filling toward the strike, in ember with a
  pattern; the blade's arc trail; hits (flash, knockback), deaths (ash, a wisp); the Wayfarer's hurt edge flash. Effects
  pooled; nothing allocated per frame.
- done when: A recorded fight on the phone project shows every warning clearly before its hit, frame time within budget
  with 60 Hollow; screenshots on phone and desktop.

### M1.C2 · Skills and the giant's answer on screen
- lane: C · size: M · needs: M1.A5, M0.C4, M1.C1
- touches: apps/client/src/game/skills/**, apps/client/src/ui/kit/SkillButton.tsx
- read: docs/game/14-controls.md · docs/game/13-ui-ux.md#the-hud · docs/game/compendium/effects.md
- do: The skill buttons with cooldown rings and the mark's energy cost; drag-to-aim for the mark with its preview;
  dash, burst and mark effects; Groundbreaker's wind-up ring, the fists rising, the impact flash, shock ring, crater
  and camera shake; the sweep and footfall dust; a mark that fails (`support_failed`) shows a sign. The colossus plays
  `slam`, `sweep`, `stagger` from events (docs/systems/colossus.md#supports).
- done when: Marking a group and seeing the colossus crush it reads clearly on a phone at 360×640; a short capture is in
  docs/project/playtest.md; the button works by tap, mouse and key.

### M1.C3 · The HUD
- lane: C · size: M · needs: M1.A5
- touches: apps/client/src/ui/hud/**, apps/client/src/game/projection.ts
- read: docs/game/13-ui-ux.md#the-hud · docs/game/13-ui-ux.md#rules
- do: The projection (written ten times a second and on events); health, vitality and energy meters, the three zone
  icons that redden and crack, the route's progress, the compass to the colossus when off screen, the encounter's line,
  pause. All four layouts.
- done when: e2e screenshots of the HUD on all five screens; nothing overlaps the stick or the buttons; `?lang=qps`
  fits.

### M1.C4 · From the title to the result
- lane: C · size: M · needs: M1.A6, M1.C3
- touches: apps/client/src/ui/screens/Result.tsx, apps/client/src/ui/screens/Pause.tsx, apps/client/src/app/flow.ts,
  e2e/specs/journey.spec.ts
- read: docs/game/13-ui-ux.md#screens · docs/game/10-journey.md#ending-a-journey
- do: Begin the journey starts the causeway; pause (resume, settings, leave); the result screen (completed or fallen,
  Hollow defeated, the colossus's state, again, title) with warm words, from `world.objective.summary`
  (systems/journey.md#the-end-of-a-map). The fall on screen: the Wayfarer down, the core's flare, the lift onto its back
  (`wayfarer_fell`, `wayfarer_lifted`). The flow round trip.
- done when: e2e plays title → journey → pause → result → title on every screen; no leak after ten round trips.

## Lane D

### M1.D1 · Golden runs, scripted players and balance
- lane: D · size: M · needs: M1.A6
- touches: packages/game-core/src/scripted/**, tools/scripts/balance.mjs, package.json
- read: docs/game/16-design-guidance.md#what-we-measure · docs/systems/testing.md
- do: Scripted players as pure functions of the projection: `guardian` (stays in the Wake, marks groups), `careless`
  (ignores the legs), `random`. `pnpm balance` runs each over 50 seeds: clear rate, time, damage taken, the colossus's
  lowest vitality, marks per minute. Golden runs of the causeway as files.
- done when: `pnpm balance` prints a table; the guardian clears ≥ 90 %, careless < 60 %; golden runs agree in Node.

### M1.D2 · Dev tools for fights
- lane: D · size: S · needs: M1.C1, M0.D3
- touches: apps/client/src/dev/**, e2e/fixtures/**, e2e/specs/fight.spec.ts
- read: docs/systems/testing.md#the-gamedriver · docs/systems/testing.md#the-dev-handle
- do: A dev panel (development builds only): god mode, spawn a group, skip to a phase, fill energy, show shapes. The
  driver gains `mark()`, `waitFor(event)`, `spawn(kind)`; a spec that marks a group and sees `support_fired`.
- done when: The fight spec passes on all six projects with the same hash as Node; the panel is absent from the build.

## Gate

### M1.G1 · Gate: is fighting beside the giant fun?
- lane: G · size: S · needs: M1.B2, M1.C2, M1.C4, M1.D1, M1.D2
- touches: docs/project/**, docs/milestones/**
- read: docs/game/16-design-guidance.md · docs/project/playtest.md
- do: The director and two other people play the causeway ten times each on phones and desktops; write what they felt
  in playtest.md; decide: go, change and retest, or stop. Correct M2's cards.
- done when: The director says "fun", or the cards that get there are written and the open cards of M2 need them.
