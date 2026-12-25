# M0 · Foundation (mvp)

**Goal:** the Wayfarer runs beside the Last Pilgrim as it walks its route across a map of the Ashen Marches, on a phone
and on a desktop, in the real renderer, from the real simulation, with a recorded log that replays to the same result.
**Order:** the bootstrap (D0a → D0b → D0c) is done. A1, A2, B1, C1, D1 and D2 are free at once.

## Bootstrap

### M0.D0a · The repository and the tooling
- lane: D · size: L · needs: —
- touches: package.json, tools/**, .githooks/**, .github/**, .claude/**
- read: docs/adr/0017-trunk-based-parallel-work.md · docs/adr/0020-tooling.md
- do: The workspace, the board, sync, quick, quiet, the pre-push hook, generation, validation, CI, the skills.
- done when: `pnpm check:fast` runs on an empty workspace and `pnpm work` prints the board.

### M0.D0b · The design documents and the cards
- lane: D · size: L · needs: M0.D0a
- touches: docs/**, CLAUDE.md
- read: docs/game/concept/README.md
- do: The GDD, the Compendium with redesigns and prompts, the technical design, the ADRs, the lanes and
  the cards up to the MVP; a summary of what follows it.
- done when: The docs tests pass and `pnpm work next` offers a card in every lane.

### M0.D0c · The skeletons: schemas, content, client, e2e
- lane: D · size: L · needs: M0.D0a
- touches: packages/**, apps/**, e2e/**
- read: docs/architecture/technical-design.md#the-shape
- do: Content schemas with the MVP's data (Wayfarer, blade, skills, colossus, supports, upgrades, boons, Hollow,
  resources, discoveries, encounters, modules, maps, region, journeys), the adaptive client shell with the kit, the
  title diorama, settings and gallery, empty worldgen, game-core and host, e2e on five screens and WebGL 2.
- done when: `pnpm check` and `pnpm e2e --all` are green and the title was looked at on every screen.

## Lane A

### M0.A1 · The world and the 60 Hz step
- lane: A · size: M · needs: M0.D0c
- touches: packages/game-core/src/world.ts, packages/game-core/src/step.ts, packages/game-core/src/input.ts,
  packages/game-core/src/events.ts, packages/game-core/src/hash.ts, packages/game-core/src/index.ts
- read: docs/lanes/A-rules-and-simulation.md · docs/architecture/technical-design.md#the-simulation ·
  docs/adr/0002-a-deterministic-60-hz-simulation.md · docs/adr/0004-one-input-boundary.md
- do: `createWorld({ map, content, seed, start })`, `step(world, frame)` with the ordered system list (empty systems),
  `InputFrame` (move, aim offset, buttons) with its limits and quantizing helpers, the event buffer, `hashWorld`,
  `RULES_VERSION`, the `Content` type the simulation needs. A hand-written map in tests until A2 lands. Write
  `docs/systems/simulation.md`.
- done when: Equal seeds and frames give equal hashes over 10,000 steps, a different frame changes the hash, and the
  pinned golden hash is in a test.

### M0.A2 · The map: modules along a route
- lane: A · size: M · needs: M0.D0c
- touches: packages/worldgen/src/**
- read: docs/lanes/A-rules-and-simulation.md · docs/architecture/technical-design.md#the-map ·
  docs/game/06-maps.md · docs/adr/0012-maps-from-modules-along-the-route.md
- do: The `WalkMap` (cells, the route polyline with lengths, slots, sides, spawn edges, start, end); `assembleMap` for a
  **fixed** choice of modules (the first of each role), stacked south to north, doors joined, side modules east or
  west; reachability for the Wayfarer's radius, the route clear for the colossus's width; problems instead of throws.
  A sample "causeway" in `samples.ts`. Write `docs/systems/worldgen.md`.
- done when: Every module's route and doors are tested, the sample joins its modules, a mismatched door is reported, and
  a printed map of the sample is in a snapshot.

### M0.A3 · The Wayfarer moves
- lane: A · size: M · needs: M0.A1, M0.A2
- touches: packages/game-core/src/move/**, packages/game-core/src/wayfarer/**
- read: docs/lanes/A-rules-and-simulation.md · docs/game/03-wayfarer.md#movement ·
  docs/adr/0014-circles-on-a-cell-grid.md
- do: The Wayfarer from its data (health, speed, acceleration in steps, radius). Circle against blocked and cliff cells
  with sliding and a maximum move per step; acceleration toward the input; facing from velocity, or from the aim when
  one is given. A gap narrower than the radius is not passed.
- done when: Property tests: never inside a wall from any start and any input for 5,000 steps; diagonal into a wall
  slides at the right speed; the golden hash is updated.

### M0.A4 · The colossus walks its route
- lane: A · size: M · needs: M0.A1, M0.A2
- touches: packages/game-core/src/colossus/**
- read: docs/game/04-colossus.md#walking · docs/game/04-colossus.md#body-and-scale ·
  docs/adr/0016-the-colossus-walks-a-route.md
- do: The colossus from its data follows the route polyline at its walk speed, turning at its turn rate; the gait
  places four feet in the lateral sequence by `stepLength`, each landing a `footfall` event (damage comes in M1); its
  body is a blocking shape the Wayfarer slides round; it waits (`waitSpeed`) when the Wayfarer is beyond `far`; it
  stops at the route's end (`map_ended`). Write `docs/systems/colossus.md`.
- done when: Tests: on the sample it reaches the end in the expected steps, never leaves the route's width, feet land
  in order with no foot inside a blocked cell, and it slows when the Wayfarer is far.

### M0.A5 · The input log, the runner and the cost
- lane: A · size: S · needs: M0.A1, M0.A2
- touches: packages/game-core/src/log.ts, packages/game-core/src/run.ts, packages/game-core/src/cost.slow.test.ts
- read: docs/architecture/technical-design.md#the-simulation · docs/adr/0002-a-deterministic-60-hz-simulation.md
- do: `encodeLog` and `decodeLog` (runs of equal frames, bounded, strict on bad data), `run({ map, content, seed, log })`
  to the end state, golden runs as files (map sample, seed, log, hash). A slow test that measures a step's cost.
- done when: A log played step by step and one replayed by `run` give one hash; malformed and oversized logs are
  refused; the cost per step is in docs/systems/simulation.md against the aim (0.5 ms on a mid phone).

## Lane B

### M0.B1 · The asset kit, ported
- lane: B · size: M · needs: M0.D0c
- touches: tools/assetkit/**
- read: docs/lanes/B-world-and-art.md · docs/architecture/technical-design.md#assets ·
  docs/adr/0005-simple-low-poly-assets-on-a-lasting-contract.md · docs/game/11-art-direction.md#material-slots
- do: Port underkeep's `tools/assetkit` (kernel, primitives, transform, merge, mirror, jitter from a named `Rng`, flat
  normals, `defineAsset` with checks, deterministic glb with named nodes) and adapt it to our categories, slots,
  sockets and budgets (`packages/shared/src/rules/assets.ts`). Write `docs/systems/assets.md`.
- done when: A sample asset builds twice to equal bytes and loads with gltf-transform; wrong slots, sizes, sockets and
  budgets are refused with a clear sentence.

### M0.B2 · The asset pipeline, ported: build, sheet, manifest
- lane: B · size: M · needs: M0.B1
- touches: tools/pipeline/**, tools/assetkit/src/**, apps/client/vite.config.ts, package.json, tools/validation/src/generate.ts
- read: docs/architecture/technical-design.md#assets · docs/systems/assets.md · docs/systems/tooling.md#commands
- do: Port underkeep's `tools/pipeline`: `pnpm assets` (all to `.build/assets` with hashes and a typed manifest,
  unchanged ones skipped), `pnpm asset <id>` (one sheet: the isometric game view, front, wireframe, numbers; `--diff`),
  assets served by Vite and copied into the build; clips and declared motion (port underkeep's `clips.ts` and `motion.ts`
  into the kit: spec, checks, the glb's animations) and variants (`ash_ground` has 3, M0.B5). The generated table
  `docs/game/compendium/assets.md` through `pnpm gen`.
- done when: Changing one spec rebuilds only it, the client can fetch it by the manifest, and a sheet was looked at.

### M0.B3 · Sockets and the colossus rig
- lane: B · size: S · needs: M0.B1
- touches: tools/assetkit/src/sockets.ts, tools/assetkit/src/sockets.test.ts, tools/assetkit/src/spec.ts, tools/assetkit/src/glb.ts
- read: docs/adr/0015-one-modular-colossus.md · docs/game/compendium/README.md#the-contract-of-every-model
- do: Sockets as points exported as empty named nodes are in since M0.B1 (docs/systems/assets.md); add: a direction
  on each (`COLOSSUS_SOCKETS`, the Wayfarer's `hand_r`); an attachment names its sockets; the kit checks that its origin and size fit, and exports sockets as empty named nodes the client
  can find. A test body with two test attachments.
- done when: An attachment on a missing socket and an oversized one are refused; the exported nodes are read back with
  their transforms.

### M0.B4 · The Last Pilgrim, simple
- lane: B · size: M · needs: M0.B2, M0.B3
- touches: assets/colossus/**
- read: docs/game/compendium/colossus.md#the-last-pilgrim · docs/game/04-colossus.md#body-and-scale ·
  docs/game/11-art-direction.md#motion
- do: `last_pilgrim` as the "Now" of its entry: all nodes, the nine sockets, limbs whose feet land on the data's four
  places, the clips (`walk`, `idle`, `slam`, `pulse`, `sweep`, `stagger`, `hurt`, `fall`, `rise`, `rest`) as simple key
  poses the client may blend.
- done when: The asset tests pass within budget; a sheet at the game's angle reads as a huge, warm, knuckle-walking
  ruin at 128 px; the feet match the data within 0.1 u.

### M0.B5 · The Wayfarer and the Ashen ground kit, simple
- lane: B · size: M · needs: M0.B2, M0.B3
- touches: assets/character/**, assets/weapon/**, assets/terrain/**, assets/prop/**
- read: docs/game/compendium/wayfarer.md#the-wayfarer · docs/game/compendium/wayfarer.md#the-wayfarers-blade ·
  docs/game/compendium/ashen-marches.md#ash-ground · docs/game/compendium/ashen-marches.md#cliff
- do: `wayfarer` with nodes, sockets and clips; `wayfarers_blade`; `ash_ground` (3 variants), `stone_path`
  (3 variants), `cliff` (3 variants), `ruin_wall`, `dead_tree`, built as the "Now" of their entries.
- done when: The asset tests pass; a sheet of one 24 × 24 module built from the pieces has no gaps; the Wayfarer is
  recognised from the game's angle at 48 px.

## Lane C

### M0.C1 · The game canvas, the materials and the isometric camera
- lane: C · size: M · needs: M0.D0c
- touches: apps/client/src/rendering/materials/**, apps/client/src/rendering/camera/**,
  apps/client/src/game/GameCanvas.tsx
- read: docs/lanes/C-client-and-feel.md · docs/architecture/technical-design.md#client ·
  docs/game/11-art-direction.md#camera-and-light · docs/adr/0024-an-isometric-follow-camera.md
- do: One lazy canvas; the material library, one TSL material per slot, glow slots by uniform; the warm low sun, sky
  ambient, fog, ash motes; the isometric follow camera with its frames (Wake, exploring, boss) per layout; pixel
  ratio that falls when frames run long; `?perf`. The title uses the same library.
- done when: A field of boxes and a 14 u block on both backends looks as the section says, on phone and desktop
  screenshots, within the draw-call budget; the frame time is in docs/systems/client.md.

### M0.C2 · Input: one thumb, mouse and keys
- lane: C · size: M · needs: M0.A1
- touches: apps/client/src/input/**
- read: docs/game/14-controls.md · docs/adr/0004-one-input-boundary.md ·
  docs/adr/0010-touch-mouse-and-keyboard-from-day-one.md
- do: `InputState` and one `InputFrame` per step; the floating stick; skill buttons as a kit piece; WASD and arrows by
  `event.code`; mouse held to move toward the cursor and click-to-aim; buffering 6 steps; the last used device is
  known; browser gestures off over the game; lost focus releases everything. Write `docs/systems/input.md`.
- done when: Unit tests drive each device to the same frames; an e2e spec moves a test marker by touch, mouse and keys.

### M0.C3 · The session: walk the map
- lane: C · size: M · needs: M0.A3, M0.A4, M0.B5, M0.C1, M0.C2
- touches: apps/client/src/game/**, apps/client/src/rendering/map/**, apps/client/src/app/flow.ts,
  apps/client/src/main.tsx
- read: docs/architecture/technical-design.md#client · docs/systems/client.md · docs/systems/assets.md#the-games-assets
- do: The session owns the world, the accumulator and the log; steps at 60 Hz, interpolates, catches up at most five
  steps, pauses in a hidden tab. The map drawn with the ground kit by instances (the tiles `SURFACE` low, by the legend as `assets/module.test.ts` does); the Wayfarer's model; the colossus as a
  block until C4. Screen `play` with `?play=<sample>` in development; `window.__game` gains the projection and the log.
- done when: The sample is walked end to end by touch and by keys on a real phone; leaving and re-entering leaks
  nothing; screenshots for phone, sideways and desktop.

### M0.C4 · The colossus on screen
- lane: C · size: S · needs: M0.B4, M0.C3
- touches: apps/client/src/game/colossus/**
- read: docs/adr/0015-one-modular-colossus.md · docs/game/compendium/colossus.md#the-last-pilgrim ·
  docs/game/11-art-direction.md#motion
- do: The colossus's model follows the simulation: each limb aimed at its foot, the body's sway and bob with the gait,
  a dust ring and a light camera shake on each footfall; parts between the camera and the Wayfarer fade. Tuning
  values in one table.
- done when: Walking and turning look heavy and alive in a recorded sequence on the phone project, feet never slide
  on the ground, and the simulation is untouched.

## Lane D

### M0.D1 · The host seam and the profile
- lane: D · size: M · needs: M0.D0c
- touches: packages/host/src/**, packages/shared/src/schemas/profile.ts, apps/client/src/platform/host.ts
- read: docs/lanes/D-platform.md · docs/architecture/technical-design.md#the-host-seam ·
  docs/adr/0006-local-first-no-server-before-the-mvp.md · docs/adr/0023-a-versioned-profile-behind-the-host-seam.md
- do: The `Host` interface (`load` now; the other ops typed and stubbed), `Profile` v1 (settings, no materials, an
  empty archive, no saved journey) with a migration chain, `MemoryHost`, `BrowserHost` on IndexedDB with a
  localStorage fallback; settings move behind it. `?fresh` starts a memory profile. Write `docs/systems/host.md`.
- done when: Tests cover a new profile, a migrated old one, a corrupt one (reported, kept aside, never silently reset)
  and full storage; the settings survive a reload in the smoke spec.

### M0.D2 · A phone on the desk
- lane: D · size: S · needs: M0.D0c
- touches: tools/scripts/dev-phone.mjs, package.json, docs/project/setup.md
- read: docs/systems/tooling.md · docs/project/setup.md
- do: `pnpm dev:phone`: Vite on the local network for this slot's port, a QR code of the address in the terminal, a
  note when the firewall blocks it; port underkeep's script and adapt it. A section in setup.md for iPhone and Android.
- done when: A real phone opens the title from the QR code, and setup.md says what to do when it does not.

### M0.D3 · The GameDriver plays
- lane: D · size: S · needs: M0.C3, M0.A5
- touches: e2e/fixtures/**, e2e/specs/walk.spec.ts
- read: docs/systems/testing.md#the-gamedriver · docs/systems/testing.md#the-dev-handle
- do: `game.play(sample, seed)`, `game.moveTo(x, z)` through real touch or keys by project, `game.state()`,
  `game.log()`; waits on steps, never on time. A spec that walks beside the colossus to the sample's end and replays
  its log in Node to the same hash.
- done when: The walk spec passes on all six projects, and browser and Node agree on the hash.

## Gate

### M0.G1 · Gate: walk beside it on a phone
- lane: G · size: S · needs: M0.A5, M0.C4, M0.D1, M0.D2, M0.D3
- touches: docs/project/**
- read: docs/roadmap.md · docs/project/playable.md
- do: `pnpm check` and `pnpm e2e --all`; walk the sample on a real phone and a desktop; record frame times (the
  causeway and the Maw's fight too: M5.D6's targets, read only on the stand-in so far); look at every screenshot once;
  rotate the logs; correct the next cards. The director's walk stays open here and holds nothing back.
- done when: All green, 60 frames a second on the reference phone (or a card that gets there).
