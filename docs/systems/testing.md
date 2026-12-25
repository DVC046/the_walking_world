# Testing

The tiers: docs/architecture/technical-design.md#testing. This is how each is run and written.

## Three tiers

Small checks along a card, full ones at the major points (their cost:
docs/project/context-budgets.md#where-the-tokens-go).

| When | What | How |
| ---- | ---- | --- |
| After each step | the changed files: Biome (written), `tsc -b`, the related Vitest tests per package, content and i18n when touched, the docs tests when a doc changed | `pnpm quick` (one line); one file while iterating: `pnpm -F <pkg> exec vitest run <file>` |
| Building a visible change | the spec of the change, on the upright phone | `pnpm quiet e2e <area> [-g "<test>"]` |
| A card's end | gen, typecheck, Biome, the affected tests, the rule tests, content, i18n | the pre-push hook (`pnpm sync && git push`); input or layout changed: the area `--all`; a mechanic's end: its slow tests |
| The major points: a gate, a change to a foundation many areas stand on (a schema, the step, the map, the host seam, the e2e fixture), before the director plays a build | everything | `pnpm quiet check`, every e2e area `--all` |

A card runs no `check:fast` of its own: the hook runs what its change affects.

## Unit and rules tests

Vitest, tests by the code (`*.test.ts`). `vitest.shared.ts`, every workspace's config: the
fast tier is all but `*.slow.test.ts`; `vitest run --mode slow` runs only those. Off a
terminal the reporter prints dots and failures.

```bash
pnpm test                                               # every workspace (Turborepo caches)
pnpm -F @ww/shared exec vitest run src/rng.test.ts     # one file while iterating
pnpm test:slow                                          # the slow tier, one workspace at a time
```

What simulation tests must show (from M0.A1): **determinism** (the same inputs from the same seed
give the same state hash, twice) and **replay equality** (inputs applied one by one equal the
replayed log), and **golden runs** (map, seed, log → hash). Pinned values change only on purpose, and then
`RULES_VERSION` rises (docs/lanes/A-rules-and-simulation.md).

## The slow tier

`*.slow.test.ts`, at a card's end for its mechanic and at the major points. The longest are fairness over seeds
(M3.A6, docs/game/07-fairness.md), measured on a 12-core desk, both at once:

- `worldgen/src/fairness.slow.test.ts`: 5,000 seeds of each map whose roles all have modules (the Causeway, the
  Ravine; the Black Gate once its gate module exists) pass every map check, ≤ 1 % after a retry: ≈ 4 min.
- `game-core/src/fairness*.slow.test.ts`, six shards of `fairness.fixtures.ts` that Vitest runs on six cores: the
  colossus's feet on its walked path over the same 5,000 seeds of all three maps (the Black Gate with a road for its
  gate), and 500 scripted runs (the guardian, follower and careless players to the colossus's end, the random one
  for two minutes) with no hit without its warning, no Hollow entering within 14 m, nobody inside a wall or lost
  while following, the colossus never blocked: ≈ 6 min.

## The repository's own tests

