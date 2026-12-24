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

## The repository's own tests

`pnpm -F @ww/validation test`: source rules, context budgets, the cards and ADRs, content and
generated files (docs/systems/tooling.md#repository-rule-tests).

## e2e by area

The `e2e` workspace: Playwright specs in `e2e/specs/<area>.spec.ts`; `pnpm e2e <area>` runs the specs whose file name
matches, on the `phone` project unless a `--project` is named; `--all` runs every project. Three spec files run side
by side on one dev server; a spec that measures time runs with `-j 1`.

| Project | Is | Layout |
| ------- | -- | ------ |
| `phone` | 390 × 844, touch: the reference, the default | `column` |
| `small` | 360 × 640, touch: the smallest supported | `column` |
| `sideways` | 844 × 390, touch | `sideways` |
| `tablet` | 820 × 1180, touch | `wide` |
| `desktop` | 1440 × 900, mouse and keyboard | `docked` |
| `webgl2` | the phone with `gl: 'webgl2'`: every page gets `?gl=webgl2` | `column` |

`playwright.config.ts` starts its own client on a dedicated port (`5535 + 10 × DEV_SLOT`), so a run never meets
`pnpm dev`; `teardown.ts` frees those ports (Windows keeps
pnpm's children). Locally it drives the installed Chrome with its GPU, always headless (`E2E_HEADED=1` to watch); CI
drives Chromium on SwiftShader.

`fixtures/test.ts`: every spec imports `test` from it. It fails any test that logs a page or console error, gives each
spec a `game` and `shot(name)`, which writes `screenshots/e2e-<name>.png` (`-<project>` added off the phone). Specs
today: `smoke` (the title on its layout, the renderer, turning the phone, reduced motion, settings in the
pseudo-locale), `ui-gallery` (every kit piece, nothing wider than the screen, targets ≥ 44 px) and `stage` (the game canvas's
showcase in each frame, within the draw-call budget; it logs the frame time) and `input` (a marker on `/?input` walked by
keys, mouse and touch, skills reaching the frames, a blur letting go; touch through CDP touch events) and `walk` (the GameDriver
walks beside the colossus to the causeway's end, about 2.8 min of steps, and the log replays in Node to the browser's hash).

## The GameDriver

`e2e/fixtures/driver.ts` plays for a spec: `open`, `screen`, `renderer`, `perf` (the game canvas's numbers after n more frames);
`play(sample, seed)` opens `/?play=<sample>&seed=<seed>` once it has stepped, `state()` and `steps(n)` read the session,
`moveTo(x, z, { within, steps })` walks the Wayfarer there by the project's input (the floating stick through CDP touch
events on touch projects, WASD on the desktop; with `steps` it returns still holding, to steer on), `release()`, `log()` (the
input log and the hash, read at one step) and `replayInNode(text)`: `fixtures/replay.ts`, loaded through tsx (the game's
JSON content), replays the log with `run` on the client's own `playSample` and gives the hash. Skills and choices come
with their cards.
It acts only through real pointer and key events of its project and reads only the dev handle; it never calls the game.
Wait on steps or states, never on time.

## The dev handle

`window.__game` in development builds (`apps/client/src/main.tsx`): `platform`, `flow`, `renderer()`, `perf()`, `effects()` (the warnings, arcs and ash drawn), and the session's
`play()` (the world's projection), `log()`, `hash()`, `sessions()`, and the host's `profile()`, `saves()` (docs/systems/client.md#the-dev-handle). Reading only: whatever changes the game goes through the interface.

## CI

`.github/workflows/ci.yml`: `check:fast` and the smoke on every project, run by hand until the MVP gate turns pushes on
(M5.D4). Until then the pre-push hook guards `main`; it runs the same checks for what changed.
