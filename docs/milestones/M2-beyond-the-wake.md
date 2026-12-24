# M2 · Beyond the Wake (mvp)

**Goal:** exploration is worth it. The Wake shelters, the best finds lie outside it, the Hollow Stalker hunts there,
and coming back is always possible. Shrines, workshops and the hidden settlement on maps assembled by seed; resources
and a relic carried home.
**The question of the gate:** do players want to leave the giant?

### M2.G0 · Re-read the plan after the first fight
- lane: G · size: S · needs: M1.B2, M1.C2, M1.C4, M1.D1, M1.D2
- touches: docs/milestones/**, docs/game/**
- read: docs/roadmap.md · docs/project/playtest.md
- do: Run the machine half of M1.G1 (`pnpm check`, `pnpm e2e --all`), then go through these cards with what it and any
  verdict of the director so far taught. Correct numbers and scope, split what grew, drop what is not needed, add read
  sets for the systems docs that now exist. A verdict still awaited holds nothing back (collaboration.md#gates).
- done when: The docs tests pass and every lane has a free card.

## Lane A

### M2.A1 · The Wake and the distance bands
- lane: A · size: S · needs: M2.G0
- touches: packages/game-core/src/colossus/wake.ts, packages/game-core/src/colossus/wake.test.ts
- read: docs/game/05-exploration.md#the-wake · docs/game/05-exploration.md#distance-bands
- do: The Wake from data: damage taken and regeneration inside it, the Mark's response steps in or out; the bands
  (wake, exploring, far, lost) from the distance to the colossus; the colossus waits beyond `far`; `wake_left` and
  `wake_entered` events. Write `docs/systems/exploration.md`. From M1.D1 (`pnpm balance`): the random player, 85 % of
  its time beyond the Wake, never meets the Hollow while the colossus, waiting for it, falls to them in every run;
  decide what the Hollow do to a waiting colossus (systems/scripted.md#pnpm-balance).
- done when: Tests at each band's edge; the colossus never waits while the Wayfarer is inside; equal hashes.

### M2.A2 · Sites and interaction
- lane: A · size: M · needs: M2.G0
- touches: packages/game-core/src/sites/**
- read: docs/game/05-exploration.md#sites · docs/game/05-exploration.md#rewards-that-only-exploration-gives
- do: Discoveries from data at the map's site spots: an interaction radius, a hold to interact (`interact` button),
  the reward (materials, a boon offer later, a memory, a relic), once per map or once per profile; guards spawned on
  approach when the data says so; `site_found` events.
- done when: Tests: interaction only within the radius, a once-per-profile site gives nothing the second time, guards
  warn before they strike; equal hashes.

### M2.A3 · Resources, pickups and a relic carried home
- lane: A · size: M · needs: M2.A2
- touches: packages/game-core/src/pickups/**
- read: docs/game/09-progression.md#resources · docs/game/05-exploration.md#relics-carried-home
- do: Drops from Hollow and sites by data; pickups drift to the Wayfarer inside the pickup radius; materials counted in
  the map summary. A relic is carried: the Wayfarer's speed falls, Dash is locked, a hit drops it where it can be
  picked up again; delivered when the Wayfarer reaches the colossus's hand; `relic_delivered`.
- done when: Tests for drift, the carried state, a drop on hit and delivery; nothing is lost when the map fails.

### M2.A4 · The way back: recall
- lane: A · size: S · needs: M2.A1
- touches: packages/game-core/src/wayfarer/recall.ts, packages/game-core/src/wayfarer/recall.test.ts
- read: docs/game/05-exploration.md#the-way-back
- do: Recall held for 60 steps outside the Wake (interrupted by a hit), then the Wayfarer is placed safely beside the
  colossus; a cooldown; beyond the lost band it is offered at once. A carried relic comes too.
- done when: Tests: an interrupted recall restarts, the landing spot is never blocked or occupied; equal hashes.

### M2.A5 · The Hollow Stalker
- lane: A · size: M · needs: M2.A1
- touches: packages/game-core/src/hollow/stalker.test.ts, packages/game-data/data/enemies/hollow_stalker.json
- read: docs/game/08-enemies.md#roles · docs/game/08-enemies.md#attacks
- do: The `flank` behaviour and the `leap` attack (a landing ring warned ≥ 60 steps); elites that hunt only outside
  the Wake (they give up and withdraw when the Wayfarer returns), a cue when they appear; the elite's reward.
- done when: Tests: it never enters the Wake, every leap is warned, it withdraws within 3 s of the Wayfarer's return;
  equal hashes.

### M2.A6 · Maps by seed
- lane: A · size: M · needs: M2.G0
- touches: packages/worldgen/src/**
- read: docs/game/06-maps.md#assembly · docs/game/06-maps.md#edges-and-spawns · docs/systems/worldgen.md
- do: `assembleMap` picks a module per slot by `rng.fork('module:<slot>')` among the region's modules of the role; side
  modules east or west with sites placed by role; mirroring where the module allows; the checks (reachability, the
  route clear, sites reachable, the start safe) on every map; a failed seed is retried with the next fork, reported.
  `seeds.test.ts` (M2.B3) emulates the seeded choice: switch it to `assembleMap` with a seed and expect no retry.
- done when: 1,000 seeds of each map pass the checks in a slow test; the same seed gives the same map; a printed map
  of three seeds is in a snapshot.

## Lane B

### M2.B1 · The sites, simple
- lane: B · size: M · needs: M2.G0
- touches: assets/structure/**
- read: docs/game/compendium/ashen-marches.md#forgotten-shrine · docs/game/compendium/ashen-marches.md#ancient-workshop ·
  docs/game/compendium/ashen-marches.md#hidden-settlement
- do: `forgotten_shrine`, `ancient_workshop`, `hidden_settlement` as the "Now" of their entries, with their clips and a
  `glow_discovery` that can be seen from far (a tall light the client draws on top).
- done when: The asset tests pass; each reads as "something to find" in a sheet at the game's angle beside the
  colossus for scale.

### M2.B2 · Pickups and the Hollow Stalker, simple
- lane: B · size: M · needs: M2.G0
- touches: assets/pickup/**, assets/enemy/hollow_stalker/**
- read: docs/game/compendium/ashen-marches.md#resonance-fragment · docs/game/compendium/ashen-marches.md#ashstone ·
  docs/game/compendium/ashen-marches.md#relic-parts · docs/game/compendium/ashen-marches.md#crystal-lens ·
  docs/game/compendium/hollow.md#hollow-stalker
- do: The four pickups and `hollow_stalker` as the "Now" of their entries.
- done when: The asset tests pass; each pickup is told apart from the others at 24 px; the stalker's crouch reads.

### M2.B3 · The Hollow Ravine's modules and the side modules
- lane: B · size: M · needs: M1.B2
- touches: packages/game-data/data/modules/**, assets/prop/**
- read: docs/game/06-maps.md#modules · docs/game/06-maps.md#making-a-module · docs/game/06-maps.md#maps
- do: Ravine modules (canyon road, the obstacle slot, a bend) and side modules (two pockets, two clearings, a canyon)
  so every map has at least two choices per role; cover and hiding places outside the route; ravine dressing.
- done when: Every module passes `moduleProblems`; the ravine's sample reads as a narrow canyon in a sheet; 100 seeds
  of each map assemble without a retry.

## Lane C

### M2.C1 · The Wake and the compass on screen
- lane: C · size: M · needs: M2.A1, M2.A4
- touches: apps/client/src/game/wake/**, apps/client/src/ui/hud/Compass.tsx, apps/client/src/ui/hud/Recall.tsx
- read: docs/game/05-exploration.md#distance-bands · docs/game/13-ui-ux.md#the-hud ·
  docs/game/compendium/effects.md
- do: The Wake's faint ring brightening at the crossing; the compass at the screen's edge in the band's colour and
  shape; the recall button outside the Wake with its hold ring; the music thinning hook (an event for audio later).
- done when: Screenshots on every screen at each band; recall works by hold, mouse and key.

### M2.C2 · Camera frames and the colossus out of the way
- lane: C · size: S · needs: M2.A1
- touches: apps/client/src/rendering/camera/**
- read: docs/adr/0024-an-isometric-follow-camera.md · docs/game/11-art-direction.md#camera-and-light
- do: Frames that blend: wider in the Wake, closer outside, wider for a boss (a test hook); the camera leans toward
  the colossus; the colossus's parts between camera and Wayfarer fade; the Wayfarer and Hollow behind it outlined.
- done when: A recorded walk from the Wake to 40 m and back never loses the Wayfarer behind the giant on any layout.

### M2.C3 · The interaction prompt and the discovery moment
- lane: C · size: M · needs: M2.A2, M2.A3, M2.B1
- touches: apps/client/src/game/sites/**, apps/client/src/ui/hud/Interact.tsx
- read: docs/game/05-exploration.md#sites · docs/game/compendium/effects.md · docs/game/13-ui-ux.md#rules
- do: Sites drawn with their models and the gold column of light; the Interact button that appears in range; the
  discovery moment (a gold burst, the site's name and reward, a short line); pickups drifting; the relic in hand.
- done when: e2e finds the shrine on a fixed seed, interacts, and sees the reward; screenshots on every screen.

## Lane D

### M2.D1 · Record and replay a journey
- lane: D · size: S · needs: M2.G0
- touches: apps/client/src/dev/replay/**, packages/game-core/src/log.ts
- read: docs/systems/testing.md#the-dev-handle · docs/systems/simulation.md
- do: Every map keeps its log; the pause menu (dev) or the result's "save a replay" writes a file with the rules
  version, map, seed and log; `?replay=<file>` plays it back at speed; a bug report includes it.
- done when: A saved replay of an e2e run plays back to the same hash in the browser and in Node.

### M2.D2 · Exploration end to end
- lane: D · size: S · needs: M2.C1, M2.C3
- touches: e2e/specs/explore.spec.ts, e2e/fixtures/**
- read: docs/systems/testing.md#the-gamedriver
- do: The driver gains `moveTo(site)`, `interact()`, `recall()`; a spec that leaves the Wake, finds a site, carries a
  relic back and recalls once; one where the stalker appears outside and withdraws.
- done when: Both pass on all six projects with Node's hash.

## Gate

### M2.G1 · Gate: do players want to leave it?
- lane: G · size: S · needs: M2.A5, M2.A6, M2.B2, M2.B3, M2.C2, M2.D1, M2.D2
- touches: docs/project/**, docs/milestones/**
- read: docs/game/16-design-guidance.md#what-we-measure · docs/project/playtest.md
- do: Playtests on phones and desktops; the share of time outside the Wake and the sites found per map against their
  aims; whether anyone got lost. Correct M3's cards.
- done when: The aims are met, or the cards that get there are written.
