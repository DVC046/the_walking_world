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
  happens): move, the blade, dash, the mark, the colossus's answer, leaving the Wake, recall, the Resonator. Shown
  once per profile, skippable, never during a warning.
- done when: A scripted first journey sees each lesson once in order; none overlaps a warning; equal hashes.

### M5.A2 · Balance
- lane: A · size: M · needs: M5.G0
- touches: packages/game-data/data/**
- read: docs/game/16-design-guidance.md · docs/systems/testing.md
- do: Move the numbers in data with `pnpm balance`: clear rates per map and profile, time per map, the colossus's
  lowest vitality, marks per minute, quiet share; costs so a first expedition buys Stone Knuckles. Record each change
  and why in docs/project/playtest.md. The combat constants still in code (`HIT_KNOCKBACK`, `SPIT_RADIUS`, `PROJECTILE_RADIUS`, `MAUL_RADIUS`,
  docs/systems/combat.md) move into the attack schema and data where balance needs them per attack (M1.A1).
  From M1.D1 (systems/scripted.md#pnpm-balance): the careless player who leaves the legs to the Ravagers still completes
  the causeway 94 % (least vitality 26 %, about 30 s later): decide what ignoring the legs should cost; the guardian marks
  2.6 a minute over a whole map, quiet included (the aim: 3 in a fight).
- done when: The guidance's aims are met by the scripted players over 200 seeds, and the golden runs are re-pinned.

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
- touches: assets/**, apps/client/src/rendering/palette.ts
- read: docs/game/11-art-direction.md · docs/project/playtest.md
- do: A pass over every asset and map with the playtests' notes: silhouettes that did not read, colours that fought
  the warnings, variants for repetition; the palette tuned for phones outdoors.
- done when: Sheets of every asset and the three maps looked at; playtest notes on looks closed or carded.

## Lane C

### M5.C1 · Sound in the game
- lane: C · size: M · needs: M5.B1
- touches: apps/client/src/audio/**
- read: docs/architecture/technical-design.md#audio · docs/game/12-audio.md#rules
- do: The Web Audio synthesiser playing recipes; buses (music, effects, colossus); positions by distance from the
  Wayfarer; music by moment and band; nothing before the first touch; mute at once.
- done when: Every event with a cue sounds; a hidden tab silences; frame time unchanged within 0.5 ms.

### M5.C2 · Settings and accessibility
- lane: C · size: M · needs: M5.G0
- touches: apps/client/src/ui/screens/Settings.tsx, apps/client/src/settings/**
- read: docs/game/13-ui-ux.md#settings · docs/game/14-controls.md#rules
- do: Volumes and mute; stick side; mark by tap or drag; auto-aim strength; screen shake; reduced motion; colour-blind
  telegraph patterns; text size; language; data (export, import, reset with typed confirmation); a quiet notice
  when the profile is not saved or was set aside (`useSaves`, docs/systems/host.md#in-the-client).
- done when: e2e changes each setting and sees its effect after a reload on every screen.

### M5.C3 · The small screen and readability pass
- lane: C · size: S · needs: M5.C2
- touches: apps/client/src/ui/**
- read: docs/game/13-ui-ux.md#rules · docs/game/11-art-direction.md#readability-on-a-phone
- do: Every screen at 360×640 and 390×844, sideways and with large text: touch targets, overlaps, contrast; focus
  rings for keyboard; a screen reader's labels on menus. The boon choice (M4.C1, `e2e-boons-*`): in a row of cards (sideways,
  tablet, desktop) the rank chip wraps under the card's head (kit `.ww-card-head`), so the cards stand taller; on the small
  phone in the pseudo-locale the panel scrolls.
- done when: e2e screenshots of every screen at every size and large text are looked at; no target under 44 px.

## Lane D

### M5.D1 · Offline: an installable web app
- lane: D · size: M · needs: M5.G0
- touches: apps/client/vite.config.ts, apps/client/public/manifest.webmanifest, apps/client/src/platform/sw.ts
- read: docs/architecture/technical-design.md#platforms · docs/adr/0009-browser-first-then-android-then-desktop.md
- do: A service worker caching the build and its assets by version; install prompts where browsers offer them; an
  update when a new version is ready at a safe moment (the title).
- done when: e2e loads once, goes offline and plays a quick journey; an update never interrupts a map.

### M5.D2 · Fast on mid phones
- lane: D · size: M · needs: M5.G0
- touches: apps/client/src/**, apps/client/vite.config.ts
- read: docs/systems/client.md · docs/systems/simulation.md
- do: Measure the first load (download budget), the title's time to interactive and the boss's frame time on the
  reference phone; fix the worst; budgets as tests.
- done when: First load under its budget, 60 fps at the causeway, 33 ms worst at the boss on the reference phone.

### M5.D3 · Playtest metrics, opt-in
- lane: D · size: S · needs: M5.G0
- touches: apps/client/src/platform/metrics.ts, apps/client/src/ui/screens/Settings.tsx
- read: docs/architecture/technical-design.md#privacy · docs/game/16-design-guidance.md#what-we-measure
- do: Off by default; when on and `VITE_METRICS_URL` is set, anonymous summaries per map (a random id, the measures of
  the guidance); the list of what is sent in Settings.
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

## Gate

### M5.G1 · Gate: the MVP
- lane: G · size: S · needs: M5.A1, M5.A2, M5.B2, M5.C1, M5.C3, M5.D2, M5.D3, M5.D4, M5.D5
- touches: docs/project/**, docs/milestones/**
- read: docs/game/15-scope.md · docs/roadmap-full.md
- do: `pnpm check`, `pnpm e2e --all`, the MVP list line by line; the deploy to the real host. A closed circle of 20 to
  50 people for two weeks; the metrics against their aims; the open debt decided. With the director: what follows,
  from docs/roadmap-full.md.
- done when: The director says it ships. **Chained work stops here.**
