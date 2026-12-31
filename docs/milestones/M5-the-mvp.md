# M5 · The MVP (mvp)

**Goal:** give it to strangers. The first journey teaches without a wall of text; the numbers are balanced; sound and
the colossus's theme; polish; settings and accessibility; offline; fast on mid phones; the release on a static host.
**M5.G1 is the MVP gate; chained card work stops there.**

### M5.G0 · Re-read the plan before the MVP
- lane: G · size: S · needs: M4.A2, M4.A4, M4.C1, M4.C2, M4.C3, M4.C4, M4.C5, M4.D2
- touches: docs/milestones/**, docs/game/**
- read: docs/roadmap.md · docs/game/15-scope.md · docs/project/playtest.md
- do: Run the machine half of M4.G1 (`pnpm check`, `pnpm e2e --all`), walk the MVP list in 15-scope.md and mark what is
  missing; correct these cards, cut by the cut lines if needed. A verdict still awaited holds nothing back
  (collaboration.md#gates).
- done when: The docs tests pass and every lane has a free card.

## Lane A

### M5.A1 · Lessons: the first journey teaches
- lane: A · size: M · needs: M5.G0
- touches: packages/game-core/src/lessons/**, packages/game-data/data/lessons/**, packages/shared/src/schemas/lesson.ts,
  tools/validation/src/kinds.ts
- read: docs/game/02-story.md#the-awakening-mvp · docs/game/13-ui-ux.md#rules
- do: Lessons as data (a trigger by event or state, one short line, an arrow to a place or button, done when an event
  happens): move, the blade, dash, the mark, the colossus's answer, leaving the Wake, recall, a site's channel, the
  Resonator. Shown once per profile (the run is given the lessons already seen), skippable, never during a warning.
  The simulation's half only: the line, the arrow and the profile's record are M5.C5's.
- done when: A scripted first journey sees each lesson once in order; none overlaps a warning; equal hashes.

### M5.A2 · Balance
- lane: A · size: M · needs: M5.A3
- touches: packages/game-data/data/**
- read: docs/game/16-design-guidance.md · docs/systems/testing.md
- do: Move the numbers in data with `pnpm balance`: clear rates per map and profile, time per map, the colossus's
  lowest vitality, marks per minute, quiet share, recalls (M5.A3 counts them); costs so a first expedition buys Stone
  Knuckles. Record each change and why in docs/project/playtest.md. From M1.D1 (systems/scripted.md#pnpm-balance): the
  careless player who leaves the legs to the Ravagers still completes the causeway 94 % (least vitality 26 %, about 30 s
  later): decide what ignoring the legs should cost; the guardian marks 2.6 a minute over a whole map, quiet included
  (the aim: 3 in a fight). From M4.A2 (debt [M5.A2]): with boons working the expedition takes 9.5 min, under the 10–20
  of 10-journey.md#sessions (`expedition.slow.test.ts` holds 9 until this card sets it back to 10); siege-1's leftover
  Ravagers break the legs after the siege.
- done when: The guidance's aims are met by the scripted players over 200 seeds, and the golden runs are re-pinned.

### M5.A3 · What the scripted players miss, and the attacks' numbers in data
- lane: A · size: S · needs: M5.G0
- touches: packages/game-core/src/scripted/**, packages/game-core/src/hollow/**, packages/game-core/src/attack/**,
  packages/game-core/src/projectiles/**, packages/game-core/src/damage.ts, packages/game-core/src/golden/**,
  packages/shared/src/schemas/hollow.ts, packages/game-data/data/enemies/**
- read: docs/systems/scripted.md · docs/systems/combat.md · docs/project/debt.md
- do: What M5.A2 needs to measure truly (debt [M5.A3]): the random player recalls when lost and the measure counts
  `world.recall.count`; the scripted players step out of a spit's ring as they do a telegraph's. The combat constants
  still in code (`HIT_KNOCKBACK`, `SPIT_RADIUS`, `PROJECTILE_RADIUS`, `MAUL_RADIUS`, combat.md) move into the attack
  schema and the Hollow's data (M1.A1), their values unchanged. A Screamer too near backs off down the flow field away
  from its target (`hollow/ranged.ts`), not straight into a wall. The blade's turning to spits stays a question for
  play (the director at M1.G1): not built.
- done when: `pnpm balance` shows recalls and the random player completing some causeway seeds; no combat constant left
  in code; the golden runs re-pinned if their hashes moved; the fairness tests green.

### M5.A4 · The guardian pinned in place
- lane: A · size: S · needs: M5.A2
- touches: packages/game-core/src/scripted/**, packages/game-core/src/golden/**, e2e/specs/walk.spec.ts, e2e/fixtures/driver.ts
- read: docs/systems/scripted.md · docs/project/debt.md · docs/systems/testing.md#the-gamedriver
- do: The scripted guardian sometimes stands still while the colossus walks on (debt [M5.A4]): on the expedition's
  `balance-185` it stops on the Hollow Ravine at step 14,400 and never moves again (the map unfinished at 36,000), and
  on the causeway's `cross-1` it stands 82 steps just past the Wake's edge. Find why (a wall, a crowd pressing it, its
  target unreachable) and make it walk on or round, as a player would. The same at 1 m/s in the browser: `e2e walk`'s
  GameDriver, keeping within 3 m of the colossus, fell 38 m and 14 m behind in two runs (it asks under 12; at 1.2 m/s it
  passed), while a like player in Node keeps within 4.5 m.
- done when: `pnpm balance --expedition --seeds 200 --players guardian` completes every expedition;
  `objective/causeway.slow.test.ts` asks the guardian never outside the Wake again; `pnpm e2e walk` green; golden runs
  re-pinned if moved.

### M5.A5 · The GameDriver pinned beside the walk
- lane: A · size: S · needs: M5.A4
- touches: e2e/specs/walk.spec.ts, e2e/fixtures/driver.ts, e2e/fixtures/path.ts
- read: docs/systems/testing.md#the-gamedriver · docs/project/debt.md
- do: `pnpm e2e walk --all` (six browsers at once) went red on the phone and the desktop (debt [M5.A5]): the driver, 6 m
  behind and walking to where the colossus stood (M5.A4's detour), stayed 6.3–6.5 m from that point for 3,600 steps, the
  way finder's detours included, while the colossus walked 56 m on. Alone on the phone it passed 3 of 3. So something
  the cell map does not hold pins it: a crowd of Hollow, a site's block, a standing foot. `moveTo`'s error now says
  where the Wayfarer stood: reproduce under load, read the world there (`window.__game`), and make the driver walk
  round it as a player would (or the spec keep closer). Fix the cause in the game if it is one.
- done when: `pnpm e2e walk --all` green twice in a row; the cause written in testing.md or debt.md.

### M5.A6 · The step at the Maw's fight
- lane: A · size: S · needs: M5.D6
- touches: packages/game-core/src/hollow/**, packages/game-core/src/**/*.bench.ts
- read: docs/systems/simulation.md#the-cost · docs/systems/performance.md · docs/project/debt.md
- do: The browser's step at the Black Gate's boss fight is 567–734 µs on the reference phone's stand-in (`pnpm e2e perf`,
  warm half, M5.D6), over the 0.5 ms aim; the same run in Node 45 µs warm (debt [M5.A6]). Profile the run replayed in
  Node at the fight (the Hollow's moving and choosing, `hollow/move.ts`, `behave.ts`, lead), cut what scales with the
  crowd (allocations per step, neighbour searches) without changing a golden run's hash, unless the change is meant.
- done when: the replayed fight's step down by a third in Node; `perf.spec`'s step check green on a quiet desk or a
  real phone (M0.G1).

### M5.A7 · A Hollow wedged in a corridor of its width
- lane: A · size: S · needs: M5.A6
- touches: packages/game-core/src/move/**, packages/game-core/src/hollow/**, packages/game-core/src/golden/**
- read: docs/systems/simulation.md#movement · docs/systems/hollow.md#the-step · docs/project/debt.md
- do: In the Black Gate's boss fight (`gate-1`, the scripted guardian, `cost.slow.test.ts`) a screamer (radius 0.5)
  stands the whole fight at (43.5, 40.0) with a velocity north: the flow field leads it up a corridor one cell wide,
  as wide as its diameter, which the movement never passes (debt [M5.A7]). Let the way fit the body (cells a wide body
  cannot pass kept out of its field, or a field per width) or let a body that has not moved for a while take another
  way. The change is meant: re-pin the golden runs in the same commit.
- done when: no Hollow stands still against a wall for 10 s in the Black Gate's boss fight over 50 seeds (a slow test);
  the golden runs re-pinned.

## Lane B

### M5.B1 · Sound recipes and the colossus's theme
- lane: B · size: M · needs: M5.G0
- touches: packages/game-data/data/sounds/**, packages/shared/src/schemas/sound.ts, tools/validation/src/kinds.ts
- read: docs/game/12-audio.md · docs/game/compendium/ui-and-audio.md#sounds
- do: Sound recipes as data (oscillators, noise, envelopes, filters) for every cue in 12-audio.md; the colossus's
  theme as a short sequence; music layers per moment (the awakening and the ending, docs/systems/story.md: the theme
  under their beats). Write `docs/systems/audio.md`.
- done when: Every cue has a recipe that validates; a listening page in the gallery plays each.

### M5.B2 · Visual polish
- lane: B · size: M · needs: M5.G0
- touches: assets/**, apps/client/src/rendering/palette.ts, packages/game-data/data/modules/**
- read: docs/game/11-art-direction.md · docs/project/playtest.md
- do: A pass over every asset and map with the playtests' notes: silhouettes that did not read, colours that fought
  the warnings, variants for repetition; the palette tuned for phones outdoors; the colossus's `rest` clip throws an
  arm forward (M3.C1). The Wayfarer stands sunk in a site's model (debt [M5.B2]): block the model's footprint in the
  side modules, the reach still met from outside it. What moves on screen rather than in a model is M5.C4's.
- done when: Sheets of every asset and the three maps looked at; playtest notes on looks closed or carded.

### M5.B3 · Imported reworks: the import and the optimizer
- lane: B · size: L · needs: M5.B2
- touches: tools/pipeline/**, tools/assetkit/**, packages/shared/src/rules/assets.ts, package.json, docs/adr/**, assets/prop/broken_pillar/**, assets/pickup/ashstone/**
- read: docs/systems/assets.md · docs/adr/0005-simple-low-poly-assets-on-a-lasting-contract.md · docs/game/compendium/README.md#reworking-an-asset
- do: ADR 0027 (the director, 2026-12-31): AI reworks before the MVP, contract first. `pnpm rework <id>` reads
  `draft/<family>/<id>.glb` (local, gitignored: ~2M triangles, unwelded, 4k PNGs): weld, simplify to `REWORK_BUDGET`
  (meshoptimizer), creased normals, WebP at the budget's size (sharp), turned to +Z, fitted to the spec's `size`, split
  onto its nodes (a skinned draft by a bone → node map; a static one by region), glow slots by hue; writes
  `assets/<cat>/<id>/source/<id>.glb` (LFS, ≤ 2 MB). A spec takes `import` instead of `build`; `pnpm assets` checks
  the contract, adds clips and motion, meshopt-compresses. The sheet samples the texture. Keeper's
  `tools/src/character-import/mesh.ts` is the reference.
- done when: broken_pillar and ashstone import, build within budget and draw on their sheets; tests pin the import.

### M5.B4 · Props, pickups, sites and ground, imported
- lane: B · size: L · needs: M5.B3, M5.C10
- touches: assets/prop/**, assets/pickup/**, assets/structure/**, assets/terrain/**, docs/game/compendium/**
- read: docs/systems/assets.md · docs/game/compendium/README.md#reworking-an-asset · docs/game/compendium/ashen-marches.md
- do: The rest of `draft/props` (not the colossus's attachments) and `draft/environment` through `pnpm rework`: pickups
  keep `body`'s spin, sites their glow and light columns. The ground (ash_ground, stone_path, cliff) is judged in the
  game (the director): seams or bumps between cells → the code tiles stay, noted in debt. Each entry's "Now", and
  those of broken_pillar and ashstone (imported in M5.B3; the pillar's facts line now slots `ruin` alone).
- done when: e2e screenshots of the three maps and a site; `pnpm assets` green; draw calls within budget.

### M5.B5 · The Wayfarer, the blade and the Hollow, imported
- lane: B · size: L · needs: M5.B3, M5.C10
- touches: assets/character/**, assets/weapon/**, assets/enemy/**, docs/game/compendium/**
- read: docs/systems/assets.md#sockets-and-attachments · docs/systems/effects.md#the-hollow · docs/game/compendium/hollow.md
- do: wayfarer, wayfarers_blade, hollowling, ravager, screamer, hollow_stalker (of two drafts). Bones onto
  the nodes, the Wayfarer smooth, the Hollow rigid; the game's clips play; every `*_wind` reads.
- done when: e2e combat screenshots; the clip strips read; `perf` within its numbers.

### M5.B6 · The Last Pilgrim and its attachments, imported
- lane: B · size: L · needs: M5.B5
- touches: assets/colossus/**, assets/attachment/**, docs/game/compendium/colossus.md
- read: docs/systems/assets.md#sockets-and-attachments · docs/systems/client.md#the-colossus · docs/game/compendium/colossus.md
- do: last_pilgrim (rig or rig-2: pick), crystal_turret, quake_fists, stone_knuckles: one family. Fitted so each limb's
  foot stands on `FEET` (feet.test.ts) and the limb nodes pivot at its joints; every socket placed on the new body with
  its room, the attachments fit (`fit.ts`); the core glows by `glow_core`; the sight fade still hides it.
  Texture 2048 (phones), 60k triangles.
- done when: feet, fit and pose tests green; e2e of a walk, the slam and an upgrade shown on its body.

### M5.B7 · The Ashen Maw, imported
- lane: B · size: M · needs: M5.B5
- touches: assets/boss/**, docs/game/compendium/hollow.md
- read: docs/systems/boss.md · docs/game/compendium/hollow.md
- do: ashen_maw onto its nodes (`jaw`, `arm_l`, `arm_r`, `weak_l`, `weak_r`): the weak points stay readable in their
  glow slot; its winds read in black and white. 25k triangles, 2048.
- done when: e2e of the Maw's fight; the boss's sheet and clip strips looked at.

### M5.B8 · The Wayfarer on its own skeleton
- lane: B · size: L · needs: M5.B5 · hold: the director decides after seeing M5.B5 in the game
- touches: assets/character/wayfarer/**, tools/pipeline/**, apps/client/src/game/actors.tsx
- read: docs/systems/assets.md · docs/systems/client.md#the-session
- do: The draft's mesh2motion skeleton and clips (Idle_A, Jog, Sword_Attack, Dodge_back, Power_Burst…) mapped to the
  contract's clip names, smooth knees and elbows; `hand_r` on the hand bone; the clips stretched to the state as now.
- done when: e2e screenshots of every clip; the blade in the hand through the attack.


### M5.B9 · Small lights kept through the import; the workshop imported
- lane: B · size: M · needs: M5.B4
- touches: tools/pipeline/src/rework/**, assets/structure/ancient_workshop/**, docs/systems/reworks.md, docs/game/compendium/ashen-marches.md
- read: docs/systems/reworks.md · docs/game/compendium/ashen-marches.md#ancient-workshop
- do: `pnpm rework` loses small lights: the workshop's two teal lamps (hundreds of triangles in the draft) vanish when
  1.3 M triangles are simplified to 12,000. Lock the glowing triangles' vertices while simplifying (or simplify them
  apart), then import ancient_workshop: `glow` on its lamp, `door` on its bronze door (regions), `open` and `spent` as now.
- done when: `rework.test.ts` holds a small glow through the simplifier; sites.test green with the workshop imported; an
  e2e screenshot of it on the causeway.

### M5.B10 · The environment redrafted and imported
- lane: B · size: M · needs: M5.B4 · hold: the director makes the drafts again from the sharpened 3D prompts (M5.B4)
- touches: assets/terrain/**, assets/structure/**, assets/prop/**, docs/game/compendium/ashen-marches.md
- read: docs/systems/reworks.md · docs/game/compendium/ashen-marches.md
- do: The drafts M5.B4 could not take, made again: ash_ground and stone_path flat and level to their edges, the cliff
  three times as tall as wide, the fallen rocks a row 6 m wide, the Black Gate open to the sky, the settlement with
  its fire; the statue and the aqueduct drafted again to their heights (5.5 m, 7 m: the imported ones are
  3.4 m and 3.8 m). Each through `pnpm rework` on its contract; the ground judged in the game as in M5.B4 (seams or bumps
  between cells: the code tiles stay).
- done when: e2e screenshots of the three maps, the siege and the gate; `pnpm assets` green; draws within budget.

### M5.B11 · The Ravager's wind-up
- lane: B · size: S · needs: M5.B5
- touches: assets/enemy/**, docs/game/compendium/hollow.md
- read: docs/systems/reworks.md
- do: The imported Ravager's `charge_wind` is weak at 64 px (M5.B5): crouch deeper; a test, as `reads.test.ts`.
- done when: the test; e2e combat.

### M5.B12 · The Last Pilgrim's bends
- lane: B · size: S · needs: M5.B6
- touches: assets/colossus/**, tools/pipeline/src/rework/**, tools/assetkit/src/imported.ts, docs/game/compendium/colossus.md
- read: docs/systems/reworks.md#the-colossus-and-its-attachments-card-m5b6
- do: The imported Pilgrim is smooth: its rig's weights blend body and limb over a wide band, so a big swing stretches
  the shoulders into long dark slivers (M5.B6: the slam's fists were lowered to the brow for it; a few slivers stay in the
  wind-up, the sweep and the rest pose). Narrow the blend at each joint (the weights raised to a power, an import
  option), then let the slam rise over the head again. The sanctuary's Back and Legs hotspots still half overlap on the
  resting body: move the back's sockets or the legs' anchor apart.
- done when: e2e skills (the wind-up) and sanctuary screenshots without slivers or overlap; feet.test green.

## Lane C

### M5.C1 · Sound in the game
- lane: C · size: M · needs: M5.B1
- touches: apps/client/src/audio/**
- read: docs/architecture/technical-design.md#audio · docs/game/12-audio.md#rules
- do: The Web Audio synthesiser playing recipes; buses (music, effects, colossus); positions by distance from the
  Wayfarer; music by moment and band; nothing before the first touch; mute at once. The hooks already waiting for a
  sound (debt [M5.C1]): the guard's growl (`game/hollow/growl.ts`) and the Wake's music thinning (`game/wake/music.ts`).
- done when: Every event with a cue sounds; a hidden tab silences; frame time unchanged within 0.5 ms.

### M5.C2 · Settings and accessibility
- lane: C · size: M · needs: M5.G0
- touches: apps/client/src/ui/screens/Settings.tsx, apps/client/src/settings/**, apps/client/src/platform/host.ts;
  small additive edits where shake, motion and telegraphs are drawn (`rendering/effects/Telegraphs.tsx`, the camera)
- read: docs/game/13-ui-ux.md#settings · docs/game/14-controls.md#rules · docs/systems/host.md#in-the-client
- do: Volumes and mute (kept for M5.C1); stick side; mark by tap or drag; auto-aim strength; screen shake; reduced
  motion; colour-blind telegraph patterns; text size; language; data (export, import, reset with typed confirmation:
  the host's `exportProfile` and `importProfile` exist, `platform/host.ts` offers them with the file picker and the
  download, debt [M5.C2]); a quiet notice when the profile is not saved or was set aside (`useSaves`).
- done when: e2e changes each setting and sees its effect after a reload on every screen.

### M5.C4 · What the screen still gets wrong
- lane: C · size: M · needs: M5.G0
- touches: apps/client/src/game/**, apps/client/src/rendering/camera/**
- read: docs/systems/camera.md · docs/systems/wake-screen.md · docs/systems/boss-screen.md · docs/project/debt.md
- do: The playtests' notes on what moves on screen (debt [M5.C4]), the simulation unchanged: the recall drawn as a
  short flight along its streak with the camera's glide timed to it, not a jump of 70 m; the Ravager's charge pose
  played by its run's steps (`game/hollow/pose.ts`), not after the strike; at the Ravine's siege a frame that shows the
  rocks the colossus strikes (a `boss`-like hold, or its body faded while it works); in the boss frame the colossus's
  parts faded on the line to the Maw too, and the Wayfarer kept clear of the stick at the frame's edge.
- done when: Each seen in an e2e screenshot on the phone and looked at; `pnpm e2e wake boss siege` green.

### M5.C5 · Lessons on screen
- lane: C · size: S · needs: M5.A1, M5.C2
- touches: apps/client/src/game/lessons/**, apps/client/src/ui/kit/**, packages/shared/src/schemas/profile.ts,
  packages/host/src/**, packages/game-data/locales/en/**, apps/client/src/ui/screens/Settings.tsx
- read: docs/game/13-ui-ux.md#rules · docs/systems/host.md
- do: The lessons M5.A1 raises (its systems doc): one short line in a kit panel (in the gallery) clear of the HUD and
  the warnings, an arrow to its place on the ground or its button; Skip all. The profile keeps the lessons seen (a new version,
  migrated, ADR 0023) and hands them to each run; Settings' data section shows them again.
- done when: e2e plays a fresh profile's first journey and sees each lesson once, none after a reload; on all four
  layouts.

### M5.C3 · The small screen and readability pass
- lane: C · size: S · needs: M5.C2, M5.C5
- touches: apps/client/src/ui/**
- read: docs/game/13-ui-ux.md#rules · docs/game/11-art-direction.md#readability-on-a-phone
- do: Every screen at 360×640 and 390×844, sideways and with large text: touch targets, overlaps, contrast; focus
  rings for keyboard; a screen reader's labels on menus. The boon choice (M4.C1, `e2e-boons-*`): in a row of cards (sideways,
  tablet, desktop) the rank chip wraps under the card's head (kit `.ww-card-head`), so the cards stand taller; on the small
  phone in the pseudo-locale the panel scrolls.
- done when: e2e screenshots of every screen at every size and large text are looked at; no target under 44 px.

### M5.C6 · The lessons by device
- lane: C · size: S · needs: M5.C5
- touches: packages/shared/src/schemas/lesson.ts, packages/game-data/data/lessons/**, packages/game-data/locales/en/**,
  apps/client/src/game/lessons/**, apps/client/src/ui/kit/LessonLine.tsx, apps/client/src/ui/kit/lesson.css,
  e2e/specs/lessons.spec.ts
- read: docs/systems/lessons.md · docs/project/debt.md
- do: Debt [M5.C6], found by M5.C5, outside M5.C3's touches: `lesson.move.text` says "the stick" on the desktop too: a
  line per device (a field in the lesson schema or a key per device, the device the input boundary last heard). The
  arrow above a button on every layout: `e2e-lessons-dash-sideways.png` once showed the dash line without its arrow (the
  phone's has it); `lessons.spec` asserts the arrow only for the move: assert it for the dash too.
- done when: `pnpm e2e lessons --all` green with the arrow asserted for the move and the dash; the desktop shows its keys'
  line.

### M5.C7 · Shattered Ink: the brush textures and the kit
- lane: C · size: M · needs: M5.C3
- touches: tools/inkbrush/**, apps/client/public/ink/**, apps/client/src/ui/kit/**, apps/client/src/ui/screens/*.css,
  apps/client/src/ui/screens/Gallery.tsx, package.json, docs/**, e2e/specs/ui-gallery.spec.ts
- read: docs/adr/0026-ui-shattered-ink.md · docs/game/11-art-direction.md#colour-language ·
  docs/systems/performance.md#the-first-load
- do: ADR 0026; the study's sheet and brush on dvc046's machine (`draft/ink-study/`: overlay.css, brush.js, lab/gen.mjs).
  `tools/inkbrush` (`pnpm ink`, the e2e Chromium) writes the masks and washes as small WebP to `public/ink/`. The kit
  takes the sheet as its own, colours as tokens, in new CSS files (kit.css is at 795 lines): panels, buttons, headings,
  labels, chips, meters, fields, toggles, cards, tabs, the vignette; then the menu screens (journeys, boons, rest,
  sanctuary, result, archive, settings). The textures come after the title has drawn.
- done when: The gallery and every menu screen in e2e screenshots on the phone and the desktop look as in the study;
  `pnpm e2e load` under 800 kB; `pnpm e2e ui-gallery boons sanctuary archive settings journey --all` green; no target
  under 44 px.

### M5.C8 · Shattered Ink in play and in the story
- lane: C · size: M · needs: M5.C7
- touches: apps/client/src/ui/**, apps/client/src/game/**/*.css, apps/client/src/game/**/*.tsx, apps/client/public/ink/**,
  tools/inkbrush/**, docs/**
- read: docs/adr/0026-ui-shattered-ink.md · docs/game/13-ui-ux.md#rules · docs/game/07-fairness.md
- do: ADR 0026 and the study (as M5.C7), the quiet layer in play: the HUD's sides, meters, skill rings (teal armed, an
  open ring blocked, a hexagon for the cost), the pause; the boss's bar (a swash, the violet name, shard pips); a
  discovery's gold burst; the lesson's wash and arrow; the title (the splash and shards behind the live scene, the gilt
  name); the awakening, the memory, the result and the fallen (the chosen boon card's shards: moved off the hint line in M5.C7).
- done when: e2e screenshots of the HUD, the boss, a discovery, the lessons, the title and the story on the phone and the
  desktop looked at; `perf` holds; `pnpm e2e hud boss sites lessons smoke story --all` green.

### M5.C9 · The lessons spec steady on every screen
- lane: C · size: S · needs: M5.C6
- touches: e2e/specs/lessons.spec.ts, apps/client/src/game/lessons/**, docs/**
- read: docs/systems/lessons.md · docs/systems/testing.md
- do: `lessons.spec`'s "a fresh profile's first journey…" fails one screen in six on `--all`, a different one each run
  (M5.C8, 2026-12-26: small and tablet, then tablet, then small, then sideways; the phone always green), with or without
  M5.C8's ink: at the dash (line 194) the line is gone between the checks of `lineShows` (`[data-lesson]` not found,
  its box null, or the skip's box 0 high). The Hollowling spawned for it likely brings a warning that holds the line back
  mid-check (the spec says a warning may at any step): hold the step while the line is measured (the dev handle's pause)
  or wait for a calm moment as the move's check does; never loosen what is asserted.
- done when: `pnpm e2e lessons --all` green three runs in a row.

### M5.C10 · Textured models in the client
- lane: C · size: M · needs: M5.B3
- touches: apps/client/src/rendering/**, apps/client/src/game/merge.ts, apps/client/src/game/hollow/**, apps/client/src/game/colossus/**
- read: docs/systems/client.md#materials · docs/systems/effects.md#the-hollow · docs/systems/performance.md
- do: An imported asset (the manifest says so) draws with its texture: a textured kit material (its map, the slot's
  roughness, glow slots on their uniforms), UVs through `mergePieces`, one batch a texture in `Ground.tsx` and
  `Landmarks.tsx`, the Hollow's crowd and the skinned colossus textured. The meshopt decoder for the GLTF loader.
  The ink outlines stay. Proven on M5.B3's pillar and ashstone.
- done when: Both draw textured on WebGPU and WebGL 2 (e2e `stage` and the causeway); 150 draw calls kept.


## Lane D

### M5.D1 · Offline: an installable web app
- lane: D · size: M · needs: M5.G0
- touches: apps/client/vite.config.ts, apps/client/public/manifest.webmanifest, apps/client/src/platform/sw.ts
- read: docs/architecture/technical-design.md#platforms · docs/adr/0009-browser-first-then-android-then-desktop.md
- do: A service worker caching the build and its assets by version; install prompts where browsers offer them; an
  update when a new version is ready at a safe moment (the title).
- done when: e2e loads once, goes offline and plays a quick journey; an update never interrupts a map.

### M5.D2 · Fast on mid phones: measured, the first load
- lane: D · size: M · needs: M5.G0
- touches: apps/client/src/**, apps/client/vite.config.ts, e2e/**
- read: docs/systems/client.md · docs/systems/simulation.md
- do: Measure the first load (download budget), the title's time to interactive and the boss's frame time on the
  reference phone; fix the worst of the first load; budgets as tests. Until the director names the reference phone
  (M0.G1), a mid Android stands in: Chrome's phone emulation with a 4× CPU slowdown on a production build (`vite
  preview`). The frame's own fixes: M5.D6.
- done when: The first load under its budget as a test; the boss and the causeway measured on the stand-in, their
  budgets in the perf spec.

### M5.D6 · Fast on mid phones: the frame
- lane: D · size: M · needs: M5.D2
- touches: apps/client/src/**
- read: docs/systems/performance.md
- do: The frame on the reference phone's stand-in (M5.D2's `profile` build at 4× CPU, `pnpm e2e perf`): three's
  work per drawn object leads, the shadow pass about a fifth, transparent objects a third (performance.md).
  Fewer objects (merge the still, instance the many), the shadow at a lower rate or off when the governor runs out
  of pixel ratio, the transparents counted. Open (debt [M5.D6]): the browser's step 6× Node's at the Maw's fight;
  `combat.spec`'s 160 ms frame at the crowd's first contact; `growth.spec`'s draw calls on the desktop at its bound;
  the title's diorama building its shaders in one long task.
- done when: 60 fps at the causeway, 33 ms worst at the boss on the reference phone (`perf` green).

### M5.D3 · Playtest metrics, opt-in
- lane: D · size: S · needs: M5.G0
- touches: apps/client/src/platform/metrics.ts, apps/client/src/ui/screens/Settings.tsx
- read: docs/architecture/technical-design.md#privacy · docs/game/16-design-guidance.md#what-we-measure
- do: Off by default; when on and `VITE_METRICS_URL` is set, anonymous summaries per map (a random id, the measures of
  the guidance); the list of what is sent in Settings. A report may carry the run's replay (debt [M5.D3]).
- done when: Nothing is sent when off or unset (a test); the payload matches its schema.

### M5.D4 · Release
- lane: D · size: M · needs: M5.D1
- touches: tools/scripts/release.mjs, package.json, docs/systems/release.md, .github/workflows/**
- read: docs/architecture/technical-design.md#release · docs/systems/release.md
- do: `pnpm release`: build, all checks, a versioned folder, the changelog's section; CI on push to main; the deploy
  steps for a static host behind a script that the director runs with the host chosen. The build checks that no
  development code ships: the dev panel (`dev-spawn`, `playWithCheats`, M1.D2) and `window.__game` absent from `dist`.
- done when: A release folder serves locally and plays offline; the deploy is one command once a host exists; a build
  holding dev code fails.

### M5.D5 · Firefox and Safari
- lane: D · size: S · needs: M5.G0
- touches: e2e/playwright.config.ts, apps/client/src/**
- read: docs/systems/testing.md#e2e-by-area
- do: e2e on Firefox and WebKit projects (WebGL 2); fix what differs.
- done when: The smoke, journey and explore specs pass on both.

### M5.D7 · Content trusted on load
- lane: D · size: S · needs: M5.D6
- touches: tools/validation/src/generate.ts, tools/validation/src/gen.ts, packages/game-data/src/**
- read: docs/systems/tooling.md · docs/systems/performance.md#the-first-load
- do: Every page load parses all content with Zod (game-data's generated registry, `Wayfarer.parse(…)`…): ~550 ms at
  4× CPU before the title (debt [M5.D7]). The content is validated at `pnpm gen` and in the checks: a generated
  registry that trusts its checked data (typed by the schemas' output, no parse at run time), Node's tests and the
  content checks still parsing it.
- done when: no Zod parse of content on a page load (a test says so); `pnpm e2e load` green with Begin answering sooner.

### M5.D8 · Firefox and Safari: every spec
- lane: D · size: S · needs: M5.D5
- touches: e2e/specs/**, e2e/fixtures/**, apps/client/src/**
- read: docs/systems/testing.md#e2e-by-area
- do: `pnpm e2e --browsers` on every spec (113 of 136 green at M5.D5, the hud since): keep Chrome's own checks to
  Chrome (`perf`'s CPU throttling by its protocol, `play`'s touch walk), make the specs that wait on time wait on steps,
  and find what really differs: WebKit's sound not running after a click, the shrine's card text, a menu's settings
  left after `readability` on Firefox, the memory's skip, the draw calls after a re-entry.
- done when: `pnpm e2e --browsers` green or each spec left out on an engine with its reason in the spec.

## Gate

### M5.G1 · Gate: the MVP
- lane: G · size: S · needs: M5.A2, M5.A6, M5.A7, M5.B2, M5.C1, M5.C3, M5.C4, M5.C6, M5.C7, M5.C8, M5.C9, M5.D2, M5.D3, M5.D4, M5.D5, M5.D6, M5.D7
- touches: docs/project/**, docs/milestones/**
- read: docs/game/15-scope.md · docs/roadmap-full.md
- do: `pnpm check`, `pnpm e2e --all`, the MVP list line by line; the deploy to the real host; installed from it on a
  real phone and played offline (M5.D1); the frame on that phone (M5.D6's targets: 60 fps at the causeway, the boss's
  worst under 33 ms; a miss becomes a card). A closed circle of 20 to 50 people for two weeks; the metrics against their
  aims; the open debt decided. With the director: what follows, from docs/roadmap-full.md.
- done when: The director says it ships. **Chained work stops here.**
