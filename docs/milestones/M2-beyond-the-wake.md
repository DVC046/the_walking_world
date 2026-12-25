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

What M1 left in place (M2.G0): the colossus's `wake` data (radius 14, damage ×0.8, regen 1, far 45, wait speed ×0.5)
and its slowing beyond `far` (`colossus/walk.ts`, its own distance check); the Mark's `inWake` (`wayfarer/skills/mark.ts`);
the `wake_left` and `wake_entered` event types, never emitted; `outsideWakeOnly` read in `hollow/behave.ts`; the
`leap` attack (`attack/plan.ts`); discoveries (`discoveries/*.json`: channel, interruptible, rewards, once) and the
map's sites with their guards on the `WalkMap`; the `interact` (F) and `recall` (R) buttons in the InputFrame.

### M2.A1 · The Wake and the distance bands
- lane: A · size: M · needs: M2.G0
- touches: packages/game-core/src/colossus/wake.ts, packages/game-core/src/colossus/wake.test.ts,
  packages/game-core/src/colossus/walk.ts, packages/game-core/src/wayfarer/skills/mark.ts,
  packages/shared/src/schemas/content.ts, packages/game-data/data/colossi/**, docs/systems/exploration.md
- read: docs/game/05-exploration.md#the-wake · docs/game/05-exploration.md#distance-bands ·
  docs/systems/colossus.md#walking · docs/systems/scripted.md#pnpm-balance
- do: The band (wake, exploring, far, lost) from the distance to the colossus, in one place: the schema gains
  `wake.lost` (70 m), `walk.ts` and the Mark's `inWake` read the band instead of their own checks. Inside the Wake:
  damage taken ×`damageTaken`, health back `regen` a second after 3 s unhit; `wake_left` and `wake_entered` emitted.
  Replace the stub `docs/systems/exploration.md`. From M1.D1 (`pnpm balance`): the random player, 85 % of its time
  beyond the Wake, never meets the Hollow while the colossus, slowed for it, falls to them in every run; decide what
  the Hollow do to a waiting colossus (systems/scripted.md#pnpm-balance), and say it in 05-exploration.md.
- done when: Tests at each band's edge; the colossus never slows while the Wayfarer is inside; the balance's random
  player no longer loses the colossus in every run, or the card that answers it is written; equal hashes.

### M2.A2 · Sites and interaction
- lane: A · size: M · needs: M2.G0
- touches: packages/game-core/src/sites/**
- read: docs/game/05-exploration.md#sites · docs/game/05-exploration.md#rewards-that-only-exploration-gives ·
  docs/systems/worldgen.md#the-walkmap · docs/systems/combat.md#the-damage-path
- do: The map's sites (`WalkMap.sites`, their `discoveries/*.json`) in the world: an interaction radius, the `interact`
  button held for the discovery's `channel` steps (a hit interrupts it when `interruptible`), its rewards (resources,
  a heal, a memory, a boon offer recorded for M4), once per journey or once per profile: game-core cannot see the
  profile, so the run takes the ids already found as an option of `createWorld`; guards (the site's `guard`) spawned on
  approach; `site_found` events.
- done when: Tests: interaction only within the radius, a once-per-profile site gives its rare rewards only the first
  time, an interrupted channel restarts, guards warn before they strike; equal hashes.

### M2.A3 · Resources, pickups and a relic carried home
- lane: A · size: M · needs: M2.A2
- touches: packages/game-core/src/pickups/**
- read: docs/game/09-progression.md#resources · docs/game/05-exploration.md#relics-carried-home ·
  docs/systems/hollow.md#the-table · docs/systems/journey.md#the-end-of-a-map
- do: Drops from Hollow (`drops` in `enemies/*.json`) and sites by data; pickups drift to the Wayfarer inside the
  pickup radius (×1.5 in the Wake); materials and fragments counted in the map's summary (`objective/state.ts`). A
  relic is carried: the Wayfarer's speed falls, Dash is locked, it drops where the Wayfarer falls and can be picked up
  again; it counts once inside the Wake (05-exploration.md#relics-carried-home); `relic_delivered`.
- done when: Tests for drift, the carried state, a drop on a fall and delivery in the Wake; nothing is lost when the
  map fails.

### M2.A4 · The way back: recall
- lane: A · size: S · needs: M2.A1
- touches: packages/game-core/src/wayfarer/recall.ts, packages/game-core/src/wayfarer/recall.test.ts
- read: docs/game/05-exploration.md#the-way-back · docs/systems/exploration.md
- do: The `recall` button held for 60 steps outside the Wake (interrupted by a hit), then the Wayfarer is placed safely
  beside the colossus; a 60 s cooldown; beyond the lost band no wait. A carried relic comes too.
- done when: Tests: an interrupted recall restarts, the landing spot is never blocked or occupied; equal hashes.

### M2.A5 · The Hollow Stalker
- lane: A · size: M · needs: M2.A1
- touches: packages/game-core/src/hollow/**, packages/game-data/data/enemies/hollow_stalker.json
- read: docs/game/08-enemies.md#roles · docs/game/08-enemies.md#attacks · docs/systems/hollow.md#the-step ·
  docs/systems/exploration.md
- do: The stalker as its data has it (`guard` its site, `chase`, bite and leap, `outsideWakeOnly`): the `guard`
  behaviour, which nothing reads yet; it gives up and withdraws to its post when the Wayfarer returns to the Wake; a
  cue (an event) when it appears; its reward. `flank`, which the Ravager's data names and `behave.ts` ignores: build it
  or drop it from the data and 08-enemies.md.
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
  docs/game/compendium/ashen-marches.md#hidden-settlement · docs/systems/assets.md#the-spec
- do: `forgotten_shrine`, `ancient_workshop`, `hidden_settlement` as the "Now" of their entries, with their clips and a
  `glow_discovery` that can be seen from far (a tall light the client draws on top). The hidden workshop
  (`hidden_workshop`) uses the ancient workshop's model.
- done when: The asset tests pass; each reads as "something to find" in a sheet at the game's angle beside the
  colossus for scale.

### M2.B2 · Pickups and the Hollow Stalker, simple
- lane: B · size: M · needs: M2.G0
- touches: assets/pickup/**, assets/enemy/hollow_stalker/**
- read: docs/game/compendium/ashen-marches.md#resonance-fragment · docs/game/compendium/ashen-marches.md#ashstone ·
  docs/game/compendium/ashen-marches.md#relic-parts · docs/game/compendium/ashen-marches.md#crystal-lens ·
  docs/game/compendium/hollow.md#hollow-stalker · docs/systems/assets.md#clips-and-motion
- do: The four pickups and `hollow_stalker` as the "Now" of their entries (the stalker's clips beside the Ravager's in
  `assets/enemy/ravager`).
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

### M2.C1 · The Wake and the way back on screen
- lane: C · size: M · needs: M2.A1, M2.A4
- touches: apps/client/src/game/wake/**, apps/client/src/ui/hud/**
- read: docs/game/05-exploration.md#distance-bands · docs/game/05-exploration.md#the-way-back · docs/systems/hud.md ·
  docs/systems/exploration.md · docs/game/compendium/effects.md
- do: The compass and its bands already stand (M1.C3: `ui/hud/Hud.tsx`, `look.ts`'s `bandOf` from the colossus data):
  read the simulation's band instead and add the lost band. The Wake's faint ring brightening at the crossing; the
  route ahead drawn faintly for a few seconds after leaving the Wake; the recall button outside the Wake with its hold
  ring; the music thinning hook (an event for audio later).
- done when: Screenshots on every screen at each band; recall works by hold, mouse and key.

### M2.C2 · Camera frames and the colossus out of the way
- lane: C · size: M · needs: M2.G0
- touches: apps/client/src/rendering/camera/**, apps/client/src/game/Play.tsx
- read: docs/adr/0024-an-isometric-follow-camera.md · docs/game/11-art-direction.md#camera-and-light ·
  docs/systems/client.md#the-camera
- do: The play screen holds the `wake` frame only (`Play.tsx`): blend to `explore` and `boss` (a test hook) by the band
  (the simulation's `world.wake.band`, as the HUD reads it since M2.C1); the camera leans toward the colossus; the colossus's
  parts between camera and Wayfarer fade; the Wayfarer and Hollow behind it outlined. From M1 (debt.md): the Mark's
  slam at the giant's front is off the phone's screen (a colossus moment, `CameraRig.startMoment`, or the framing),
  and the sideways phone needs a `hold` below 1.
- done when: A recorded walk from the Wake to 40 m and back never loses the Wayfarer behind the giant on any layout;
  the slam is in frame on the upright phone.

### M2.C3 · The interaction prompt and the discovery moment
- lane: C · size: M · needs: M2.A2, M2.A3, M2.B1
- touches: apps/client/src/game/sites/**, apps/client/src/ui/hud/Interact.tsx, apps/client/src/game/hollow/**
- read: docs/game/05-exploration.md#sites · docs/game/compendium/effects.md · docs/game/13-ui-ux.md#rules ·
  docs/systems/effects.md · docs/systems/input.md#devices
- do: Sites drawn with their models and the gold column of light; the Interact button (the `interact` control the
  input already has, F on keys) that appears in range, with the channel's ring; the discovery moment (a gold burst,
  the site's name and reward, a short line); pickups drifting (their `spin` looped); the relic in hand. The guard
  (M2.A5, hollow.md#guards): on `hollow_roused` its eyes glow and it growls (an audio hook), its leap's crouch and
  flight (`motion`; the `leap` clip carries the arc's height, the client moves it over the ground only).
- done when: e2e finds the shrine on a fixed seed, interacts, and sees the reward; screenshots on every screen.

## Lane D

### M2.D1 · Record and replay a journey
- lane: D · size: S · needs: M2.G0
- touches: apps/client/src/dev/replay/**, packages/game-core/src/log.ts, apps/client/src/game/sample.ts
- read: docs/systems/testing.md#the-dev-panel · docs/systems/testing.md#the-gamedriver · docs/systems/simulation.md
- do: The session keeps its log and the dev panel's cheats already, and the e2e replays them in Node
  (`e2e/fixtures/replay.ts`, `playWithCheats`): the pause menu (dev) or the result's "save a replay" writes a file with
  the rules version, map, seed, log and cheats; `?replay=<file>` plays it back at speed; a bug report includes it.
  `playSample` builds a data map without a seed (the fixed layout): pass the session's seed to `assembleMap` (M2.A6)
  so `?play=<map>&seed=` and a replay give that seed's map (the e2e that rely on the fixed layout keep `?play`).
- done when: A saved replay of an e2e run plays back to the same hash in the browser and in Node.

### M2.D2 · Exploration end to end
- lane: D · size: S · needs: M2.C1, M2.C3
- touches: e2e/specs/explore.spec.ts, e2e/fixtures/**
- read: docs/systems/testing.md#the-gamedriver · docs/systems/exploration.md
- do: The driver has `moveTo(x, z)`; it gains `moveTo(site)`, `interact()`, `recall()`; a spec that leaves the Wake,
  finds a site, carries a relic back and recalls once; one where the stalker appears outside and withdraws.
- done when: Both pass on all six projects with Node's hash.

## Gate

### M2.G1 · Gate: do players want to leave it?
- lane: G · size: S · needs: M2.A5, M2.A6, M2.B2, M2.B3, M2.C2, M2.D1, M2.D2
- touches: docs/project/**, docs/milestones/**
- read: docs/game/16-design-guidance.md#what-we-measure · docs/project/playtest.md
- do: Playtests on phones and desktops; the share of time outside the Wake and the sites found per map against their
  aims; whether anyone got lost. Correct M3's cards.
- done when: The aims are met, or the cards that get there are written.
