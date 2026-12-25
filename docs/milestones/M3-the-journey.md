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
- lane: A · size: S · needs: M3.G0
- touches: packages/game-core/src/encounter/**, docs/systems/journey.md
- read: docs/game/10-journey.md#encounters · docs/systems/hollow.md#the-director · docs/systems/journey.md
- do: M1.A4 built the runner (phases by the share walked, groups on their edges, several at once, `every`, the cap, the
  `phase` event and its line: hollow.md#the-director). Left: what the kinds mean beyond sending groups: an `objective`
  phase holds the next one until its objective is met (a hook the siege fills, M3.A3), a `boss` phase until the boss
  falls (M3.A4b), an `elite` phase marks its elite (an event the HUD can show); the three encounters' scripts checked
  against the GDD (a quiet phase after each wave). Write `docs/systems/journey.md`'s encounters (link the director
  where it is, one fact one home).
- done when: Tests: the kinds hold and release their phases; the quiet share (by the colossus's walking time) of the
  causeway's and the Ravine's encounters ≥ 25 %; equal hashes.

### M3.A2 · Screamers and projectiles
- lane: A · size: M · needs: M3.G0
- touches: packages/game-core/src/projectiles/**, packages/game-core/src/hollow/screamer.test.ts,
  packages/game-core/src/hollow/behave.ts (the behaviour, a small additive edit)
- read: docs/game/08-enemies.md#behaviours · docs/game/08-enemies.md#attacks · docs/game/07-fairness.md#the-floors ·
  docs/systems/combat.md#attacks · docs/systems/hollow.md#the-step
- do: The `keep_distance` behaviour (`hollow/behave.ts` does not read it yet: a Screamer closes in like a chaser). The `spit` is a
  landing circle whose warning already counts the flight (`attack/plan.ts`): make it a projectile in typed arrays that
  flies to that ring, blocked by walls and the colossus's body, destroyed by the blade and Arc Burst. The `scream`
  (08-enemies.md: nearby Hollow faster by its `speed` for `lasts` steps, hurting nobody; its ring warned).
- done when: Tests: every projectile's landing shown ≥ 30 steps before; none passes a wall; equal hashes.

### M3.A3 · The siege: an obstacle on the route
- lane: A · size: M · needs: M3.A1
- touches: packages/game-core/src/colossus/obstacle.ts, packages/game-core/src/colossus/obstacle.test.ts,
  packages/game-data/data/encounters/ravine_siege.json
- read: docs/game/10-journey.md#the-siege · docs/game/04-colossus.md#walking · docs/systems/colossus.md#walking ·
  docs/systems/colossus.md#combat
- do: At the obstacle slot (`marches_obstacle_a`, `_b`, M2.B3; the Ravine's fourth slot) the colossus stops and strikes it every 180 steps for its progress (40 s in all); the
  siege phase's waves go for its legs and back; then it walks on. Progress in the projection. The hook (M3.A1):
  `openObjective` as it stops, `meetObjective` as it breaks through (journey.md#encounters).
- done when: A scripted siege ends with the colossus walking on; a careless Wayfarer loses a zone; equal hashes.

### M3.A4a · The Ashen Maw: its body and attacks
- lane: A · size: M · needs: M3.A2
- touches: packages/game-core/src/hollow/boss/**
- read: docs/game/08-enemies.md#the-ashen-maw · docs/game/08-enemies.md#attacks · docs/systems/combat.md#attacks ·
  docs/systems/hollow.md#the-step
- do: A boss from data (`ashen_maw.json`, its phases and weak points already written): its large circle, the `maul` at
  a zone (`attack/plan.ts` plans it as a circle; 75 steps of warning in the data) and `ring` attacks, its target rule (the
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
- lane: A · size: M · needs: M3.G0
- touches: packages/game-core/src/journey/**
- read: docs/game/10-journey.md#sessions · docs/game/10-journey.md#between-maps · docs/systems/journey.md#the-end-of-a-map ·
  docs/adr/0025-saves-at-safe-transitions.md
- do: A journey from data: maps in order, seeds forked per map, what carries over (vitality with 30 % recovery, zones
  mended, boons, materials gathered), the journey summary and its end (completed, fallen, left).
- done when: Tests: a three-map journey from one seed gives the same maps every time; carry-over rules hold; equal
  hashes.

### M3.A6 · Fairness over thousands of seeds
- lane: A · size: M · needs: M3.A4b, M3.A3
- touches: packages/worldgen/src/fairness.slow.test.ts, packages/game-core/src/fairness.slow.test.ts,
  packages/worldgen/src/checks.ts, packages/worldgen/src/assemble.ts, packages/game-data/data/modules/marches_start_a.json
- read: docs/game/07-fairness.md · docs/systems/worldgen.md
- do: Slow tests: 5,000 seeds of each map pass every map check, and the feet on the walked path (`buildPath`, bends
  rounded: worldgen checks the segments' poses only, docs/systems/colossus.md#the-path) never stand on a blocked cell; scripted runs over 500 seeds record no hit without a
  seen warning, no spawn within 14 m, no Wayfarer stuck, no colossus blocked. First the two debt lines of this card:
  a module's spawn spot within 14 m of the route's start (worldgen checks no spawn distance yet), and the landmarks
  standing on open cells (the Wayfarer walks through them).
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
  docs/game/06-maps.md#maps · docs/systems/worldgen.md#checks · docs/systems/assets.md#the-spec
- do: Two arenas exist (`marches_arena_a`, `_b`, M2.B3) but no module of role `gate`: the Black Gate's last slot has
  nothing to take, so its map cannot be assembled. A `gate` module (the route's end through the gate, the arena's
  approach) and a second one for the seeds; `black_gate` and `fallen_rocks` as the "Now" of their entries (the rocks'
  three break stages, for the siege's obstacle, M3.A3).
- done when: Modules pass their checks; `the_black_gate` assembles over worldgen's seeds; the gate reads as the region's
  end from the arena in a sheet.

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
- read: docs/game/10-journey.md#between-maps · docs/game/13-ui-ux.md#the-sanctuary · docs/systems/journey.md#on-screen
- do: The safe transition: a fade, the colossus resting, the map's summary, the next map's name and Continue (the
  upgrades come in M4.C2); the expedition's progress as three stones.
- done when: e2e crosses from one map to the next on every screen; screenshots.

### M3.C2 · The boss on screen
- lane: C · size: M · needs: M3.A4b, M3.B1
- touches: apps/client/src/game/boss/**, apps/client/src/ui/hud/BossBar.tsx
- read: docs/game/08-enemies.md#the-ashen-maw · docs/game/13-ui-ux.md#the-hud · docs/systems/camera.md · docs/systems/hud.md
- do: The Maw's model with its clips; the boss bar with phase marks (it follows `encounter.marked` from `elite_entered`,
  journey.md#encounters); weak points glowing when open; the roar between
  phases; the camera's `boss` frame (M2.C2) held on the Maw and the colossus through the fight. The `black_gate` (M3.B2)
  at the map's `gate`: across the route (x on it, z the `X` row's), turned to face the south; its `open` played as the
  Maw falls. Its doorway is open ground (the colossus walks it, the reach check covers it): the Wayfarer can pass the
  shut slabs, so keep them drawn faded or open them early if that reads wrong.
- done when: A recorded boss fight on the phone project reads clearly; frame time within budget.

### M3.C3 · Projectiles and areas on screen
- lane: C · size: S · needs: M3.A2, M3.A3
- touches: apps/client/src/rendering/effects/projectiles.ts, apps/client/src/game/hollow/screamer.ts,
  apps/client/src/ui/hud/SiegeBar.tsx
- read: docs/game/compendium/effects.md · docs/game/07-fairness.md#how-danger-shows · docs/systems/effects.md
- do: Projectiles by instances with their trail and landing ring (`world.projectiles`, `projectile_launched` and
  `projectile_ended` with how it ended: combat.md#projectiles); the scream's warned ring and the Hollow it hastens (the
  table's `haste`, `hasteUntil`);
  the siege's progress bar (its progress in the projection, M3.A3), the rocks at the projection's `siege.x`, `z` (M3.B2's
  `fallen_rocks` by its break stage, a stand-in before it; gone once broken) and the arms' blow at each `obstacle_struck`.
  Seen at M3.B1: on the upright phone the Screamers hold off 10 to 14 m, off the screen beside the colossus; let each
  spit be traced back to the one that spat it (its trail from the edge, the edge mark lit as it winds up).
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

### M3.C5 · Room for a full fight: draws and first-use pipelines
- lane: C · size: M · needs: M3.G0
- touches: apps/client/src/game/actors.tsx, apps/client/src/game/hollow/**
- read: docs/systems/client.md#frame-time · docs/systems/effects.md#the-hollow · docs/systems/assets.md#sockets-and-attachments
- do: The two debt lines of this card. 60 Hollowlings bring the play screen to 125–137 of its 150 draws and a Ravager
  adds ten (nine parts and a shadow): the siege (up to 80 alive) and the Maw with its adds will not fit. Merge a kind's
  parts by slot (one draw a slot, a node index per part), keeping the clips and the wind-up poses. The Wayfarer's dash
  ghost turns its materials transparent and builds those pipelines mid-fight on the first dash: warm them when the
  screen opens, or fade by a node opacity.
- done when: 60 Hollowlings and 6 Ravagers on the phone project draw under 110; the first dash adds no frame over 33 ms;
  `pnpm e2e combat fight skills --all` green.

### M3.C6 · First draws that stall
- lane: C · size: S · needs: M3.C5
- touches: apps/client/src/game/skills/pieces.ts, apps/client/src/rendering/effects/**,
  apps/client/src/game/hollow/HollowCrowd.tsx, e2e/specs/skills.spec.ts
- read: docs/systems/effects.md#the-effects · docs/systems/client.md#frame-time
- do: The debt line of this card. A batch made at the screen's opening and drawn with no instances has its pipeline
  made, yet the frame of its first real draw still stalls 160–220 ms on WebGPU (not WebGL 2): the dash's streak on the
  first dash, the Wake's route the first time the Wayfarer leaves it, likely the Hollow's slot meshes (card M3.C5, new
  programs) when the first come. Drawing one instance of no size, or a black one behind the ground, for the first two
  frames did not cure it in M3.C5's runs. Find what the first draw does (a Chrome trace of the GPU process), then warm
  it when the screen opens; record the frames around a first dash in the Wake (rAF times, `--workers=1`: three
  workers on one GPU add 27–53 ms frames).
- done when: the first dash, the first leaving of the Wake and the first Hollow add no frame over 33 ms on the phone
  project (a spec in `skills.spec.ts`); `pnpm e2e skills combat --all` green.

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
- read: docs/systems/simulation.md#the-cost · docs/systems/client.md#frame-time · docs/systems/effects.md#frame-time
- do: The cost of a step at the boss with its adds measured in Node and in the browser; a perf spec that records frame
  times through the boss on the phone project. 60 Hollow already cost about 110 µs a step on the dev desktop (some
  0.5 ms on a mid phone, the whole aim; debt.md): measure on a phone, and if over, the parting and the crowding
  (`hollow/move.ts`, `behave.ts`) first.
- done when: The numbers are in docs/systems/simulation.md and client.md against their aims, or a card fixes them.

### M3.D3 · Frame checks that measure the game, and the first-contact hitch
- lane: D · size: M · needs: M3.G0
- touches: e2e/specs/combat.spec.ts, e2e/specs/play.spec.ts, e2e/fixtures/**, packages/game-core/src/hollow/flow.ts,
  packages/game-core/src/hollow/behave.ts (the flow fields' build, a small edit)
- read: docs/systems/testing.md#e2e-by-area · docs/systems/client.md#frame-time · docs/systems/hollow.md#moving
- do: The two debt lines of this card. The e2e frame checks (20 ms mean) fail on a desk loaded by other work (20–31 ms
  at 97–100 % CPU, 13–17 ms at rest, over three gate runs) and drag a few functional checks past their windows: read
  the load first or count the game's own time per frame, and make the windows count steps, not wall time. When the
  first Hollow reach the colossus (step ≈ 260 of `?play&crowd=60`) and again when they first turn on the Wayfarer, a
  frame takes 250–400 ms with nothing drawn (likely the flow fields' first build): build them ahead or spread the build.
- done when: `pnpm e2e --all` is green on a loaded desk (or its frame checks report the load and skip); no frame over
  50 ms through the first contact of `?play&crowd=60` on the phone project.

## Gate

### M3.G1 · Gate: a whole expedition
- lane: G · size: S · needs: M3.A6, M3.B2, M3.B3, M3.C1, M3.C2, M3.C3, M3.C5, M3.C6, M3.D1, M3.D2, M3.D3
- touches: docs/project/**, docs/milestones/**
- read: docs/game/16-design-guidance.md#what-we-measure · docs/project/playtest.md
- do: Play the expedition on phones and desktops: the pace (3–5 min a map, quiet share), fairness, the boss. Correct
  M4's cards.
- done when: An expedition is completed and felt fair, or the cards that get there are written.
