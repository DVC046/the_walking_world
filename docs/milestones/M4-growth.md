# M4 · Growth (mvp)

**Goal:** a reason to come back. Fragments fill the Resonator and offer boons; materials develop the colossus, and
the upgrades show on its body; the Crystal Turret from the hidden workshop's lens; the Resonance Pulse lifts the
fallen; the Living Archive, the awakening, one memory and the Black Gate's ending.

### M4.G0 · Re-read the plan after the first expedition
- lane: G · size: S · needs: M3.A6, M3.B2, M3.B3, M3.C1, M3.C2, M3.C3, M3.C5, M3.C6, M3.D1, M3.D2, M3.D3
- touches: docs/milestones/**, docs/game/**
- read: docs/roadmap.md · docs/project/playtest.md
- do: Run the machine half of M3.G1 (`pnpm check`, `pnpm e2e --all`), then go through these cards with what it and any
  verdict of the director so far taught. Correct numbers and scope, split what grew, add read sets for the systems
  docs that now exist. A verdict still awaited holds nothing back (collaboration.md#gates).
- done when: The docs tests pass and every lane has a free card.

## Lane A

### M4.A1 · Fragments, the Resonator and the boon offer
- lane: A · size: M · needs: M4.G0
- touches: packages/game-core/src/boons/offer.ts, packages/game-core/src/boons/offer.test.ts,
  packages/shared/src/rules/offer.ts
- read: docs/game/09-progression.md#boons · docs/adr/0022-controlled-randomness-the-boon-offer.md ·
  docs/systems/exploration.md#pickups
- do: Fragments (`fragmentsTaken`, pickups/state.ts) fill the Resonator (10, then +6 each time); a full bar pauses the
  steps and offers three boons by the controlled rules (rarity weights, no two of a tag, one per target when both
  have any, ranks before new boons when the build is small, structure boons only when one stands); the choice is a
  frame; a shrine offers one.
- done when: Property tests over 10,000 offers hold every rule; a log with choices replays to the same hash.

### M4.A2 · Boons and upgrades change the Wayfarer and the colossus
- lane: A · size: M · needs: M4.A1
- touches: packages/game-core/src/boons/effects.ts, packages/game-core/src/stats.ts
- read: docs/game/09-progression.md#boons · docs/adr/0013-effects-behaviours-and-attacks-by-primitive.md ·
  docs/systems/combat.md#from-the-data · docs/systems/progression.md
- do: The world holds `boons` and `upgrades` (journeys carry them) but nothing applies them yet: fold every effect
  primitive of both into derived stats at the start and when a boon is taken (a later rank replaces the earlier):
  `wayfarer_stat`, `colossus_stat`, `skill_mod`, `support_mod`, `dash_trail` (a burning line); `structure` is
  M4.A3's. No boon or upgrade id in code.
- done when: A test per primitive; every boon and upgrade in the data changes what its text says (a table test);
  equal hashes.

### M4.A3 · Colossus development and the Crystal Turret
- lane: A · size: M · needs: M4.G0
- touches: packages/shared/src/rules/upgrades.ts, packages/game-core/src/colossus/structures/**
- read: docs/game/09-progression.md#colossus-development · docs/game/04-colossus.md#structures ·
  docs/systems/colossus.md#supports
- do: A shared rule: can an upgrade be bought (rank order, materials, a relic). The `structure` effect of a held
  upgrade (`world.upgrades`, from the journey's start) places the turret on its socket: range, a target rule (the
  nearest Hollow attacking the colossus), its shot (combat.md#projectiles); a broken back silences it. The other
  effects fold through M4.A2's stats.
- done when: Tests for the rule's every refusal, a turret's targeting and fire rate, the back's effect; equal hashes.

### M4.A4 · The Resonance Pulse and being lifted
- lane: A · size: S · needs: M4.G0
- touches: packages/game-core/src/colossus/supports/pulse.ts, packages/game-core/src/colossus/supports/pulse.test.ts
- read: docs/game/04-colossus.md#supports · docs/game/03-wayfarer.md#falling · docs/systems/colossus.md#supports ·
  docs/systems/journey.md#the-end-of-a-map
- do: The `wayfarer_low` trigger (supports/run.ts) starts the pulse: wind-up, damage and knockback round the
  colossus, healing the Wayfarer within its radius. The lift and its 40 energy exist (objective/system.ts, M1.A6):
  make it the pulse's wave, and land the Wayfarer beside the colossus, not at its centre.
- done when: Tests: the pulse's trigger, energy and cooldown; the lift by the pulse beside it; equal hashes.

### M4.A5 · The Living Archive and the memory
- lane: A · size: S · needs: M4.G0
- touches: packages/shared/src/rules/archive.ts, packages/shared/src/rules/archive.test.ts
- read: docs/game/09-progression.md#the-living-archive · docs/game/02-story.md#memories ·
  docs/systems/exploration.md#sites · docs/systems/expedition.md
- do: A shared rule from a map's summary to new Archive entries (creatures on first defeat, sites on first discovery,
  resources, bosses, the colossus's changes) and the memory's trigger (the hidden workshop's lens delivered); the map
  summary gains what it needs: the sites found and the memories (debt [M4.A5]). The Archive's shape in the profile:
  M4.D1's schema.
- done when: Tests: entries only once, the memory once, nothing from a replayed summary twice.

## Lane B

### M4.B1 · The attachments, simple
- lane: B · size: M · needs: M4.G0
- touches: assets/attachment/**
- read: docs/game/compendium/colossus.md#stone-knuckles · docs/game/compendium/colossus.md#quake-fists ·
  docs/game/compendium/colossus.md#crystal-turret
- do: `stone_knuckles`, `quake_fists`, `crystal_turret` as the "Now" of their entries, fitting their sockets on
  `last_pilgrim` (`on`, `fitOn`: docs/systems/assets.md#sockets-and-attachments); `pnpm assets` fits each attachment on
  its body, and content validation holds an upgrade's `shows.sockets` to its asset's `on`.
- done when: The asset tests pass; a sheet of the colossus with each attachment shows the change from the game's angle.

### M4.B2 · Icons for boons, upgrades and the Archive
- lane: B · size: S · needs: M4.G0
- touches: apps/client/src/ui/kit/icons.tsx, apps/client/src/ui/kit/icons.test.ts
- read: docs/game/compendium/ui-and-audio.md#icons · docs/systems/client.md#the-kit
- do: Missing icons for every boon, upgrade, zone, Archive section and the memory, in the kit's line style; the test
  covers upgrades and Archive sections too.
- done when: The gallery shows all icons at 24 and 48 px; the test passes.

## Lane C

### M4.C1 · The boon choice
- lane: C · size: M · needs: M4.A1
- touches: apps/client/src/ui/screens/BoonChoice.tsx, apps/client/src/game/session.ts
- read: docs/game/13-ui-ux.md#the-boon-choice · docs/systems/client.md#the-kit · docs/systems/hud.md ·
  docs/systems/input.md · docs/systems/progression.md#the-resonator
- do: Replace the session's stand-in that takes an offer's first card at once (M4.A1); the session need not step while
  the choice is on screen. The pause with three `BoonCard`s rising (`world.resonator.offer`, `resonatorBar` for the HUD); select then confirm (tap twice, Choose, keys 1–3 and Enter); the chosen
  card flies to its target; the Resonator bar on the HUD glows when full. New layers warmed ahead (hud.md, M3.C6: a
  first gradient or clip stalls WebGPU); time frames with `--workers=1`.
- done when: e2e chooses a boon on every screen by touch, mouse and keys; screenshots; `?lang=qps` fits.

### M4.C2 · The sanctuary
- lane: C · size: M · needs: M4.A3, M4.B1, M4.D3, M3.C1
- touches: apps/client/src/ui/screens/Sanctuary.tsx, apps/client/src/rendering/rest/**
- read: docs/game/13-ui-ux.md#the-sanctuary · docs/game/09-progression.md#colossus-development ·
  docs/systems/expedition.md#on-screen
- do: From the rest between maps (`Rest.tsx`, M3.C1) and from the title: the colossus at rest from the side (the
  rest's `RestCanvas`); zone hotspots (arms, back; others locked); an upgrade's cost, effect and Buy (the host's
  `buyUpgrade`); the attachment appears on the model at once. The rest's panel now covers the body on 360×640
  (`e2e-journey-rest-small.png`): the hotspots need it in view.
- done when: e2e buys Stone Knuckles and sees it on the model; all four layouts; screenshots.

### M4.C3 · The Living Archive
- lane: C · size: M · needs: M4.A5, M4.B2
- touches: apps/client/src/ui/screens/Archive.tsx
- read: docs/game/09-progression.md#the-living-archive · docs/game/13-ui-ux.md#screens
- do: Sections (colossus, creatures, sites, resources, memories); entries with a model view or icon and their text;
  unknown ones as silhouettes with a hint; a memory replays from here.
- done when: e2e opens every section on every screen; screenshots.

### M4.C4 · The awakening and the ending
- lane: C · size: M · needs: M4.G0, M3.C2
- touches: apps/client/src/ui/screens/Awakening.tsx, apps/client/src/ui/screens/Ending.tsx
- read: docs/game/02-story.md#the-awakening-mvp · docs/systems/boss.md · docs/systems/expedition.md#on-screen
- do: The awakening on the first launch (short, skippable; seen once, kept in the settings until M4.D1's profile
  holds it); the Black Gate's ending after the Maw falls and the expedition completes, before its result.
- done when: e2e sees the awakening once and the ending after the boss (the dev panel's arrive); both skippable;
  every screen.

### M4.C5 · The memory
- lane: C · size: S · needs: M4.A5, M4.C4
- touches: apps/client/src/ui/screens/Memory.tsx, apps/client/src/ui/screens/Archive.tsx
- read: docs/game/02-story.md#memories · docs/game/compendium/ui-and-audio.md#memory-stills
- do: The memory scene (three stills, words, the theme hook) after the map whose summary triggers it (a memory a
  shrine gave that the Archive did not hold: M4.A5's `memories`; the GDD and the data give it to the forgotten
  shrine), in the awakening's frame; seen once. The Archive's Remember again (`ui/screens/Archive.tsx`, M4.C3: its lines
  one by one, a stand-in) opens the same scene.
- done when: e2e sees the memory after the forgotten shrine is woken, and not the second time, skippable; replayed
  from the Archive; every screen.

### M4.C6 · The upgrades, the turret and the pulse in the run
- lane: C · size: S · needs: M4.A3, M4.A4, M4.B1
- touches: apps/client/src/game/colossus/**, apps/client/src/rendering/effects/shots.ts,
  apps/client/src/game/skills/look.ts, apps/client/src/game/actors.tsx
- read: docs/systems/colossus.md#structures · docs/systems/colossus.md#supports · docs/systems/assets.md#sockets-and-attachments · docs/systems/effects.md · docs/systems/progression.md#the-effects
- do: The walking colossus wears the attachments of the upgrades held (each `shows` on its sockets), as the sanctuary
  does; a turret's shot (`world.structures.shots`) a teal bolt from its socket to its body, `structure_fired` a flash
  on the socket, the turret dim while the back is broken. M4.A3 left the turret firing unseen. The Resonance Pulse
  (M4.A4) fires unseen too: its own wind-up plays the colossus's `pulse` clip (`MOMENT_CLIPS` has only the slam and
  the sweep; the lift's override stays), its `support_fired` a teal ring spreading to its radius and the Wayfarer's
  heal shown; a lifted Wayfarer is now set down beside the colossus (`landingSpot`), not on its back: the set-down
  reads from there. Trail of Light's lines (`world.skills.trail`, M4.A2) glow on the ground while they last.
- done when: e2e with the turret held (a development start) sees `structure_fired` and the bolt, and a pulse (the
  Wayfarer brought low through the dev handle), and a trail; screenshots; the frame checks hold.

## Lane D

### M4.D1 · Profile v3, export and import
- lane: D · size: S · needs: M4.G0
- touches: packages/host/src/**, packages/shared/src/schemas/profile.ts
- read: docs/systems/host.md · docs/adr/0023-a-versioned-profile-behind-the-host-seam.md ·
  docs/game/09-progression.md#the-living-archive
- do: Profile v3 (v2 is M3.D1's saved journey; it has `materials` and `archive.discovered`): upgrades bought, the
  Archive's entries by section, memories seen, maps reached, the awakening seen; the migration from v2;
  `exportProfile` and `importProfile` (now `not_yet` in base.ts) with problems reported.
- done when: Tests for the migration, export then import, an import of a bad file reported and the profile kept.

### M4.D2 · The journey hub and resume
- lane: D · size: S · needs: M4.D1, M3.D1
- touches: apps/client/src/ui/screens/Journeys.tsx, apps/client/src/app/flow.ts
- read: docs/game/10-journey.md#sessions · docs/game/13-ui-ux.md#screens
- do: The hub: the expedition, quick journeys for the maps reached, Continue a saved journey (the title's Continue and `app/resume.ts`, M3.D1, move here); the title's buttons lead
  here.
- done when: e2e starts each kind and resumes a saved one on every screen.

### M4.D3 · The profile keeps what a map gave
- lane: D · size: S · needs: M4.D1, M4.A3, M4.A5
- touches: packages/host/src/**, apps/client/src/app/resume.ts, apps/client/src/game/journey.ts
- read: docs/systems/host.md · docs/systems/expedition.md#saved-between-maps
- do: `finishMap` applies the shared rules (from `journey.played`): materials, Archive entries, memories, maps
  reached; `app/resume.ts` calls it at every map's end, the last and a fall too (now only at the rest).
  `buyUpgrade` by M4.A3's rule. A journey begins with the profile's discoveries (debt [M4.D3]).
- done when: Tests for each op and each refusal; materials survive a failed journey; a site once found gives its
  lens once.

### M4.D4 · The driver's walks hold on every device
- lane: D · size: S · needs: M4.G0
- touches: e2e/fixtures/driver.ts, e2e/specs/sites.spec.ts, e2e/specs/input.spec.ts, e2e/specs/skills.spec.ts
- read: docs/systems/testing.md · docs/project/debt.md
- do: `sites.spec`'s workshop on the desktop now fails alone, 3 runs of 3 (`moveTo(64.5, 131.5)`: 44.9 m short after
  3600 steps; keys steer in eight ways and slide on a wall; the phone's thumb passes). Steer by the route's cells
  or by steps (debt [M4.D4]); `input.spec` on `small` missed once alone (the mouse's walk: 0 m), passed rerun.
- done when: `pnpm e2e sites input --all --workers=1` green three times in a row.

## Gate

### M4.G1 · Gate: a reason to come back
- lane: G · size: S · needs: M4.A2, M4.A4, M4.C1, M4.C2, M4.C3, M4.C5, M4.D2
- touches: docs/project/**, docs/milestones/**
- read: docs/game/16-design-guidance.md#what-we-measure · docs/project/playtest.md
- do: Play two expeditions in a row on a phone: is the second different, does an upgrade feel earned, does the
  colossus feel like a character? Correct M5's cards.
- done when: Players want a third, or the cards that get there are written.
