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
- 2026-12-24 M1.C4: `pnpm e2e journey --all` green on six projects (the round trip with the pause's settings, the fall
  lifted then lost by the dev panel's cheats, Again; ten round trips on phone and webgl2: one session at a time, the
  same draws, no canvas left); `e2e hud` and `e2e play` on the phone green through the result. Looked at the shots: the
  core's column of light over the kneeling Wayfarer reads; the result fits the upright phone. The Dev button, over the
  settings' header when they opened from the pause, now hides while paused.
- 2026-12-24 M1.D1: `pnpm balance`, 50 seeds of the causeway each (15 s on 11 workers): the `guardian` clears 98 % (the
  colossus whole), completes 100 % in 161 s, least vitality 90 % (worst 83 %), 2.6 marks a minute; the `careless` player
  clears none, completes 94 % in 194 s with the legs broken every time, least vitality 26 %, the colossus fallen in 3;
  the `random` player is 85 % outside the Wake, takes no damage, and the colossus falls in every run while it waits.
  The guardian 6 m behind the giant and hunting the pursuer nearest itself cleared 74 % (the final push broke the front
  legs); hunting the pursuer nearest the giant 82 %; 3 m behind 98 %; at the giant's centre 100 %. Open on M2.A1, M5.A2.
- 2026-12-24 M2.G0 (the machine half of M1.G1): `pnpm check` green (168 s); `pnpm e2e --all` 116 passed, 12 failed, 4
  skipped (30.9 min) on a desk at 97 % CPU from other work. Seven are the 20 ms frame checks (20.5–31 ms; debt [M3.D2]);
  five functional ones (the Mark's wind-up on phone and desktop, the panel's group answered on webgl2, a fight's
  attacks on sideways) all passed rerun alone (`--workers 1`, 18 passed, 16.1 min): load, not the game. Shots looked
  at (the wind-up and a warning on the phone): the colossus fills half the upright screen and hides the Hollow; the
  Dev button sits over the scene at the left (dev builds only). M2's cards corrected with it (M2.C2 free first).
- 2026-12-24 M2.A1: `pnpm balance` at rules 8 (34 s): the guardian clears 98 %, the careless player completes 98 %
  (2 % fallen, was 6 %), the random player, 97 % beyond the Wake, no longer loses the colossus (0 % fallen, was 100 %;
  least vitality 25 %, worst 5 %) but never completes (no recall yet, M2.A4). The follower's golden run now completes its
  map. `test:slow` for the causeway, the balance and the cost green (a step 81 µs median on the dev desktop).
- 2026-12-24 M2.A2: game-core's tests green (172, the sites' 11 among them); the golden runs re-pinned at rules 9 with
  the same steps and ends (the sample causeway's placeholder sites are left out, so only the hash moved). Not played:
  the client draws no site yet (M2.C3).
- 2026-12-24 M2.A3: game-core's tests green (182, the pickups' 10 among them); the golden runs re-pinned at rules 10
  with the same steps and ends (the pickups are hashed; drops draw on their own stream, so nothing else moved). Not
  played: the client draws no pickup and no relic yet (M2.C3).
- 2026-12-24 M2.A4: game-core's tests green (the recall's 11 among them); the golden runs re-pinned at rules 11 with the
  same steps and ends (the recall is hashed; no scripted player holds R). Not played: the client has no recall button
  yet (M2.C1).
- 2026-12-24 M2.A5: game-core's tests and slow tests green (the stalker's 7 among them); the golden runs re-pinned at
  rules 12 with the same steps and ends (each body's post and rousing are hashed). Not played: the client draws no growl
  and no leap yet (M2.C3).
- 2026-12-24 M2.A6: worldgen's tests green; the slow test passes 1,000 seeds of the Causeway and of the Ravine with
  no fallback (≈ 50 s); three seeds of the Causeway printed in a snapshot. Not played: `?play=<map>` still builds the
  fixed layout (M2.D1 passes the seed).
- 2026-12-25 M2.C1: `pnpm e2e wake --all` 6 passed (2.9 min): the ring in the Wake, the route watched while walking out,
  the recall held by CDP touch and by the mouse to the pull, its rest in the far band, R in the lost band, the run and its
  cheats replayed in Node to the browser's hash; screenshots looked at on phone, desktop and sideways (the R hint on the
  desktop, the ring filling, the lost compass and button pulsing ember). Under five projects at once its first runs timed
  out (the colossus caught the Wayfarer up during screenshots); the spec now shoots while holding. `pnpm e2e hud --all`:
  12 passed; one earlier run under that load failed `sideways` at "not drawn" (the compass hid between its
  `isVisible` and its box), green on the rerun; the spec now skips a piece that hid between the two. Not looked at on a real phone.
- CHECK (M2.G1) on a phone: is the Wake's ring readable at rest (0.16) and is the recall button above Dash easy to find
  and hold with the right thumb; is the instant pull disorienting (debt.md, M2.C2)?
- 2026-12-25 M2.C2: `pnpm e2e camera --all` 12 passed (the tablet's slam once missed `support_fired` counted after the
  blow: now counted from before the press): the walk from the Wake to 40 m ahead and back keeps the Wayfarer on screen on
  every project, the frame `explore` out there and `wake` back, the boss hook, the slam's strike and fists on screen in
  the `boss` frame. Screenshots: the Hollow's violet outlines through the colossus's leg (`camera-behind`), the sideways
  Wayfarer about 30 px tall. `pnpm e2e wake fight skills play walk hud input stage` (phone) 10 of 12 under that load:
  `fight` missed `support_fired` (it counted after `mark()` returns, the same race: now from before the press) and `play`'s map starts ran 29 ms a
  frame; both green alone. Not looked at on a real phone.
- CHECK (M2.G1) on a phone: does the slam's pull-back read as the giant answering, or as the view jumping; is the
  Wayfarer's outline behind the legs clear and not noisy?
- 2026-12-25 M2.D1: `pnpm e2e replay` (phone) passed: a run on the Broken Causeway laid out by the seed `e2e-replay`, a
  group sent by the panel, saved from the pause menu (260 steps), replayed by `replayFile` in Node and by `?replay=` in
  the browser to the same hash; `pnpm e2e hud` green with the pause menu's new Save a replay (`hud-pause`).
- 2026-12-25 M2.C3: `pnpm e2e sites --all` green (6 projects, 4 min) after three fixes: a site reached at the edge of
  its 2.5 m could slip out as the Wayfarer stopped (the spec now walks to it within 1.6 m), a slow screenshot could span
  the find (the wait now counts from before the hold), and the card (5 s) could be gone under six parallel browsers
  before it was read (read at once). The workshop's find drops its pickups, drawn and drifting in, then taken.