`pnpm -F @ww/validation test`: source rules, context budgets, the cards and ADRs, content and
generated files (docs/systems/tooling.md#repository-rule-tests).

## e2e by area

The `e2e` workspace: Playwright specs in `e2e/specs/<area>.spec.ts`; `pnpm e2e <area>` runs the specs whose file name
matches, on the `phone` project unless a `--project` is named; `--all` runs the six screen projects, `--browsers` the
other engines (both: all eight). Three spec files run side by side on one dev server; a spec that measures time runs
with `-j 1`, and so does `offline` on more than one project (its update rewrites the one build's `sw.js`).

| Project | Is | Layout |
| ------- | -- | ------ |
| `phone` | 390 × 844, touch: the reference, the default | `column` |
| `small` | 360 × 640, touch: the smallest supported | `column` |
| `sideways` | 844 × 390, touch | `sideways` |
| `tablet` | 820 × 1180, touch | `wide` |
| `desktop` | 1440 × 900, mouse and keyboard | `docked` |
| `webgl2` | the phone with `gl: 'webgl2'`: every page gets `?gl=webgl2` | `column` |
| `firefox` · `webkit` | Playwright's Firefox and WebKit (Safari's engine) on WebGL 2, 390 × 844 by mouse and keys (Firefox has no `isMobile`; the driver's touch is Chrome's protocol); one spec at a time each | `column` |

`playwright.config.ts` starts its own client on a dedicated port (`5535 + 10 × DEV_SLOT`), so a run never meets
`pnpm dev`; `offline`, `load`, `perf` preview a build (`fixtures/build.ts`; performance.md);
`teardown.ts` frees the ports. Locally: the installed Chrome with its GPU, headless (`E2E_HEADED=1` to watch); CI: Chromium
on SwiftShader. Firefox and WebKit reject the loads a page leaves under way: off Chrome the driver's `open` waits for the
page's requests to settle first, and `fixtures/test.ts` does not count what the old page logs while it is torn down.

`fixtures/desk.ts`: a frame check (`expectFrames`) reads the desk's CPU over its window; a miss on a desk ≥ 60 % busy is noted (`load`), not failed.

`fixtures/test.ts`: every spec imports its `test`, which fails on a page or console error, gives each
spec a `game` and `shot(name)`, which writes `screenshots/e2e-<name>.png` (`-<project>` elsewhere). Specs: `smoke` (the title on its layout, the renderer, turning the phone, reduced motion, settings in the
pseudo-locale), `ui-gallery` (every kit piece within the screen, targets ≥ 44 px), `readability` (13-ui-ux.md#rules) and `stage` (the game canvas's
showcase in each frame, within the draw-call budget; it logs the frame time) and `input` (a marker on `/?input` walked by
keys, mouse and touch, skills reaching the frames, a blur letting go; touch through CDP touch events) and `walk` (the GameDriver
walks beside the colossus to the causeway's end and the log replays in Node to the browser's hash) and
`fight` (a group sent by the dev panel, the Mark on it, `support_fired`, the run and its cheat replayed in Node to the same
hash; `fight-shapes` per project) and `wake` (the bands, the ring, the route, the recall held and by R: wake-screen.md), `camera` (the frames, the Wayfarer kept on screen, the slam in view: camera.md), `sites` (the shrine found by
Interact, its card, the workshop's pickups: sites-screen.md), `explore` (on the Ravine's fixed layout, god mode and a crowd: the
Wake left, the hidden workshop found, its Crystal Lens carried home by one recall and delivered; its Hollow Stalker roused
beyond the Wake, giving up in it and roused again out there; both replayed in Node: exploration.md), `replay` (a seeded run with a cheat saved from the pause menu, replayed in Node and by `?replay=` to its hash: below), `boons` (hud.md#the-boon-choice), `lessons`.

## The GameDriver

`e2e/fixtures/driver.ts` plays for a spec: `open`, `screen`, `renderer`, `perf` (the canvas's numbers after n more frames);
`play(sample, seed, layout = 'fixed', crowd?, offers = 'first')` opens `/?play=<sample>&seed=<seed>&layout=<layout>` (`&crowd=<n>` with one; `&boons=first` unless `offers` is `shown`) once it has stepped (a map's fixed layout unless `seeded` is asked), `state()` and `steps(n)` read the session (`steps` stops at the map's end),
`moveTo(x, z, { within, steps })` walks the Wayfarer there by the project's input (the stick by CDP touch events, WASD on the
desktop), holding the line from its start 1.5 m ahead (keys drift),
round a wall by the way finder after a 120-step stall (with `steps` it returns still holding, never going
round), pressed afresh after a boon offer (the HUD lets go then) or when, held, it stood still (M5.A5); `moveTo(site)` (a discovery's id
or a site of `state()`) walks the corners of a way round the map's walls (`fixtures/path.ts`: breadth-first over the cells
of the map the same query builds in Node, a cell of clearance kept) until the Interact button offers it, finding
the way again when a leg does not arrive in twice its time; `interact(until = 'site_found')` and
`recall()` hold the button as the project does (a thumb on touch, F or R on the desktop) until the event (`pickup`
for a relic, `recalled`); `god(on)` flips the dev panel's god mode (recorded as a cheat). `release()`, `log()` (the
input log, the hash and the dev panel's `cheats`, read at one step) and `replayInNode(text, cheats?)`: `fixtures/replay.ts`,
loaded through tsx (the game's JSON content), replays the log with `run` on the client's own `playSample` (with the
cheats at their steps when given) and gives the hash; `replayFileInNode(text)` plays a saved replay file there. `mark()` presses the Mark as the project does (a tap; by mouse, arm then the button) until `mark_placed`;
`waitFor(event, steps = 600)` waits for that event or throws. The dev panel, recorded as cheats, each once in effect:
`spawn(kind)` (a group of that enemy), `away(50 | 75)` (the Wayfarer that far from the colossus), `cheat(kind)`
(`energy`, `drain`, `fall`, `low`, `arrive`, `resonate`, `slay`: dev/cheats.ts), `phase(n)`, `visit(discovery)` (within its reach).
It acts only by its project's real pointer and key events and reads only the dev handle, never calling the game.
Wait on steps or states, never on time.

## The dev handle

`window.__game` in development builds (`apps/client/src/main.tsx`): `platform`, `flow`, `renderer()`, `perf()`, `effects()` (the warnings, arcs and ash drawn), `music()`, `audio()`, and the session's
`play()` (the world's projection), `log()`, `hash()`, `sessions()`, the host's `profile()`, `saves()`, `lessons()` (docs/systems/client.md#the-dev-handle), and
`dev`: `cheats()` (the dev panel's script, `c1 …`), `seen()` (events so far by type), `god()`, `shapes()`. Reading
only: whatever changes the game goes through the interface, the dev panel's buttons included.

## The dev panel

Development builds only (card M1.D2, `apps/client/src/dev/`): the play screen loads it lazily behind
`import.meta.env.DEV`, so a production build holds none of its code (only its `ui.dev.*` strings, in the
catalogue like the gallery's). A **Dev** button at the left edge opens it: god mode (the Wayfarer's mercy held and
both refilled each step), show shapes (the bodies' circles and the attacks' shapes while they warn, drawn over the
scene), fill or empty core energy, a fall (the Wayfarer at no health: lifted if the core can pay, else the
map is lost), low (20 % health), spawn a group (six of any kind the map's encounter names, on any edge, as its cap allows),
skip to a phase (its groups due at once; the colossus keeps its place), away from the colossus (the Wayfarer set down
50 or 75 m from it, ahead first then round it, on the first place it could land: the far and lost bands without the
walk), arrive (the colossus at its route's end and the Wayfarer 6 m from it: the map completed
but a boss's, for the rest between maps), fill the Resonator. Each cheat goes through `Cheats`
(`dev/cheats.ts`), which sits between the input and the session: it takes effect before the next step and is
recorded with that step (`c1 120:spawn:0:6,…`), so a run that used one replays with its script (`playWithCheats`)
in Node to the same hash. The same layer counts the events of every step for `waitFor`. Shapes are drawing only and
not recorded. A cheat's events (a group's `hollow_spawned`) are cleared, unseen, by the next step.

## Replays

Development builds only (card M2.D1, `apps/client/src/dev/replay/`). The pause menu's **Save a replay** downloads
`replay-<map>-<seed>-<step>.json`: `{ format: 'ww-replay/1', rules, map, seed, layout, crowd, lessons, steps, hash, log, cheats }`
(`replay.ts`; the map is the `?play` sample, the layout `seeded` or `fixed`, the log `encodeLog`'s text, the cheats the
dev panel's script). `decodeReplay` refuses another format, another `RULES_VERSION` (another game), a log of other
steps or a script it cannot read. `/?replay=<url>` fetches one from the dev server (a file under `apps/client/public/`,
or Vite's `/@fs/<absolute path>`) and plays it on the play screen at four steps per step (`REPLAY_SPEED`), the log's
frames and the cheats at their steps in place of the input, stopping at its last step with its hash; a file that
cannot be played shows why. `playReplay` plays one headless (Node: `e2e/fixtures/replay.ts` `replayFile`). A bug
report carrying the replay waits for one (debt.md).

## CI

`.github/workflows/ci.yml`: `check:fast` and the smoke on every project, by hand until M5.G1 turns pushes
on; the pre-push hook guards `main` with the same checks for what changed. Release: release.md#ci.
