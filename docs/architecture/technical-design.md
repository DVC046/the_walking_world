# Technical design

How The Walking World is built. Decisions and their reasons: `docs/adr/`. How each part works in detail, once it
exists: `docs/systems/`. This file is read by section.

## The shape

```text
 apps/client ──── the browser: rendering, input, interface, sound
     │  session (steps the simulation, 60 a second)
     ├── packages/game-core   the simulation: Wayfarer, colossus, Hollow, encounters ┐
     ├── packages/worldgen    a map from modules along a route, by seed          │ headless, deterministic,
     ├── packages/shared      schemas, rules, Rng, math                          │ the same code everywhere
     ├── packages/game-data   content, texts                                     ┘
     └── packages/host        MemoryHost | BrowserHost   → the profile on the device
```

The one idea that carries the rest: **a journey's map is (rules version, content, seed, input log)**. From these the
same code computes the same map, the same Hollow and the same fight in the browser and in Node for tests and tools
(ADR 0002). There is no server before the MVP (ADR 0006): the profile lives on the device behind the host seam, so one
can be added without touching the game.

## Packages

| Package | Holds | May import |
| ------- | ----- | ---------- |
| `shared` | Zod schemas, pure rules, `Rng`, math, canonical JSON, the asset contract | — |
| `i18n` | Messages, plurals, fallback, fonts per script | — |
| `game-data` | `data/<kind>/*.json`, locales, the generated registry | shared, i18n |
| `worldgen` | Modules → a map along a route: placement, doors, the route's path, slots, spawn edges, checks | shared |
| `game-core` | The world, the step, the Wayfarer, the colossus, combat, the Hollow, encounters, scripted players | shared, worldgen |
| `host` | The `Host` interface, `MemoryHost`, `BrowserHost`, the profile and its migrations | shared |

- Packages are headless: no React, DOM, three or `node:fs` (Biome refuses it).
- `worldgen` and `game-core` do not import `game-data`: content reaches them as an argument (`Content`), so tests use
  small content of their own and an old log can be replayed with its own content.
- **No code in the simulation or the generator names a content id** (ADR 0013; a test checks): rules match kinds,
  roles, tags, attack and behaviour primitives, triggers and zones, so a new Hollow, boon or site is data only.
- Each package exports its source; nothing is built in development.

## The simulation

`packages/game-core`, 60 steps a second, no wall clock.

```ts
const map = assembleMap({ map: mapDef, region, modules, seed });    // worldgen
const world = createWorld({ map, content, seed, start });            // start: upgrades, boons carried, the colossus's state
step(world, frame);                                                  // one InputFrame; world.events afterwards
hashWorld(world);                                                    // equal runs have equal hashes
```

- **State:** typed arrays for the Hollow, projectiles and pickups (a map holds up to ~200 things) and small objects for
  the Wayfarer, the colossus and the encounter, in stable order. Systems run in one fixed list in `step.ts`: input →
  Wayfarer movement and skills → the colossus (route, gait, footfalls, supports, structures) → Hollow behaviours →
  movement and collision → attacks and warnings → damage, knockback, zones → pickups, interaction, relics → the Wake
  and distance → the encounter director → the objective → events out.
- **Numbers:** floats with only `+ − × ÷ sqrt` and our own `dsin`, `dcos`, `datan2` (`shared/math`): the same bits in
  every engine. `Math.random`, `Math.sin` and the clock are refused by a test.
- **Randomness** from named forks: `rng.fork('offer')`, `rng.fork('spawn:<phase>:<n>')`, `rng.fork('crit')`. Adding one
  never shifts another.
- **Input:** `InputFrame { x, y: −127..127, ax, ay, buttons }` (a direction, an aim offset in half metres from the
  Wayfarer; buttons dash, burst, mark, interact, recall, pause). The log stores runs of equal frames. The boon choice is a
  frame (`choose: 0..2`) while the offer pauses the steps.
- **Combat:** circles on the grid (ADR 0014). An attack is a state machine `warn → strike → recover` with its shape
  (circle, line, cone, ring) published from the first warning step; damage applies on the strike step to what is inside
  the shape then. Hits on the colossus land on the zone nearest the attacker.