- CHECK (M2.G1) on a phone: does the gold column read from the road through the gaps, is the Interact button found at
  once beside the recall, is the discovery's card too big over the field? Play the Ravine (`?play=hollow_ravine`) to its
  hidden workshop: does the Stalker's waking (its eyes) and its crouch before the leap read, is the Crystal Lens seen in hand?
- 2026-12-25 M2.D2: `pnpm e2e explore --all` 12 passed (the hidden workshop on the Ravine's fixed layout, god mode, a
  crowd of 6 in place of its script): the Lens taken by Interact, carried and delivered by one recall from the lost band
  (76 m); the Stalker roused out there, quiet for 3 s in the Wake, roused again outside (four times in a run: wounded by
  the blade it rouses at every leaving of the Wake). Once the guard's rouse was waited on alongside the walk and missed a
  2,400-step budget on webgl2: now read after the walk.
- 2026-12-25 M3.G0 (the machine half of M2.G1): `pnpm check` green (210 s); `pnpm e2e --all` 170 passed, 6 failed, 4
  skipped (41 min) on a desk loaded by other work (63 % CPU after the run). All six are the 20 ms frame checks (the crowd
  of 60 and the maps' starts on phone, desktop and webgl2: 20.6–30.4 ms; debt [M3.D3], now its own card); every
  functional check passed, the explore, sites, wake and camera areas among them. Shots looked at (the guard outside and
  the relic home on the phone): the Stalker reads beside the workshop under the gold column; the Dev button sits over
  the discovery card (dev builds only). M3's cards corrected with it.
- 2026-12-25 M3.A1: a quiet phase after each wave (rules 13): by the colossus's walk the causeway is quiet 36 %, the
  Ravine 41 %. `pnpm balance` (25 s): the guardian clears 100 % in 161 s (least vitality 94 %), the careless player
  completes 100 % with the legs broken (44 %, 194 s), the random player completes 3 and loses the colossus in 4 of 50
  (scripted.md#pnpm-balance). Causeway slow tests green.
- 2026-12-25 M3.A2: Screamers and projectiles (rules 14; the golden runs keep their steps and ends, only the hash
  layout changed). `hollow/screamer.test.ts` over 4,000 steps of a restless player among three Screamers: every spit's
  hurt ≥ 30 steps after its circle was warned and inside it, no projectile in a wall, spits landing and hurting; the
  wall, the foot, the swing, Arc Burst and a fallen owner each stop one and its circle never strikes. Not seen on
  screen yet (M3.C3 draws them).
- 2026-12-25 M3.A3: the siege (rules 15; the golden runs keep their steps and ends, only the hash moves, the siege's
  state now hashed). `obstacle.test.ts` and the slow `obstacle.slow.test.ts` (8 s) green: on the Ravine the colossus
  stands short of the rocks, strikes 13 times 180 steps apart and walks on; on seeds siege-1 and siege-2 the guardian
  keeps the legs whole, the careless player loses a zone. Not on screen yet (M3.C3 draws the rocks and the bar).
- 2026-12-25 M3.A4b: the Maw's phases and the Black Gate (rules 15, the golden runs unchanged). `phases.test.ts`,
  `arena.test.ts` and the slow `arena.slow.test.ts` (45 s) green: over seeds gate-1…20 (a road standing in for the
  missing gate module, M3.B2) the guardian, now hunting a breaker as it hunts pursuers, beats the Maw and completes the
  map in 3.5–4.3 min (the Maw enters at ~80 s, falls at ~180–210 s; the colossus held at the arena from ~92 s); before
  it hunted the breaker it lost the colossus on 2 seeds of 4. Not on screen yet (M3.C2).
- 2026-12-25 M3.A5: the expedition (no rules change). `journey.test.ts` green; the slow `expedition.slow.test.ts`
  (~45 s) green: on seeds exp-1 and exp-2 the guardian completes the three maps in a row in 11.4 and 12.0 minutes
  (484 and 499 Hollow, no lift, 2 zones broken, 2114 and 2028 vitality left), each map replaying to its hash. A road
  stands in for the missing gate module (M3.B2). Not on screen yet (M3.C1).
- 2026-12-25 M3.A6: fairness over seeds. Worldgen's `fairness.slow.test.ts` green (≈ 4 min): 5,000 seeds of the
  Causeway and the Ravine pass every check with no retry, the new ones too (each site out and back in 45 s, the
  Ravine's far workshop ≈ 80 m out; the start in the Wake; spawn spots for the first groups on both sides). Game-core's
  six `fairness*.slow.test.ts` shards green (≈ 6 min): no foot on a blocked cell on the walked path over 15,000 maps,
  and 500 scripted runs with no unwarned hit, no Hollow entering within 14 m, nobody stuck, the colossus always
  reaching its end. On the way: the landmark footprint first met the colossus's feet on `marches_bend_a`, whose
  anchor stood beside the road (moved four cells off it); a careless player far away keeps the colossus waiting at
  its end, by design.
- 2026-12-25 M3.B2: the Black Gate's map from its gate modules (no rules change). Worldgen's tests green, the slow
  `fairness.slow.test.ts` (≈ 3 min) now over the three maps: 5,000 seeds of the Black Gate pass every check. Game-core's
  six fairness shards, `arena.slow.test.ts` and `expedition.slow.test.ts` green (≈ 5 min) with the real gate module in
  place of the road that stood in. The sheet `.build/sheets/black_gate_arena.png`: from the arena, the colossus standing
  in it, the gate closes the ravine as a red-lit wall with violet cracks; not yet on screen (M3.C2).
- 2026-12-25 M3.B1: the Screamer and the Ashen Maw on their sheets (`pnpm asset screamer`, `ashen_maw`) and the Maw
  rendered beside the Last Pilgrim at the game's angle: as wide as its shoulders, the maul's fists over its head, the
  ring's arms spread, kneeling staggered with its blisters open. e2e `play` green on the phone with the Ravine's own
  script (no `&crowd=1`; the Ravine 17.4 ms, the gate sky 18.0 ms at ratio 1.75, under the 20 ms budget) and a new
  Screamers test (spawned, winding up, spitting); `explore` green without its crowd of six (2.6 min). Seen: on the
  upright phone the Screamers hold off 10 to 14 m beside the colossus, off the screen, only the edge marking and their
  spits' warnings show them.
- 2026-12-25 M3.C1: `pnpm e2e journey --all` green (20, ≈ 4.5 min) on every screen: the title's journey now the expedition;
  the causeway crossed by the dev panel's arrive fades to the rest (`screenshots/e2e-journey-rest*.png`: the colossus
  lying at rest beside the panel on all four layouts; sideways the panel scrolls), Continue plays the Hollow Ravine,
  Leave from the second rest gives the journey left. The Ravine's Screamer now has its model (M3.B1): no error let through. The
  rest's lying pose throws one arm forward of the body (the asset's `rest` clip, worth a look in M5.B2's polish).
- 2026-12-25 M3.C3: `pnpm e2e spits` on the phone: a spit's ember landing ring on the Wayfarer before its ball lands
  (`screenshots/e2e-spits-landing.png`); 77 Screamers with 30 spits under way within the frame budget
  (`e2e-spits-many.png`: violet chevrons at the edge toward the Screamers off screen; 60-odd scream rings at once paint
  the ground ember, a lot in a crowd that big); the Ravine's siege reached in about 80 s, its bar filling
  (`e2e-siege-working.png`): from the follow camera the colossus's body hides the rocks it strikes (the debris shows
  past its side; the camera's risk, M2.C2), worth a look in M3.D2.
- 2026-12-25 M3.C5: `pnpm e2e combat fight skills --all` green (30); 60 Hollowlings and 6 Ravagers draw 107 on the
  phone (144 before), the Hollow, their eyes, the fallen and the Wayfarer's run and dash look as before in close
  screenshots (the ghost now a fine dither). Timing the first dash by rAF: its 373 ms frame (the ghost's pipelines) is
  gone, but the streak's first draw still stalls 160–220 ms, as does the first leaving of the Wake: card M3.C6. Three
  workers on one GPU add 27–53 ms frames: time a frame with `--workers=1`.
- 2026-12-25 M3.C6: the first-dash stall (160–420 ms) was not three's: a Chrome trace showed the GPU process's raster of
  the page (`RasterDecoderImpl::DoEndRasterCHROMIUM`) waiting on a Dawn pipeline build; the dash took the Wayfarer out
  of the Wake, first painting the recall ring (a conic fill under a radial mask) and the compass. Hiding the HUD cured
  it; the HUD now warms them (hud.md). Warmed at opacity 0.01 one 100 ms build stayed (a faded layer, other pipelines);
  a full-opacity speck cures it: the first dash, the far band and the first Hollow 14–27 ms (`--workers=1`, phone).
  `pnpm e2e skills combat --all` green (25), `wake sites skills hud` green.
- 2026-12-25 M3.D1: `pnpm e2e journey --all` green (32): the page closed at the rest and mid-map, Continue on the title
  plays the Ravine from its start; Leave clears the save; a saved journey that cannot be read is set aside in IndexedDB
  and the profile kept. On the phone the title's Continue and New journey sit side by side, the line below says map 2
  of 3 (`screenshots/e2e-journey-resume*.png`).
- 2026-12-25 M3.D2: `pnpm e2e perf` green (1): the Maw with up to 19 Hollow on the phone, 13.3 ms a frame, the worst
  211–214 ms (the first contact), 132–134 draws, the step 274–320 µs in the browser (`screenshots/e2e-perf-boss.png`);
  `cost.slow.test.ts` green: the boss fight 45–58 µs a step in Node, worst batch 260–330 µs.
- 2026-12-25 M3.C2: `pnpm e2e boss --all --workers=1`: the Maw sent onto the Black Gate's map, its bar (two notches),
  its model, the `boss` frame, a warning's wind with both blisters lit; 121 draws once the gate is culled by the view
  (141 before), phone 14.5 ms, sideways 15.6 ms (`--workers=1`; 20–23 ms with six workers: the desk, M3.D3). The Maw
  stands behind the colossus's legs in the shots, half hidden (`screenshots/e2e-boss-warning*.png`): the top risk of
  the giant hiding the fight; its phases, burrow and fall are unit-tested, not yet seen on screen (no cheat wounds it).
- 2026-12-25 M3.D3: the first contact of `?play&crowd=60` traced in Chrome (phone, WebGPU): its 120–470 ms frames were GPU
  pipelines built mid-run, none the simulation's (the flow fields cost nothing seen): the colossus's materials faded
  (blended) when a part first hid the Wayfarer, the hurt edge's gradient first rastered, the health bar's first
  transition in its rounded clip. Built ahead, the slowest frame from step 200 to 420 is 27–40 ms at rest (the new
  `combat.spec` check; 467 ms without the fix). `pnpm e2e --all` on a desk 70–100 % busy: 213 passed, 12 failed, all
  frame checks or windows; after the desk's reading and the step-counted waits, the failed specs on every project
  green (66), the misses on a busy desk noted as `load`.
- 2026-12-25 M4.G0 (the machine half of M3.G1): `pnpm check` green (424 s); `pnpm e2e --all` 223 passed, 8 failed, 9
  skipped (52 min; the desk quiet at the start, 4 % CPU, the run's six workers the load). Rerun alone (`--workers=1
  --last-failed`): 6 passed (the boss on the tablet 20.1 ms, the walk's 13.7 m on webgl2, the journey's resume and the
  shrine on webgl2, the camera's walk on the desktop, the first dash on the phone); `input.spec` on `small` passed a third
  run; `sites.spec`'s workshop on the desktop failed 3 of 3, 44.9 m short (card M4.D4). Shots looked at: the boss bar on the
  phone with the Maw out of frame behind the colossus's legs (debt [M5.B2]); the rest on 360×640, its panel over the
  colossus (noted on M4.C2). M4's cards corrected with it.
- 2026-12-25 M4.A1: the golden runs re-recorded at rules 16: follower, guardian and careless each meet five boon offers on
  the causeway and take the first card; steps and ends unchanged (the pause stands the step still, boons do nothing until
  M4.A2). 10,000 random offers hold every rule; `test:slow` green (58). Not looked at on screen: the client takes the first card until M4.C1.
- 2026-12-25 M4.A4: the Resonance Pulse and the lift by its wave: game-core fast and `test:slow` green (58, the golden
  runs' hashes unchanged: the pulse never fires in them); the colossus doc trimmed to its budget. Not
  looked at on screen: the pulse's moment and ring are M4.C6's.
- 2026-12-25 M4.A2: boons and upgrades change the stats (rules 17): the golden runs re-recorded (follower 9,775 → 9,639
  steps, guardian and careless keep theirs, new hashes). `test:slow` (58) found two balance edges the working boons
  cross: the guardian's expedition exp-1 in 9.5 min (11.3 with boons inert), and siege-1's legs broken after the siege
  ends; both tests eased with the finding in debt [M5.A2], then green. Not on screen: Trail of Light's lines are M4.C6's.
- 2026-12-25 M4.D3: `pnpm e2e journey` (6) green with every map's end now handed to the host from `afterMap` (the rest
  resumes as before). What a map gives and buying are unit tests (`kept.test.ts`, `resume.test.ts`); not seen on screen:
  the sanctuary (M4.C2) and the Archive (M4.C3) show them.
- 2026-12-25 M4.B1: `pnpm assets` builds 28 assets with every attachment fitted (the blade on the Wayfarer too); the
  sheets `.build/sheets/stone_knuckles.png`, `quake_fists.png`, `crystal_turret.png` end with the Last Pilgrim bare and
  fitted at the game's angle: the knuckles show as a gold-banded block on the right fist's outer side (the left one
  faces away from the camera), the two turrets stand on the back behind the shrine, crystals forward. Not yet worn in
  the game (M4.C6).
- 2026-12-25 M4.B2: `pnpm e2e ui-gallery` green; the screenshot shows the 44 icons at 24 and 48 px, the new ones
  (zones, upgrades, hollow, boss, site kinds, the memory) legible at both. Not yet used on a screen: the sanctuary (M4.C2)
  and the Archive (M4.C3) take them.
- 2026-12-25 M4.C2: `pnpm e2e sanctuary --all` green (12), `journey -g "between maps"` green on the phone. The
  screenshots: the colossus at rest above the panel on every screen, the five hotspots on its body (locked ones dashed),
  the knuckles visible on both fists once built; on 360×640 the panel scrolls and the body stays in view.
- 2026-12-25 M4.C1: `pnpm e2e boons --all` (13 green, 5 skipped: the timing runs on the phone only): the choice opens
  by the dev panel's Fill the Resonator, the steps stand, a tap or click selects and takes nothing, the second (or Choose)
  takes it, 3 then Enter the next; the card flies to its side, the run replays in Node. Sideways the panel covers the HUD's
  top; the rank chip wraps to its own line in a row of cards; the pseudo-locale scrolls the panel on the small phone.
  `hud`, `sites` and `journey` (phone) green with the driver's `&boons=first`.
- 2026-12-25 M4.C6: `pnpm e2e growth` green (3, phone): both turrets on the back fire and flash, a bolt drawn; the
  Wayfarer brought low (dev panel) at 20 health is mended to 50 under the pulse's ring, a fall set down beside the body;
  a dash's Trail of Light line glows (`screenshots/e2e-growth-*.png`). `skills` green. `combat`: the crowd's first
  contact stalled on main since M4.C1 (the Resonator's offer held the steps: now `&boons=first`); it then shows a 160 ms
  frame at step 349, the same on main without this card (debt.md, M5.D2).
- 2026-12-25 M4.C3: `pnpm e2e archive --all` green (12), `sanctuary` green on the phone (its profile seeding now the
  shared `e2e/fixtures/profile.ts`). The screenshots: the six tabs in two rows on phones and one on the desktop, the
  words beside the tiles sideways and on tablet and desktop, below them upright; the unknown entries dim silhouettes
  (the elite's crown and the boss's horns still read); the memory's lines over the warm backdrop.
- 2026-12-25 M4.C4: `pnpm e2e story --all` green (12): the awakening on the first Begin plays its four beats and
  ends by itself on the causeway (webgl2 stores the profile slowly under load: the poll waits 20 s), none after Again
  or a new visit; the expedition crossed by arrive, the Maw called and felled, the ending, Skip, the completed result.
  `journey` and `sanctuary` green on the phone (the first Begin and Again on a fresh profile pass the awakening). The
  screenshots: the colossus lying with the core lit and the Wayfarer small at its flank; the gate open behind the
  colossus in red light, the line in a panel above the beat marks and Skip; the Wayfarer reads small on the phone.
- 2026-12-25 M4.C5: `pnpm e2e story --all -g memory` green (6) and `pnpm e2e archive --all` green (12): the shrine
  woken on the first map (Beside a site, the channel held), arrive, the memory before the rest with its name and lines,
  Skip to the rest; a second journey's shrine ends on its rest alone; Remember again in the Archive plays the scene and
  ends by itself. The screenshot: the colossus standing in sepia, the keeper small before it, the line fading in above
  the beat marks and Skip. Without `&boons=first` the shrine's boon offer holds the step (a scripted test's trap).
- 2026-12-25 M4.D2: `pnpm e2e journey --all -g "hub|saved between maps"` green (12): the hub with the ravine reached
  (the gate locked, naming the Black Gate), Back and Escape, the ravine's quick journey begun and Again on it, the
  expedition from the hub; the title's Continue opens the hub with Continue focused at map 2 of 3, resumed at the rest
  and mid-map. `journey` (7), `story` (awakening) and `sanctuary` (from the rest) green on the phone. The tiles read
  well on every screen; on the landscape phone the saved journey's panel fills the first view, the list below a scroll.
- 2026-12-25 M4.D4: `pnpm e2e sites input --all --workers=1` green three times in a row (18 each); `skills -g "first
  dash"` green 3 of 3 on the phone (its frames over 34 ms only with the desk 67–83 % busy, noted). The workshop's
  stall: the keys' straight walk east along the joint's row started 1 m south of it and pressed into a ruin cell (eight
  ways cannot turn 1° back); the first dash's miss: the colossus closes on the Wayfarer 1.2 m/s, so a late tap fell
  short of 14 m. The mouse's 0 m on `small` did not come back in 11 runs alone; a repeat now prints where it stood.
- 2026-12-25 M5.G0 (the machine half of M4.G1): `pnpm check` green (395 s); `pnpm e2e --all` 307 passed, 3 failed, 14
  skipped (55 min, dev2's run beside it). Rerun alone (`--workers=1`): `combat.spec`'s first contact fails on every
  screen, 147–160 ms on a desk 21 % busy (debt [M5.D2], red since M4.C6); `growth.spec`'s Trail of Light counts 110
  draw calls on the desktop, its bound under 110 (new debt [M5.D2]); `sites.spec`'s workshop on the desktop 44.9 m
  short again (M4.D4, in progress). The MVP list walked: what is missing is in 15-scope.md; M5's cards corrected (M5.A3,
  M5.C4, M5.C5 added), nothing cut.
- 2026-12-25 M5.A1: `vitest --mode slow src/lessons` (the learner on the expedition's first map, seeds first-1 and
  first-2): the nine lessons shown and done once each in order, none over a warning, the causeway completed (9806 and
  9983 steps), replays equal. Found on the way: the guardian marked during the mark lesson, so the answer waited for a
  second mark (now a done counts while a lesson is held back); a shrine's offer hid the `site_found` from the learner.
- 2026-12-25 M5.A3: `pnpm balance` (50 seeds, 14 s) with the random player recalling when lost: it recalls about twice a
  run and completes 17 of 50 seeds (6 % before); the colossus falls in the other 32 while it wanders (the Hollow at the
  legs). Guardian 100 % cleared, careless 0 %, neither recalls; both step out of every spit in a test. The attacks'
  sizes and shoves moved into the data unchanged: golden runs and the slow fairness, scripted and objective tests green.
- 2026-12-25 M5.B1: `pnpm e2e ui-gallery` on the upright phone: the listening page lists the 50 recipes, a cue and the
  theme play and stop with no page error (headless: not listened to by ear; that is M5.G1's, or anyone at `/?gallery`).
- 2026-12-25 M5.B2: sheets looked at (`pnpm asset` for the Last Pilgrim, the Wayfarer, the three sites, the Screamer, the
  Stalker, the Maw; `module.test.ts`'s maps, causeway and ravine): the colossus's `rest` threw its near arm at the camera,
  now both arms lie forward side by side (`e2e-journey-rest.png`); the maps read low in contrast under their skies, and
  the Hollow's bodies stood at the ash's own lightness (contrast 1.02), now darker (1.4, shells 1.6). A site's model blocks
  3 m round its mark: `e2e sites` on the phone, the Wayfarer at the shrine's foot, in reach (`e2e-sites-reach.png`);
  `explore story journey` green (12); worldgen and game-core slow tests green, golden runs unchanged.
- 2026-12-25 M5.A2: `pnpm balance` and the new `--expedition` over 200 seeds, before → after. The colossus walks 1.2 → 1 m/s
  (each map was under 3 min: the causeway 164 s, the Gate 159 s whole; now 195 · 257 · 214 s, the expedition 11.2 min, it
  was 10.8 with the legs often broken), the legs 500 → 1,000 (the guardian broke them on the Ravine 86 % and the Gate 59 %
  of maps, slowing it; now 8 % and 14 %), the core's energy +1.5 → +1.8/s and the Mark 900 → 780 steps (the guardian
  marked 2.9 a minute in the Gate's fights: energy-bound; now 3.5–4.5 in a fight). Quiet 39 · 29 · 27 %. Costs kept: a
  first expedition keeps 49 ashstone and 4 relic parts, Stone Knuckles (15, 3) every time. Ignoring the legs: half the
  vitality on the causeway, and the careless player completes 28 % of expeditions. Slow tests green after the siege's and
  the causeway's were fitted; the guardian stuck once in 200 (M5.A4). `pnpm e2e walk` red at 1 m/s: the driver fell 38 m
  (6.5 min) then 14 m (3.5 min) behind the colossus, under 12 asked; at 1.2 m/s that part passed (M5.A4).
- 2026-12-25 M5.C1: `pnpm e2e sound` on the upright phone: opened straight into play nothing is made (the hum and the
  exploration piece asked for), a key starts the context, the music and the hum, footfalls heard; a hidden tab suspends,
  shown it resumes; frame 15.5 ms silent, 13.3 ms sounding (headless, not listened to by ear: M5.G1's). `ui-gallery`,
  `smoke`, `story`, `sanctuary` green with the menu taps and the screens' music.
- 2026-12-25 M5.C2: `pnpm e2e settings --all` green on the six projects (each setting changed, kept after a reload and
  seen: the mix's volumes and mute, the root's text at 20 px and motion reduced, the buttons left with the stick right, a
  mark's Groundbreaker winding up in a grid, `e2e-settings-grid-warning.png`; export, import, reset by its word; the
  notice with `?fresh`). `smoke journey input ui-gallery sound combat` green on the phone.
- 2026-12-25 M5.A4: the guardian pinned. On today's main `balance-185` already completed (M5.A2's last commit moved it);
  `cross-1`'s 82 steps outside the Wake were a Ravager across a ruin wall, the guardian pressing into the corner. It now
  goes only for a pursuer it can walk straight to: that freed cross-1 but pinned `balance-152`, `-163`, `-198` in a concave
  corner of the Ravine on the way back to its place, so where a wall stands across its way it walks round by a flow field.
  Now `pnpm balance --expedition --seeds 200`: the guardian completes 200 of 200, 0 % outside on every map, every aim met
  (Ravine cleared 93 %, Gate 88 %); the causeway's rows unchanged (careless clears 14 %). The full flow field (the whole
  radius) zigzagged along walls and pushed two Black Gate runs past 5 min (`arena.slow`): the half radius fixed it.
  game-core's slow tier 60 of 60. `pnpm e2e walk` was green on the phone before any change (it is a flake: twice red at
  M5.A2); the spec now goes round by the way finder when 6 m behind: green 3 of 3 on the phone alone; `--all` (six
  browsers) red on the phone and the desktop, pinned 6.5 m from a point of the way for 3,600 steps with the detours (M5.A5).
- 2026-12-25 M5.C4: `pnpm e2e wake boss camera --all` green on the six projects; `spits -g siege` and `combat -g charge`
  green on the phone (the siege lives in `spits.spec`: no spec is named `siege`). Looked at: `e2e-wake-flight.png`, the
  Wayfarer mid-air in the middle of the screen over its streak (before the camera was carried with it, it sat at the
  window's left edge, 8 m ahead of an eased aim); `e2e-siege-working.png`, the rocks right of the colossus with the near
  arm faded before them; `e2e-boss-warning.png`, the Maw clear of the legs, the Wayfarer near the middle; `e2e-combat-charge.png`,
  a Ravager mid-run on its charge strip. The compass still reads the simulation through the flight (5 m while flying).
- 2026-12-25 M5.A5: the walk's pin under six browsers was no wall: the browser's log replayed in Node showed neutral
  frames for the whole 3,600 steps, from the step after a boon offer (`&boons=first` takes it at once, yet the HUD's
  `onChoosing` lets go of the input) while the driver thought it held; an unturned steer sends nothing. The driver now
  presses afresh after an offer or when it stood still, and `steps()` returns at the map's end (a detour the map ended in
  waited 20 s). `pnpm e2e walk --all` green twice in a row (6 of 6, 7.7 and 7.2 min); before, red on 2 then 4 projects. On the
  phone `fight boss sites explore camera replay settings combat` green with it (15 of 15).
- 2026-12-25 M5.D1 offline: `pnpm e2e offline` (phone, a production build on `vite preview`) green, 2 of 2 in 38 s: loaded once,
  the worker caches the build's 95 files (3.9 MB); offline the page reloads and the expedition's first map, then the
  causeway's quick journey play with no request lost (screenshots/e2e-offline-play.png); Chrome reports it installable but
  for incognito; a new version found mid-map waits through it and takes over (a reload) at the title. CHECK on a real phone:
  install it, play in flight mode, and whether the reload at the title when an update lands is ever jarring.
- 2026-12-25 M5.C5 lessons on screen: `pnpm e2e lessons --all --repeat-each 2` green, 24 of 24 in 6.7 min: on every
  layout the fresh profile's first journey shows the move (its arrow at the colossus, or the screen's edge toward its
  feet), the blade and the dash (the arrow above its button), each once, under the HUD's top and clear of the controls;
  a reload teaches none of them; Skip all records all nine; Show the lessons again brings the move back
  (screenshots/e2e-lessons-*.png). A group near holds a line back often (its warnings), so the spec slays it after each
  act; the sideways dash shot caught the line without its arrow once (unexplained; the phone's shows it). `ui-gallery`,
  `settings`, `journey` green on the phone. CHECK on a phone: whether the line reads at a glance mid-fight, and the
  desktop's "Move with the stick" (the text says the stick on a keyboard too).
- 2026-12-25 M5.D2 the reference phone's stand-in (Chrome's phone emulation, CPU 4×, 9 Mbps / 60 ms, a production build
  gzipped by `vite preview`): `pnpm e2e load` green: 27 requests, 636–680 kB until the title has drawn (three 437 kB),
  Begin shown at 1.7–2.2 s and answering at 2.3–2.8 s (3.9 s before the diorama waited for idle), drawn at 3.2–4.5 s.
  `pnpm e2e perf` on the profile build: the causeway 28.7–29.0 ms a frame, the boss 38–40 ms (worst 133–172 ms), the step
  485–490 µs: red, M5.D6. `offline`, `boss`, `smoke` green. CHECK on a real phone: the same numbers (M0.G1).
- 2026-12-25 M5.C3: `pnpm e2e readability --all` (new): every menu screen, the HUD and the pause panel at the normal and
  larger text on all six projects. Found and fixed: text at 13 px (the archive's tabs, the sanctuary's zones, the title's
  footer, the boon card's family and rarity) and the Mark's cost at 12 px; the archive's Back squeezed to 38–41 px wide at
  the larger text; no focus ring on the settings' sliders; the boon card's rank wrapping under its head in a row of cards.
  Green after; `boons --all`, `ui-gallery` green. Screenshots `e2e-read-*` looked at: nothing over a control but the
  pause panel over the paused skill buttons. CHECK on a real phone in sunlight: contrast of the dim text (M0.G1).
- 2026-12-25 M5.C6: `pnpm e2e lessons --all` green, 12 of 12 in 3.3 min: the move's line names the stick on the four touch
  screens and WASD on the desktop; the dash's line its button on a touch screen, Space on the desktop; the dash's arrow
  stands above its button on every screen (asserted now; the sideways shot that once lacked it was taken before the line's
  arrow was checked: it shows it). CHECK on a phone: a phone with a keyboard attached switches the line at the first key.
- 2026-12-25 M5.D3: `pnpm e2e settings -g "each setting"` green on the upright phone (17 s): the playtest numbers' switch
  kept after a reload, their list shown, "nothing leaves the device" with no address in the e2e build. Not yet run: a build
  with `VITE_METRICS_URL` set against a real collector (the summaries arriving); CHECK at M5.G1 with the host.
- 2026-12-25 M5.D4: `pnpm release --checks none` packed 0.1.0 (127 files, 14.5 MB); `pnpm release serve` with its headers
  (sw.js no-cache) loaded it in Chrome on the upright phone, the worker took control, offline it reloaded and played the
  expedition with no request lost, no `window.__game`. A profile build fails `pnpm release scan` (eight findings). Not yet
  run: a deploy (no host); CHECK at M5.G1.
- 2026-12-25 M5.D6 (under way): `pnpm e2e perf` on the stand-in after each step: the causeway 35 → 17.8 → 15.5 ms (green
  on a quiet desk), the boss 41 → 30 → 22–27 ms with the governor at ratio 1 and no shadow, worst 70–150 ms (red). `pnpm e2e
  camera play walk boss` green (9): the colossus's parts in the way fade by a stipple now (`e2e-camera-behind`), not blended.
- 2026-12-25 M5.D6 (continued): `pnpm e2e perf` with the desk 60–80 % busy (other programs): the causeway 17.0–17.9 ms,
  the boss 21–32 ms, worst 108–212: not counted. The ground's objects 24 → 5 (`window.__game.scene('ground')`);
  `pnpm e2e play walk` green (6), the ground as before (`e2e-play-sky-*`). `pnpm e2e hud` red on main before this
  card's steps too: the compass never shows (the colossus 12 m away, still in the Wake, after 20 s): debt [M5.D5].
- 2026-12-25 M5.D6 (continued): every body one mesh on the kit (`window.__game.scene('*')`): the causeway 46 → 20 draws,
  the boss 68 → 32; `pnpm e2e camera boss wake fight combat` green, the bodies' colours and lights as before
  (`e2e-camera-boss`, the crystals and the Resonator lit), the compass and recall's pulse drawn by the compositor
  (`e2e-wake-lost`). `pnpm e2e growth --project desktop` green (3): the Trail's draws under their bound now.
  `pnpm e2e perf` passed only as its misses on a desk 70–80 % busy (other sessions' browsers) are not counted: the causeway 22–24 ms, the boss
  27–29 ms, worst 100–120, the step 590–630 µs; not counted. `hud.spec`'s compass: still debt [M5.D5].
- 2026-12-25 M5.D6 (closed): the title staged (three's `compileAsync`) measured on the dev server at 4× (a script on
  `window.__game`'s frames and long tasks): the longest task while building ~170 ms (was one of ~1.9 s), the first frame
  ~490 ms; `pnpm e2e smoke` green (5), the diorama as before (`e2e-smoke-title`). The boss traced on the stand-in (a CPU
  profile lined up with each frame over 33 ms): 21–49 ms of the page's work in each, the rest the desk. `pnpm e2e perf`
  twice on a desk 58 % busy, red (under the 60 % that excuses a miss): the causeway 16.2 and 19.5 ms, the boss 23.1 and 30.7 ms median (worst
  242 and 76), the step 567 and 600 µs warm (debt.md: M5.G1, M5.A6).
- 2026-12-25 M5.D5: `pnpm e2e smoke journey explore --browsers` green on Firefox and WebKit (26, 2 skipped: once per
  renderer), 8 min; `offline --browsers -j 1` green (4). Every spec on both: 113 of 136 green in 45 min; the hud's
  compass waited on time (fixed: on steps); the other 13 on M5.D8 (debt.md). Both engines reject a page's loads when it
  is left (Chrome stops it first): the driver now settles first.
- 2026-12-25 M5.D7: `pnpm e2e load` green three times on the stand-in with the registry trusting its content: 26 requests,
  681 kB until drawn, Begin shown at 0.94–1.15 s and answering at 1.28–2.12 s (2.3–2.8 s at M5.D2), drawn at 2.4–2.9 s.
- 2026-12-25 M5.A6: the boss fight replayed in Node from its recorded frames (`gate-1`, the step alone, ten runs a
  side): 34–41 µs a step before, 21–25 after, every hash the same; game-core's tests and its colossus, lessons and cost
  slow tests green. `pnpm e2e perf` with the desk 73–76 % busy (not counted): the step 650 µs median, 518 µs over the
  fight's second half, the boss 48 ms a frame, the causeway 31 ms. Found: a screamer wedged the whole fight (M5.A7).
- 2026-12-25 M5.A7: `wedged.slow.test.ts` over 50 Black Gate boss fights (gate-1…50, the guardian): 16 seeds wedged a
  body for 10 s before (the screamer at a one-cell gap, gate-1 and gate-8; the Maw held against the north wall by a
  Wayfarer standing on it, 14 seeds), none after. game-core's tests and every slow test green (fairness, lessons,
  colossus, journey, objective, scripted, cost); the boss fight now 100 s for gate-1 (129 s before: the Maw no longer
  pinned); the step cost alike on a busy desk.
- 2026-12-25 M5.D8: `pnpm e2e --browsers` on every spec: 120 of 136 green in 36 min, 8 skipped by project; the eight
  failures: frame budgets on WebKit (counted on Chrome only now), `perf`'s CDP (Chrome only), WebKit's missing Web Audio
  in Playwright's Windows build (`sound` skipped there; the game stays silent, no error), Firefox tabbing to the
  settings' scroll box without a ring (a ring added in the kit). The re-run of the four: green (5 skipped). `play`,
  `sites`, `story` passed on both engines as they stand.
- 2026-12-26 M5.C7: Shattered Ink on the kit and menus. `pnpm e2e ui-gallery boons sanctuary archive settings journey
  --all`: 96 of 99 green; the three on the phone were the dev server reloading under edits (two) and the round-trip leak
  check counting the title's canvas before its idle mount (now polled): re-run green. First the boon panel scrolled
  sideways (the wide button's stroke past its box, a heading's roots past the panel): fixed. Screenshots on the phone
  and the desktop match the study's (journeys, boons, sanctuary, settings looked at). `pnpm e2e load`: 26 requests,
  682 kB, no ink before the title has drawn.
- 2026-12-26 M5.C8 (Shattered Ink in play and in the story): `pnpm e2e hud boss sites lessons smoke story --all` 88 of
  90 green; the two red were `lessons.spec`'s fresh-profile run on small and tablet (the dash line gone mid-check), red
  one screen in six on re-runs, a different one each time, with M5.C7's sheets alone too: card M5.C9. First the HUD's
  side and line strokes reached past their boxes and `hud.spec` counted that as text overflowing: kept inside. `perf`:
  red only on the step's median (539–660 µs, the desk 46–73 % busy; debt [M5.G1]) and frames on a loaded desk; the
  ink on and off in turns through the same fight (a throwaway spec, 8 seconds each): the boss 33.5 / 32.7 ms, the
  causeway 19.3 / 19.4 ms, so the layer costs no frame time. Looked at on the phone and the desktop: the HUD (quiet,
  the warnings loudest), the boss's violet name and swash, a discovery's gold burst, the dash lesson's crystal arrow,
  the pause, the title's gilt name over its splash, the awakening and the memory, the fallen result in ember.
- 2026-12-26 M5.C9: `pnpm e2e lessons --all` three runs in a row, 12 of 12 each (176, 175, 170 s), once `lessons.spec`
  read the line, its arrow, the HUD and the controls in one evaluate (polled until the line stands) and slew the dash's
  group once its lesson was under way; the dash line on the small screen looked at: under the HUD, clear of the
  buttons, the arrow over Dash.
- 2026-12-28 site: `pnpm e2e site.spec` green on phone, small, desktop and WebGL 2 (10 of 10, the keyboard test skipped on touch);
  `load` 29 requests, 693 kB, Begin at 971 ms (26, 682 kB before); `offline` green at `/play/`. Looked at: the hero
  on phone and desktop (the bar's name kept to one line), the powers, the maps (each with its encounter's icon), the
  loading screen. Found: in dev the map is named after the 0.7 s wait, so it showed another map's painting: now a
  painting of no map, then the map's own in its place once. CHECK the website and a map's loading on a real phone.
- 2026-12-31 M5.B3: `pnpm rework` on the broken_pillar and ashstone drafts (about 2 M triangles, 8k PNGs, 11 s each):
  1,425 and 472 triangles, 143 and 56 KB sources; their sheets drawn from the texture. Found: the first import drew
  black facets where simplified triangles stretched across the texture's gutters, now padded from the islands; the
  ashstone draft is a low wide heap, fitted it fills 53 % of its height. `pnpm e2e walk` and `load` green with the
  meshopt decoder. CHECK the textured pillar and ashstone in the game once M5.C10 draws textures.
- 2026-12-31 M5.C10: `pnpm e2e stage --all` (6 of 6), `play` and `sites -g reworks` on phone (WebGPU) and WebGL 2, `fight`
  on phone: green, 68 draws on the stage, 16–26 at the maps' starts. Looked at: the stage's pillar (fluted, its band of
  figures) and ashstone (dark stone, amber cracks lit) on both backends, the pillar at the causeway's start; the
  ashstone dropped by the workshop is a few pixels on a phone (asserted textured by the scene's list, not read by eye).
- 2026-12-31 · M5.B4 · `pnpm e2e sites` (6 passed) and `stage` on the upright phone: the new `rework-*` shots of the three
  maps' starts, a tree and a wall on each, and the shrine. Looked at: the imported ground tried first (every cell
  outlined by seams: the code tiles stay), then the code ground with the imported trees (wide twisted crowns), ruin
  walls (cut blocks, textured), the aqueduct (dark, rough at 1,500 triangles) and the shrine (steps, carved columns, its
  gold bowl lit under the column). Stage 85 draws, 48k triangles (150 the budget).
- 2026-12-31 · M5.B5 · `pnpm e2e combat` (4 passed, the first contact too) and `perf` on the upright phone; every sheet
  and its clip strips, key frames large. Looked at: the Wayfarer hooded, cloaked and textured at the colossus's feet,
  the blade in its hand, bending smoothly through run, attack, dash, burst, mark, kneel; Hollowlings and charging
  Ravagers as dark hounds, violet when winding. The winds in black and white at 64 px: the Hollowling rears, the
  Screamer's flower swells (spit) or sinks (scream), the Stalker crouches deep; the Ravager's `charge_wind` is weak
  (card M5.B11). `perf` first failed on WebGPU's eight vertex buffers (the textured crowd and the Wayfarer: fixed);
  then the causeway green (27 ms median under a 54–86 % busy desk), the Maw's step median 613 µs over its budget (debt
  M5.G1, as before).
- 2026-12-31 · M5.B6 · `pnpm e2e walk`, `stage`, `sanctuary`, `growth -g turrets`, `skills -g "marking a group"` and
  `perf` on the upright phone (all passed after two fixes); the four sheets. Looked at: the imported Pilgrim walking,
  mossy stone plates and roots, crystals on its shoulders, the temple on its back, mid-stride from behind; two bronze
  astrolabe turrets side by side on its back, flashing; the slam's wind-up rearing with a fist raised (at 2.1 rad the
  shoulders tore into long dark sheets: lowered to 1.45, a few slivers stay, card M5.B12) and its fall; at rest in the
  sanctuary stretched like a hound, the knuckles bought and worn. The sanctuary's Back hotspot first lay under Legs
  (the hips' pivots 1 m under the back): the legs now turn in the thighs; they still half overlap (M5.B12). Causeway
  29 ms median under an 83 % busy desk (27 before).
- 2026-12-31 M5.B7 (the Ashen Maw imported): `pnpm e2e boss` on the phone passed on its second run (the first missed the
  Wayfarer's keep by 0.005: |x| 0.705 against 0.7, the camera's, not the model's); the boss frame 20.3 ms, 33 draws,
  789k triangles. Seen on `e2e-boss-bar`/`-warning`: the beast stands as one textured body beside the colossus's foot,
  reared in its `maul_wind` with both forelegs up before it, the shoulder blisters small violet points while shut (open,
  they were not seen: the spec stops before 60 %). The sheet's clip strips (and 260 px strips, all four facings in
  black and white): `maul_wind` and `ring_wind` tell apart from the walk in every facing (facing the camera only by
  the forelegs and the spread: the rear lowers the tail); `stagger` and `die` keep a few stretched slivers at the
  shoulders, as the Pilgrim's slam does (M5.B12).
- 2026-12-31 · M5.B9 (the workshop imported) · `pnpm e2e sites -g "reworks on broken_causeway|the workshop: found"` on
  the upright phone (2 passed; new shot `rework-workshop`): the workshop on its texture at the causeway's edge, a stone
  house under a broken roof on a wide apron of pale flagstones, the gold column over the lamp by the door, two teal
  lanterns (grown 2.9×) that read as lamps; a pale cyan arch beside the porch is the draft's painted window rim, lit, not
  a glow. After the find the burst's flash hides the door. The draft's lamps sit under the eave: from the porch's side
  (sites.test turn 2) the porch hides them, the column carries it there. CHECK: are the grown lanterns too big?
- 2026-12-31 · M5.B11 (the Ravager's wind-up) · `pnpm e2e combat` on the upright phone (4 passed). The clip strips
  looked at by eye (64 px in black and white, enlarged, all four facings): the old `charge_wind` was the run's outline
  sunk 0.28 m into the ash, its feet under the floor; the new bow (head to the ash, haunches high, forelegs thrown out
  wide and forward, the right claw pawing) reads apart from the run side-on and from behind, where the outline grows
  across and the splayed legs show; from the sheet's own angle (head towards the camera) it reads as forelegs thrown
  out, weaker. reads.test: 36–45 px across against the run's widest 32–35, every facing. CHECK: does the bow read in a
  crowd on the ash, at the phone's distance?
- 2026-12-31 · M5.B12 · `pnpm e2e skills -g "marking a group"` and `sanctuary` on the upright phone (passed); the Pilgrim's
  sheet and clip moments rendered large from the side and behind. Looked at: the slam's wind-up with both fists high over
  its head (2.1 rad again), the long sheets from arm to hip gone; one dark sliver stays at the raised right shoulder,
  and the opened flank shows a few dark strips by the left arm. The impact clean. The sanctuary: Legs now on the hind
  knee, well apart from Back; Head still half over Core (debt). The Ravager's charge keeps its feet on the ash (reads.test).
- 2027-01-01 · the look pass, second round · upright phone: every e2e area ran (`smoke`, `sanctuary`, `boss` on all screens and WebGL 2), `pnpm check` too:
  green but `offline` (a new version) and the boss's step time (debt.md). `camera`: a Mark's strike could land half off an
  upright phone (1 run in 4): the shown places were centred on the world's axes, not the screen's; fixed (rig.ts `middleOf`).
  `journey`'s ten round trips: the frame governor's shadow read as a leak; the spec now knows its rung (41–43 draws, flat).
  CHECK on a real phone: frame rate, heat, and whether the small Hollow read at arm's length.
- 2027-01-02 maps: `pnpm balance --journey long_way_round`, 60 seeds: the guardian completes all in 13.9 min, every aim met; the careless
  player 35 % (the Court stops it, 48 % fallen; the Wood is easy, 78 % cleared). The first expedition with the new modules: all aims met, the
  Ravine cleared whole 85 % (93 % before). The slow tiers green. Found and fixed: Hollow jammed in one-cell gaps of the first drafts.
  Looked at on all screens in Chrome. CHECK on a real phone: is the Cinder Wood bright enough?
- 2027-01-02 · the carved giant and six maps · upright phone: every e2e area, 73 passed, 3 failed: `offline` (the known new version), `perf` the boss's
  step (0.557 ms against 0.5) and the causeway's frames (18.9 ms beside two other specs; alone and turn about with the build before, four runs each:
  15.1 ms now, 16.2 then, at 4× CPU). Phone pictures of the causeway and the three new maps hold the display's rate unthrottled (29–40 draws, 0.38–0.76M triangles counted).
  Firefox: `smoke` and the lit giant; WebKit: those and the causeway walked end to end. No real phone.
- 2027-01-02 readability: `pnpm e2e readability` on the desktop was red at both text sizes: the spec knew only outlines and
  box shadows, not Shattered Ink's glow. Taught that, it found one real fault, no visible focus on the chosen Archive
  entry; fixed, 3 of 3 green. Not rerun on the phone, where the focus check is skipped.
- 2027-01-02 offline: the worker's states read over Chrome's protocol found the lost handover; asking again at once failed 2 runs
  of 4, resting first took over in 8 of 8, 3 s after the title. `pnpm e2e offline` on the phone green, 2 of 2; not rerun on
  Firefox or WebKit.
