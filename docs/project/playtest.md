# Playtest log

What was run or played, and what was found; newest last, one line each. Rotated to archive/ at each milestone gate.
For people to check: marked `CHECK`.

Open from the M0 log (archive/playtest-m0.md):

- CHECK the title on a real phone: does the colossus read, is the text comfortable (setup.md#a-phone).
- CHECK the stage (`/?stage`) on a real phone: is the dusk readable, the Wayfarer big enough in each frame, and which should
  be wider, exploring or the Wake (debt.md, M2.C2)?
- CHECK the input pad (`/?input`) on a real phone: does the stick feel right (8 px dead zone, 56 px reach), can the
  right thumb reach all three buttons on 360×640, and is the Mark's drag-to-aim comfortable?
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

- 2026-12-24 M0.G1 (the machine half): `pnpm check` green (182 s); `pnpm e2e --all` 101 passed, 13 failed (29.8 min) on a desk
  at 100% CPU from other projects' e2e and slow tests. Rerun alone (`--workers 1`): every functional check passes after three
  spec fixes (the Mark's fists read before the screenshots, the fight's warnings kept when seen, the maps' starts wait 30 s
  for the play chunk); the 20 ms frame checks stay red under that load: the maps' starts 23–26 ms on phone, small and
  webgl2, the crowd of 60 20.4–30 ms (passed once at rest of the other load); 13.3–17 ms on the projects that passed, 128–133
  draws. Screenshots looked at (a sample: title small, HUD sideways, the crowd on the phone, the wind-up desktop, the
  impact small, the Ravine desktop): the crowd shot shows the colossus's hind leg over the phone's foreground and no
  Hollow in frame (M2.C2); on a loaded desk the `skills-windup` shot can already show the impact. No real phone here.