- **The colossus** follows the map's route polyline at its speed, scaled by broken legs and waiting; its feet are
  placed by the gait (four feet, a lateral sequence, `stepLength`), each landing a footfall. Supports are triggered
  state machines with energy, cooldowns and wind-ups (docs/game/04-colossus.md).
- **Events out:** `hit`, `warned`, `struck`, `swung`, `hollow_died`, `wayfarer_hurt`, `wayfarer_fell`,
  `wayfarer_lifted`, `zone_hit`, `zone_broken`, `footfall`, `support_charged`, `support_fired`, `structure_fired`, `mark_placed`, `staggered`, `pickup`,
  `resonator_full`, `boon_chosen`, `site_found`, `relic_delivered`, `wake_left`, `wake_entered`, `recalled`, `phase`,
  `objective`, `map_ended`, `journey_ended`, each with its step and place. Rendering, sound, the HUD and the results read
  events and state; they never write.
- **The cost:** a step of a full boss fight takes under 0.5 ms on a mid phone (measured by M0.A5, kept by M3.D2).

## The map

`packages/worldgen` (ADR 0012, docs/game/06-maps.md). A map definition lists **slots** along the colossus's route
(start, road, narrows, bend, arena, obstacle, end) and **sides** (pockets, clearings, canyons) where sites go. For a seed,
`assembleMap` picks a module of the right role for each slot (`rng.fork('module:<slot>')`), stacks them south to north,
joins their doors, places side modules east or west, and returns:

- the cells (walkable, blocked, water, cliff) as a grid, 1 u per cell;
- **the route** as a polyline through the modules' `S…X` waypoints, with lengths;
- spots: sites, spawn edges per side, the obstacle, the start, the Black Gate;
- checks: every walkable cell reachable from the route, the route clear for the colossus's width, sites reachable, no
  spawn edge within 14 m of the start, the Wake at the start clear (`fairness.ts`, run on thousands of seeds by M3.A6).

## The Wayfarer, the colossus and the Hollow

The data drives them: `wayfarers/`, `weapons/`, `skills/`, `colossi/`, `supports/`, `structures/`, `enemies/` (schemas
in `packages/shared/src/schemas`). Behaviours (`chase`, `swarm`, `keep_distance`, `guard`, `flank`, `burrow`) and attacks
(`bite`, `charge`, `spit`, `leap`, `ring`, `scream`, `maul`) are primitives with parameters; an enemy is a list of them
plus its target rule (Wayfarer, colossus zone, nearest). Boon effects (`wayfarer_stat`, `colossus_stat`, `skill_mod`,
`support_mod`, `dash_trail`, `structure`) are folded into derived stats when a boon or an upgrade changes (ADR 0013).

## The host seam

`packages/host` (ADR 0006, 0023). The client never touches storage directly; it asks a `Host`:

| Op | Carries | Answer |
| -- | ------- | ------ |
| `load` | — | the profile (materials, upgrades, archive, memories, settings, saved journey), migrated |
| `finishMap` | the journey after the map (its summaries, materials, finds) | the new profile, the journey saved or cleared |
| `finishJourney` | the journey's outcome | the new profile, the save cleared |
| `buyUpgrade` | an upgrade id | the new profile, or why not |
| `exportProfile`, `importProfile` | — / a file | a file / the new profile or problems |

- What a map gives is computed by a shared rule from the summary; the host stores, it does not invent.
- `MemoryHost` for tests and `?fresh`; `BrowserHost` keeps the profile in IndexedDB with a localStorage fallback and a
  version number; every version has a migration and a test (M0.D1, M4.D1).
- A **saved journey** (ADR 0025) is the journey id, the next map's index and seed, boons, the colossus's vitality, and
  materials gathered; it is written only at a safe transition.
- Later hosts behind the same interface: a Capacitor host (Android, M6), an Electron host (a file in the user folder,
  M7), a remote host for cloud saves (M9).

## Client

`apps/client`: Vite, React 19, React Three Fiber on `WebGPURenderer` with the WebGL 2 fallback (ADR 0007), zustand.

- **Shell:** the flow store names the screen; the screen class store names the layout (ADR 0008). three.js loads
  lazily with the first canvas.
- **Session** (`game/session.ts`): owns the world, the accumulator and the input log. It steps at 60 Hz; rendering
  interpolates between the last two states. A hidden tab pauses. After a long frame it catches up at most 5 steps and
  then drops time rather than stuttering.
