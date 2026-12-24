# M3 · The journey (mvp)

**Goal:** a whole expedition across the Ashen Marches: three maps with their own encounters (pursuit, siege, boss),
Screamers and projectiles, the Ashen Maw at the Black Gate, saves between maps, and fairness proven over thousands of
seeds. Pressure, then recovery, from start to end.

### M3.G0 · Re-read the plan after leaving the giant
- lane: G · size: S · needs: M2.A5, M2.A6, M2.B2, M2.B3, M2.C2, M2.D1, M2.D2
- touches: docs/milestones/**, docs/game/**
- read: docs/roadmap.md · docs/project/playtest.md
- do: Run the machine half of M2.G1 (`pnpm check`, `pnpm e2e --all`), then go through these cards with what it and any
  verdict of the director so far taught. Correct numbers and scope, split what grew, add read sets for the systems
  docs that now exist. A verdict still awaited holds nothing back (collaboration.md#gates).
- done when: The docs tests pass and every lane has a free card.

## Lane A

### M3.A1 · The encounter director
- lane: A · size: M · needs: M3.G0
- touches: packages/game-core/src/encounter/**
- read: docs/game/10-journey.md#encounters · docs/game/10-journey.md#the-director · docs/systems/combat.md
- do: All phase kinds (`quiet`, `wave`, `elite`, `boss`, `objective`); groups from several edges at once (ambush);
  `every` repeats until the next phase; the cap; a quiet phase after each wave as the data says; a line of text per
  phase. Write `docs/systems/journey.md`.
- done when: Tests: phases start at their share of the route, the quiet share of the causeway ≥ 25 %, the cap is never
  exceeded; equal hashes.

### M3.A2 · Screamers and projectiles
- lane: A · size: M · needs: M3.G0
- touches: packages/game-core/src/projectiles/**, packages/game-core/src/hollow/screamer.test.ts
- read: docs/game/08-enemies.md#behaviours · docs/game/08-enemies.md#attacks · docs/game/07-fairness.md#the-floors
- do: The `keep_distance` behaviour; the `spit` attack as a projectile with a landing ring warned from the throw; the
  `scream` (a ring that slows, warned); projectiles in typed arrays, blocked by walls and the colossus's body; the blade
  and Arc Burst destroy them.
- done when: Tests: every projectile's landing shown ≥ 30 steps before; none passes a wall; equal hashes.

### M3.A3 · The siege: an obstacle on the route
- lane: A · size: M · needs: M3.A1
- touches: packages/game-core/src/colossus/obstacle.ts, packages/game-core/src/colossus/obstacle.test.ts,
  packages/game-data/data/encounters/ravine_siege.json
- read: docs/game/10-journey.md#the-siege · docs/game/04-colossus.md#walking
- do: At the obstacle slot the colossus stops and strikes it every 180 steps for its progress (40 s in all); the
  siege phase's waves go for its legs and back; then it walks on. Progress in the projection.
- done when: A scripted siege ends with the colossus walking on; a careless Wayfarer loses a zone; equal hashes.

### M3.A4a · The Ashen Maw: its body and attacks
- lane: A · size: M · needs: M3.A2
- touches: packages/game-core/src/hollow/boss/**
- read: docs/game/08-enemies.md#the-ashen-maw · docs/game/08-enemies.md#attacks
- do: A boss from data: its large circle, the `maul` (a cone, warned ≥ 60) and `ring` attacks, its target rule (the
  colossus's arms, then the Wayfarer), weak points that take more damage while open, Groundbreaker's stun.
- done when: Tests for each attack's warning and shape, weak points, the stun; equal hashes.

### M3.A4b · The Ashen Maw: phases and the Black Gate
- lane: A · size: M · needs: M3.A4a, M3.A1
- touches: packages/game-core/src/hollow/boss/phases.ts, packages/game-data/data/encounters/the_black_gate.json
- read: docs/game/08-enemies.md#the-ashen-maw · docs/game/10-journey.md#a-maps-play
- do: Three phases by health (a roar between them, adds per phase); the boss encounter at the arena; the map's
  objective is the Maw's defeat; the colossus walks to the gate at the end.
- done when: The guardian scripted player beats it in 3–5 minutes over 20 seeds; a phase never starts mid-attack;
  equal hashes.

### M3.A5 · Expeditions: three maps in a row
- lane: A · size: M · needs: M3.A1
- touches: packages/game-core/src/journey/**
- read: docs/game/10-journey.md#sessions · docs/game/10-journey.md#between-maps
- do: A journey from data: maps in order, seeds forked per map, what carries over (vitality with 30 % recovery, zones
  mended, boons, materials gathered), the journey summary and its end (completed, fallen, left).
- done when: Tests: a three-map journey from one seed gives the same maps every time; carry-over rules hold; equal
  hashes.

### M3.A6 · Fairness over thousands of seeds
- lane: A · size: M · needs: M3.A4b, M3.A3
- touches: packages/worldgen/src/fairness.slow.test.ts, packages/game-core/src/fairness.slow.test.ts
- read: docs/game/07-fairness.md · docs/systems/worldgen.md
- do: Slow tests: 5,000 seeds of each map pass every map check, and the feet on the walked path (`buildPath`, bends
  rounded: worldgen checks the segments' poses only, docs/systems/colossus.md#the-path) never stand on a blocked cell; scripted runs over 500 seeds record no hit without a
  seen warning, no spawn within 14 m, no Wayfarer stuck, no colossus blocked.
- done when: Both pass; the time they take is in docs/systems/testing.md.

## Lane B

### M3.B1 · The Screamer and the Ashen Maw, simple
- lane: B · size: M · needs: M3.G0
- touches: assets/enemy/screamer/**, assets/boss/**
- read: docs/game/compendium/hollow.md#screamer · docs/game/compendium/hollow.md#ashen-maw
- do: `screamer` and `ashen_maw` as the "Now" of their entries, every clip, the Maw's weak points as separate nodes
  that can glow.
- done when: The asset tests pass; the Maw stands as wide as the colossus's shoulders in a sheet beside it; the wind-up
  poses read at the game's angle.

### M3.B2 · The Black Gate's map
- lane: B · size: M · needs: M3.G0
- touches: packages/game-data/data/modules/**, assets/structure/black_gate/**, assets/prop/fallen_rocks/**
- read: docs/game/compendium/ashen-marches.md#the-black-gate · docs/game/compendium/ashen-marches.md#fallen-rocks ·
  docs/game/06-maps.md#maps
- do: The arena module and a second road for the gate's approach; `black_gate` and `fallen_rocks` as the "Now" of their
  entries (the rocks' three break stages).
- done when: Modules pass their checks; the gate reads as the region's end from the arena in a sheet.

### M3.B3 · Landmarks and a sky per map
- lane: B · size: S · needs: M2.B3
- touches: assets/prop/**, packages/game-data/data/maps/**
- read: docs/game/01-world.md#landmarks · docs/game/11-art-direction.md#camera-and-light
- do: Two landmark props seen from far (a fallen statue, a broken aqueduct) placed by module data; each map's sky and
  fog tint in its data (amber, dusk, red at the gate).
- done when: Sheets of the three maps from the game's angle each read different at a glance.

## Lane C

### M3.C1 · Between maps
- lane: C · size: M · needs: M3.A5
- touches: apps/client/src/ui/screens/Rest.tsx, apps/client/src/app/flow.ts
- read: docs/game/10-journey.md#between-maps · docs/game/13-ui-ux.md#the-sanctuary
- do: The safe transition: a fade, the colossus resting, the map's summary, the next map's name and Continue (the
  upgrades come in M4.C2); the expedition's progress as three stones.
- done when: e2e crosses from one map to the next on every screen; screenshots.

### M3.C2 · The boss on screen
- lane: C · size: M · needs: M3.A4b, M3.B1
- touches: apps/client/src/game/boss/**, apps/client/src/ui/hud/BossBar.tsx
- read: docs/game/08-enemies.md#the-ashen-maw · docs/game/13-ui-ux.md#the-hud
- do: The Maw's model with its clips; the boss bar with phase marks; weak points glowing when open; the roar between
  phases; the boss frame of the camera.
- done when: A recorded boss fight on the phone project reads clearly; frame time within budget.

### M3.C3 · Projectiles and areas on screen
- lane: C · size: S · needs: M3.A2
- touches: apps/client/src/rendering/effects/projectiles.ts, apps/client/src/game/hollow/screamer.ts
- read: docs/game/compendium/effects.md · docs/game/07-fairness.md#how-danger-shows
- do: Projectiles by instances with their trail and landing ring; the scream's slowing ring; the siege's progress bar.
- done when: Screenshots show each landing ring before its projectile lands; frame time within budget with 30 in flight.

### M3.C4 · The map's sky and landmark on screen
- lane: C · size: S · needs: M3.B3
- touches: apps/client/src/rendering/map/**, apps/client/src/game/Play.tsx, apps/client/src/rendering/materials/sky.ts
- read: docs/game/11-art-direction.md#camera-and-light · docs/game/01-world.md#landmarks ·
  docs/game/compendium/ashen-marches.md#fallen-statue
- do: The play screen takes its sky from the map's data (`MapDef.sky`: `amber`, `dusk`, `gate`; their looks are in
  `SKIES`) and draws the map's `landmark` model on every landmark anchor (`WalkMap.landmarks`), its length along the
  route (turned a quarter, as `assets/module.test.ts` lays it in `maps.png`), never culled before the fog takes it.
- done when: e2e screenshots of the three maps' starts show their three skies and the landmark; frame time within budget.

## Lane D

### M3.D1 · Save and resume at safe transitions
- lane: D · size: M · needs: M3.A5
- touches: packages/host/src/journey.ts, packages/shared/src/schemas/profile.ts, apps/client/src/app/resume.ts
- read: docs/adr/0025-saves-at-safe-transitions.md · docs/systems/host.md
- do: `finishMap` writes the saved journey (journey, next map, seed, boons, vitality, materials); Continue on the
  title resumes at the next map's start; `finishJourney` clears it; a profile migration.
- done when: e2e closes the page between maps and resumes; a corrupt save is reported and set aside.

### M3.D2 · The cost of a full fight
- lane: D · size: S · needs: M3.A4b
- touches: packages/game-core/src/cost.slow.test.ts, e2e/specs/perf.spec.ts
- read: docs/systems/simulation.md · docs/systems/client.md
- do: The cost of a step at the boss with its adds measured in Node and in the browser; a perf spec that records frame
  times through the boss on the phone project.
- done when: The numbers are in docs/systems/simulation.md and client.md against their aims, or a card fixes them.

## Gate

### M3.G1 · Gate: a whole expedition
- lane: G · size: S · needs: M3.A6, M3.B2, M3.B3, M3.C1, M3.C2, M3.C3, M3.D1, M3.D2
- touches: docs/project/**, docs/milestones/**
- read: docs/game/16-design-guidance.md#what-we-measure · docs/project/playtest.md
- do: Play the expedition on phones and desktops: the pace (3–5 min a map, quiet share), fairness, the boss. Correct
  M4's cards.
- done when: An expedition is completed and felt fair, or the cards that get there are written.
