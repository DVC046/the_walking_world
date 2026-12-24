# Playtest log

What was run or played, and what was found; newest last, one line each. Rotated to archive/ at each milestone gate.
For people to check: marked `CHECK`.

- 2026-12-24 M0.D0c: `pnpm check:fast` green; `pnpm e2e --all` (smoke, ui-gallery on five screens and WebGL 2): 30 passed after
  two fixes: boon card heads overflowed 34 px on phones (the head now wraps), and the upright phone's title was all fog (the
  fog now follows the camera's distance). Screenshots looked at: title on phone, sideways, desktop; the gallery on phone.
- CHECK the title on a real phone: does the colossus read, is the text comfortable (setup.md#a-phone).
- 2026-12-24 M0.A2: worldgen tests over every module and the sample causeway: the colossus's front right foot stepped on
  the bend's roadside ruin at (16, 6); the ruins moved a cell east. Broken Causeway assembles clean; Hollow Ravine and
  The Black Gate still lack their obstacle and gate modules.
- 2026-12-24 M0.A3: game-core tests: 16 × 5,000 steps of a restless player on random ruin fields and the test strip, radius
  0.2–1, speed 1–15: never inside a wall; diagonal slides at the right speed; a one-cell gap passes radius < 0.5 only;
  corner-to-corner pairs hold. All green first run; the golden hash re-pinned (`RULES_VERSION` 2). Drift is not slowing yet.
- 2026-12-24 M0.A4: game-core tests: the Last Pilgrim walks the sample causeway (192.8 m, four rounded bends) in
  ⌈length ÷ speed⌉ steps, within 1 m of the route, no foot on a blocked cell, footfalls in order a second apart; a restless
  Wayfarer about its feet never enters a standing foot or a wall. All green first run; golden re-pinned (`RULES_VERSION` 3).
  Not yet seen on screen (M0.C4).
- 2026-12-24 M0.A5: game-core tests: two golden runs on the sample causeway replay to their pinned hashes (the follower
  ends the map at step 9,639); logs recorded step by step replay through `run` to the same hash; 20 malformed and
  oversized texts refused. Slow tier: a step costs 4.1 µs median on the dev desktop (aim 0.5 ms on a mid phone).
- 2026-12-24 M0.B1: assetkit tests (33): every primitive watertight, outward, its volume and triangles; jitter equal on
  the same fork; the sample `kit_sample` builds twice to the same glb (10,764 bytes, hash pinned) and reads back with
  gltf-transform to its own contract; wrong ids, categories, sizes, slots, nodes, sockets (a colossus lacking one of
  `COLOSSUS_SOCKETS`), budgets, floating and quarter-turned models refused with a sentence each. No model seen on screen
  yet (the sheet is M0.B2).
- 2026-12-24 M0.B2: kit and pipeline tests (clips, motion with `sway`, variants; build, skip, rebuild, removal, sheets,
  serving): two fixes on the way (a spec changed twice in one process was read from the module cache, now imported by
  its source hash; the sheet's variant check sampled an empty pixel). `pnpm dev` with `kit_sample` as a spec: the
  manifest and the glb served at `/models/` (200, `model/gltf-binary`), a touched spec rebuilt in 0.1 s; `vite build`
  copied them to `dist/models/`. The `kit_sample` sheet looked at: views, numbers, the three clips in grey read apart.
- 2026-12-24 M0.B3: kit and pipeline tests, `pnpm check:fast` green: a test colossus with two test attachments fits; a
  missing socket, an oversized attachment, a roomless socket and an off-base origin are refused; the sockets read back
  from the glb with their point, direction and node (the fist's socket a child of its arm). The sample's glb bytes
  changed once (sockets carry `dir`): pin updated. No sheet looked at (no game asset yet).
- 2026-12-24 M0.B4: asset tests (the Last Pilgrim within budget, 1,024 / 6,000 triangles, to stable bytes, read back;
  its four feet on the data's within 0.1 u; the walk lifts them in the lateral order), `pnpm check:fast` green. The
  sheet looked at in four passes (game view at full size and scaled to 128 px): first a table on four pillars; now a
  warm stone quadruped, the back sloping from humped shoulders, the head and its eyes low in front, the gold arch on
  top. The clips seen only as 64 px moments (slam, sweep, fall and rest read apart); not yet on screen (M0.C3).
- 2026-12-24 M0.B5: asset tests (the seven new specs within budget: Wayfarer 334 / 700, blade 84 / 120, tiles 66–152 /
  200, wall 180 / 250, tree 82 / 250; stable bytes; the Last Pilgrim's bytes unchanged on the shared rig), the module
  test (`marches_road_a` from the kit: no uncovered pixel from above or the game angle). Sheets looked at: the module
  reads as a paved road between ash flats and a cliff plateau, walls and trees standing; the Wayfarer at 48 px a pale
  hooded figure with a teal Resonator and blade, apart from the ground. The clips seen only as 64 px moments; dash and
  fall read as strong poses. Not yet on screen (M0.C3).
- 2026-12-24 M0.C1: client tests (looks, sky, field, framing, rig, governor); `pnpm e2e stage` on phone, sideways, desktop and
  WebGL 2, `smoke` on phone: green. Two fixes on the way: the hemisphere light gave almost nothing at 0.9 (physical units;
  now 3.6), and glows washed to white (strengths lowered to 1–1.8). Screenshots looked at: the stage in each frame on phone,
  desktop and WebGL 2 (65 draws of 150, 13.3 ms at the display's 75 Hz), the title in the library's materials.
- CHECK the stage (`/?stage`) on a real phone: is the dusk readable, the Wayfarer big enough in each frame, and which should
  be wider, exploring or the Wake (debt.md, M2.C2)?
- 2026-12-24 M0.C2: input unit tests (23: each device to the same frames, the stick, buffering, release, the Mark's
  gestures); `pnpm e2e input --all` green on all six projects after one fix (holds timed in ms walked too short on a
  loaded run; now counted in steps); `ui-gallery` and `smoke` on phone green. Screenshots looked at: the pad on phone
  (the right-thumb arc: burst, dash, the larger Mark), the gallery's skill buttons (ready, cooling, armed, blocked).
- CHECK the input pad (`/?input`) on a real phone: does the stick feel right (8 px dead zone, 56 px reach), can the
  right thumb reach all three buttons on 360×640, and is the Mark's drag-to-aim comfortable?
- 2026-12-24 M0.C3: session and ground tests (11) green; `pnpm e2e play --all`: the sample causeway walked from the start to its
  north edge by keys on six projects (a stretch by touch, by the held mouse on desktop), left and entered three times with one
  session and the same 87 draws; 96k–125k triangles, 13.2–13.5 ms (the display's rate). Screenshots looked at: start and end on
  phone, sideways, desktop. Found: the route runs toward the camera (north is down-left on screen), so the Wayfarer walks the
  journey down the screen with little ground ahead (debt, M2.C2); the Wayfarer is small on the upright phone.
- 2026-12-24 M0.C4: pose tests (5) green, the causeway walked 30 s with every planted foot still; `pnpm e2e play --all` and
  `stage --all` green (play: 117–121 draws, 113k–265k triangles, 13.2–13.5 ms but desktop 90 ms in one run beside other
  work, 13.3 in the run before). Screenshots looked at: the colossus stride (`play-colossus-1…4`) on phone, small and
  desktop, the stage's wake on phone. Found: the route now runs up-right with ground ahead; the colossus fills the left half
  of an upright phone, its torso and near limb faded when the Wayfarer stands under it; the stage's walker began behind the
  block at 225° (fixed: it starts on the camera's side).
- 2026-12-24 M0.D2: `pnpm dev:phone` run twice on Windows (slot 1): Vite on `0.0.0.0:5540`, the QR code and the LAN
  address printed after Vite's own lines, the page answered 200 at that address from this machine; stopped with its
  process tree. Found: this desk's network is Public and a Node *block* rule exists for public networks, and the script
  said so (`⚠` and `✖` lines); no real phone was at hand, so the phone's side is the director's check below.
- CHECK (M0.G1) a real phone (iPhone and Android) opens the title from `pnpm dev:phone`'s QR code; if not, which step of
  setup.md#a-phone fixed it.
- CHECK (M0.G1) walk the sample (`/?play`) on a real phone by the stick and on a desktop by keys: does it read, does it keep 60 fps,
  does the route running up the screen (yaw 225°, turned in M0.C4) feel right, the colossus beside or ahead?
- 2026-12-24 M0.D1: host tests (24: new, migrated, corrupt set aside and recovered, newer, full and missing storage, the
  memory host) green first run; `pnpm e2e smoke --all`: 30 passed, the language survives a reload on every screen class and
  `?fresh` starts empty.
- 2026-12-24 M1.A1: game-core tests: the warning rule over 3 × 4,000 steps of random input under random attacks (every kind,
  cones, rings, warnings asked from 0 to 90 steps): no hit without its floor's warning, none outside the shown shape, none
  over 35 or in the mercy. Two test fixes, no rule fix: a foot in the air had walked out of the test's circle. Goldens
  re-pinned (`RULES_VERSION` 4: new state in the hash, logs unchanged). Nothing on screen yet.
- 2026-12-24 M0.D3: `pnpm e2e walk --all`: the GameDriver walks the Wayfarer beside the colossus to the causeway's end
  (stick by touch, WASD on the desktop; ≈ 2.9 min each, 6 passed) and the log replays in Node to the browser's hash. One driver fix: the
  session starts a moment after the play screen, so `play()` waits for its first step.
- 2026-12-24 M1.A3: `skills/*.test.ts` (25 tests) and the push's full check: the dash goes 5 m in 11 steps and a wide blow
  mid-dash misses through its last step; the burst strikes 6 steps after the press; auto-aim picks the largest group,
  an elite's on a tie, then the nearest centre (a test fix: the nearest was a group's second body, not its first); a press
  waits 6 steps, not 7. Not in the step yet (M1.A5 wires it): nothing on screen, goldens unchanged.
- 2026-12-24 M1.B1: `pnpm asset hollowling|ravager` and the asset tests: both in contract (140 and 306 of 500 triangles);
  drawn at the game's angle at 40 px on the `ash` colour they read darker than the ground (mean luminance 51 and 43
  against 68) with their eyes lit; the wind-up changes about half the silhouette's pixels (the Hollowling rears, the
  Ravager drops low). The Ravager's eyes are only 2 px there: enough, no more.
- 2026-12-24 M1.A4: game-core tests: twelve Hollow surround a standing Wayfarer without overlapping; a chaser finds the gap
  in the test wall; the causeway with `causeway_crossing` (three seeds, 12,000 steps): every spawn ≥ 14 m and out of walls,
  the cap held. The follower golden run: 116 spawned, 56 felled by the blade alone, the Wayfarer down at about step 7,000
  and the legs broken, the map still ended (no skills or colossus blows yet: M1.A5). Cost 120–140 µs a step with 60 alive.
- 2026-12-24 M1.B2: `assets/module.test.ts` draws `.build/sheets/causeway.png`: both causeways (the first and the
  second module of each role) read as a pale broken road across dark ash between cliffs, trees on the far (east) side;
  `pnpm e2e play` green, the start shows the module's dead trees against the east cliff and no tree on the walkable ash.
  Each route module passes the colossus and Wayfarer checks in every causeway slot of its role, mirrored too.
- 2026-12-24 M1.A5: game-core tests (134) and the slow cost: the follower golden run on the causeway now has 10 marks
  each answered by Groundbreaker (17 Hollow hit), 7 Defensive Sweeps (19 hit), footfalls hitting 24; 113 of 133 spawned
  fall; the legs still break and the Wayfarer is down at about step 8,600, the map still ends. A step costs a median
  58 µs (fewer Hollow stand at once). `pnpm e2e play` green; nothing of the colossus's blows on screen yet (M1.C2).
- 2026-12-24 M1.C1: `pnpm e2e combat --all` (12 green), `play` and `walk` green with the causeway's Hollow now in `?play`:
  standing at the colossus's feet, every bite's ember line shows from its first step and fills to the bite (drawn in over 85 %
  of looks a frame apart), the blade's arcs, ash and wisps show; 60 Hollowlings hold 13.3 ms at ratio 2 on the phone project.
  The bite lines are small on the desktop (1.4 m): the director's look at M1.G1. A 250–400 ms frame when the first Hollow
  reach the colossus is the game's own (debt.md, M3.D2).
- 2026-12-24 M1.C2: `pnpm e2e skills` on the phone: standing at the colossus's feet as the first Hollowlings bite, a tap on the
  Mark lays its sigil on the group (`skills-mark`), the ring fills for 45 steps (`skills-windup`; the fists glow, off the top of
  the screen as the colossus walks away from the camera), then the flash, shock ring and debris over the Hollow
  (`skills-impact`); the button shows its rest. E marks ahead with no group near. The slam's raised fists are rarely in view
  when the mark falls behind the colossus (debt.md, M2.C2).
- 2026-12-24 M1.C3: `pnpm e2e hud --all` (12 passed): the meters, zones and progress line on all five screens, the line
  "The colossus walks. Stay close to it." at the start, the compass once the colossus walks past the Wake (`hud-compass`),
  pause holding the steps (`hud-pause`), `?lang=qps` fitting. On the upright phone the colossus starts beside the
  Wayfarer with its middle off the left edge, so the compass shows from the start there (on screen counts its feet or
  middle within 20 % past the edge). The chevrons are not yet seen in a capture (no warning began off screen in the run).
- 2026-12-24 M1.D2: `pnpm e2e fight --all` (6 passed): the dev panel sends six Hollowlings, they close on the Wayfarer at
  the colossus's feet, the Mark falls on them and `support_fired` follows; the run with its `spawn` cheat replays in Node
  to the browser's hash on every project. `fight-shapes`: the Wayfarer's circle drawn teal (the group already crushed by
  then). A production build holds no panel code (`dev-spawn`, `playWithCheats` absent from `dist`).
- 2026-12-24 M2.B3: `assets/module.test.ts` draws `.build/sheets/ravine.png`: the ravine's sample (start_b, road_c,
  narrows_a, obstacle_a, arena_b) reads as a narrow road walled by cliffs (open on 57 % of its ground against the
  causeway's 67 %); the eight new modules close. 100 seeded choices of the Causeway and the Ravine assemble clean.
- 2026-12-24 M3.B3: `assets/module.test.ts` draws `.build/sheets/maps.png`: the three maps under their skies (amber,
  dusk, red) with their landmarks on their anchors, the whole strip and the landmark close; they read apart at a glance
  by the sky alone. The landmarks stand on open cells (walk-through, debt [M3.A6]); not on screen yet (M3.C4).
- 2026-12-24 M3.C4: `pnpm e2e play -g "maps' starts" --all` (six projects): each start under its sky (amber, dusk, the
  gate's red through `&sky=gate` on the Ravine) with its landmark beside the start, the aqueduct and the kneeling statue
  plain at 7 m; 13 to 17 ms a frame after 180 steps (the first frames run 30 to 200 ms in headless Chromium while shaders
  compile and models arrive), 128 to 133 draws. The Ravine without `&crowd` logs the missing Screamer model (debt [M3.B1]).
- 2026-12-24 M1.A6: the causeway played to its end by scripted players, ten seeds each: the `guardian` (hunts Ravagers
  inside the Wake, marks) completes every one in 161 s, never outside the Wake, the legs never broken (least integrity
  41 of 500); the `bystander` who keeps away from them broke the legs in all ten and arrived 13 to 34 s later. Before it
  kept away, its blade killed the Ravagers that came at it and the legs held in 3 of 10. The first wave's Hollowlings
  went 6 to 4, Ravagers every 20 s in the legs wave, the final push from both ends. Not looked at on screen.
- 2026-12-24 M1.A6: `pnpm -F @ww/game-core test:slow` green. The cost test on a busy desktop: 330–387 µs a step after
  M1.A6, 309–387 µs at the commit before it, three runs each (not a regression; the machine, not quiet, runs over the
  120–140 µs simulation.md measured). A per-system profile: the Hollow about 20 % dearer (the charge, the legs-first look).