- **Camera:** isometric follow (ADR 0024): it frames the Wayfarer and leans toward the colossus; the frame widens in
  the Wake and for bosses. The colossus's occluding parts fade to show what is behind.
- **Rendering** reads the world by reference in `useFrame`; React state changes only when something is added or
  removed. Instancing for terrain, pickups and Hollow of a kind; one material per slot (TSL), glow slots driven by
  uniforms; telegraphs as decals on the ground.
- **The colossus** is one model with attachments on its sockets; the gait is procedural from the simulation's feet
  (each limb's node aimed at its foot), the sway and breath on top.
- **HUD** reads a small projection of the world written ten times a second and on events, never the world itself.
- **Input** (`input/`): devices → `InputState` → one `InputFrame` per step (docs/game/14-controls.md, ADR 0004, 0010).
- **Text** only through `t()`; colours only from the tokens and `rendering/palette.ts`.

## Platforms

One web build (ADR 0009). `apps/client/src/platform/` is the only place that knows where it runs: `platform.ts` (web,
android, ios, desktop), storage, haptics, share, safe areas, back button, wake lock. Shells come after the MVP and add
native parts behind those functions: **Android** with Capacitor (M6), **desktop** with Electron (M7; its preload sets
`window.walkingWorldDesktop`). The web build is installable as a PWA and plays offline (M5.D1).

Browsers: the last two versions of Chrome, Edge, Safari and Firefox, and Safari on iOS from 17. WebGPU where present,
else WebGL 2. Reference phone for budgets: a mid Android of 2023 (docs/project/playable.md names the one used).

## Assets

`tools/assetkit` (headless geometry from code), `tools/pipeline` (Node: build, sheets, manifest),
`assets/<category>/<id>/asset.ts`. Both are ported from the reference projects and adapted (lane B brief).

- `defineAsset({ id, category, size, slots, nodes, sockets, clips, variants, build })` → a `.glb` of deterministic
  bytes: positions, normals, one primitive per slot, no textures in the simple stage.
- `pnpm assets` builds all into `.build/assets/<id>.<hash>.glb` with `manifest.json`; Vite serves them and the client
  loads by id. Nothing generated is committed.
- `pnpm asset <id>` writes one sheet: game view, front, wireframe, numbers against the budget.
- A **rework** puts a `source/*.glb` beside the spec (Git LFS) and `import:` instead of `build`; the pipeline fits,
  checks and compresses it (meshopt, KTX2). Same id, same contract (ADR 0005, docs/game/compendium/README.md).
- Budgets are tests (`packages/shared/src/rules/assets.ts`).

## Audio

Sound recipes are data (`sounds/*.json`, M5.B1) played by a small Web Audio synthesiser in the client
(`apps/client/src/audio/`), positioned by the world (pan and distance from the Wayfarer, so the colossus's footfalls
fade as they stray), with buses for music, effects and the colossus. Nothing plays before the first touch. A recipe can
be replaced by a recorded file behind the same id.

## Testing

| Tier | What |
| ---- | ---- |
| Unit and rules | Vitest beside the code; invariants and pinned values |
| Determinism | Equal runs, equal hashes; **golden runs** (seed + log → hash) checked in Node and in the browser |
| Generation | Every module valid; slow: thousands of seeds pass the map checks |
| Scripted players | Slow tier: profiles (stays in the Wake, explores, careless) finish maps within expected bands (`pnpm balance`) |
| Fairness | Every attack warns enough; no hit without a seen warning in scripted runs |
| Content and repository | Schemas, references, texts, budgets, cards, ADRs, the Compendium |
| End to end | Playwright per screen: phone, small, sideways, tablet, desktop, and WebGL 2; screenshots |

How each is run: docs/systems/testing.md.

## Release

A static site: the build of `apps/client` with its assets, served from any static host with HTTPS (the director picks
it at M5.D4). `pnpm release` builds, checks and packs a folder with a version; CI runs the checks on every push once the
MVP gate is near. A release never breaks a profile: the host's migrations run first, and a golden run from each previous
rules version still replays with its own content.

## Privacy

No account, no server, no tracking in the MVP. The profile stays on the device; export and import are files the player
holds. Playtest metrics (M5.D3) are opt-in, anonymous (a random id per install), sent only to `VITE_METRICS_URL` when it
is set, and list what they send in Settings.
