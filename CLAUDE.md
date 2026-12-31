# CLAUDE.md — The Walking World

An auto-attack survival and exploration roguelite for the browser, on phones and desktops alike: a small Wayfarer
fights beside the Last Pilgrim, a living colossus walking across a dying world, leaves its protection to explore,
and grows the giant.
TypeScript end to end, built by several people and AI sessions **on `main`**. Every session follows
docs/project/workflow.md and the parallel rules in docs/project/collaboration.md.

@docs/project/status.md
@docs/roadmap.md
@docs/game/00-overview.md

## Picking up work ("continue", "pick up where you can", "next task")

Use the `/pickup` skill. In short:

1. `pnpm sync` (pull --rebase with autostash, install when needed, regenerate); it prints your
   inbox: answer questions for you first (`pnpm work reply`), heed any `⚠`.
2. `pnpm work mine` — finish your own open claims first. Otherwise `pnpm work next`
   (`--lane A|B|C|D` to prefer a lane; `DEV_LANE` in `.env` does it by default).
3. `pnpm work claim <id>` — commits and pushes the claim: that is the lock. Never work on a card
   you have not claimed.
4. Read **only the card's read set** (`pnpm work show <id>`), plan, build in its `touches`.
5. Check each step with `pnpm quick`, commit it as `type(<id>): subject`; `pnpm sync && git push`
   (the hook is the card's full check) at least hourly and before stopping. Then
   `pnpm work done <id> --summary "…"` (≤ 500 characters: it writes the changelog line).
6. Document in the same session (`/wrap-up`): the systems doc; status.md only when the card moves
   the picture. Golden rule 13 covers work outside cards and the tests you run.
7. **One card per context.** `/pickup` runs in a fresh subagent (`context: fork`); the main chat
   never builds a card, it invokes `/pickup` and relays the report. A run past its size ends with a
   `wip(<id>): …, next: …` commit; the next `/pickup` continues the claim.

Committing to `main` is part of this workflow; no other branch is used. Never force-push. Never edit
status into milestone files: it is derived from `work/claims/` and `work/done/`. **What waits on the
director (a test, a phone, a verdict, a host, M1.G1 included) holds no other card back until the MVP**: it
stays open on its gate card and work goes on (collaboration.md#gates). Chained card work stops at M5.G1.

## Golden rules

1. **Content is data.** The Wayfarer, weapons, skills, the colossus, supports, upgrades, boons, Hollow, resources,
   sites, encounters, modules, maps, journeys and later lessons and sounds are JSON in `packages/game-data/data/<kind>/`, validated
   by Zod. The registry is generated (`pnpm gen`, gitignored): nobody registers a file by hand.
2. **Schemas are the source of truth** (`packages/shared/src/schemas`) for content, runs and the profile.
   Change the schema first, then `pnpm gen`. Published ids are never renamed or deleted.
3. **Packages are headless** — no React, DOM or three.js in `packages/*` or `tools/assetkit`.
4. **Determinism** — a fixed 60 Hz step, named `Rng` forks, never `Math.random`; `dsin`/`dcos`/`datan2`.
   A seed and an input log give the same run in the browser, in Node and in a replay. **No content id in
   `game-core` or `worldgen`**: rules match kinds, roles, triggers, zones and primitives (ADR 0013).
5. **One input boundary** — devices → InputState → InputFrame → `step`. Nothing else; the boon choice is a
   frame too.
6. **Local-first** — no server before the MVP; the profile lives behind the host seam (`packages/host`),
   versioned and migrated, never silently reset (ADR 0006, 0023).
7. **Fair by construction** — every attack warns ≥ 30 steps (≥ 60 for big areas), no hit over 35, with its counterplay;
   every map passes reachability and start-safety checks (docs/game/07-fairness.md).
8. **Phone and desktop alike** — every feature works with one thumb at 390×844 and 360×640 and by mouse
   and keyboard, and fits all four layouts. No hover-only, no two-hand gestures.
9. **Assets are simple low-poly from the kit** on a lasting contract; each has its Compendium entry (now,
   redesign, image prompt, 3D prompt). Game code relies only on the contract (ADR 0005).
10. **Every string is a key** — player-visible text only through `t('…')` and `locales/en/*.json`.
11. **Budgets are tests; one fact, one home** — frame cost, downloads, assets, docs; link, don't repeat.
12. **Secrets live only in `.env`** (gitignored). Never print or commit them.
13. **Nothing done goes unnoted** — before a session stops: work → a changelog line (a card's is its
    `pnpm work done --summary`); tests, e2e or playtests run → what you found (playtest.md; playable.md
    when what plays differs; debt.md for what fails). A doc you find behind and can't fix now gets a
    `> ⚠ Stale since <date>: <what is missing>` line; `pnpm sync` shows it until it is filled.

## Commands

| Command | Use |
| ------- | --- |
| `pnpm work` · `next` · `show <id>` · `claim <id>` · `done <id> --summary "…"` · `mine` · `release <id>` | the board |
| `pnpm work ask <name> "…"` · `wait <id> --on <card>` · `reply <note> "…"` · `inbox` · `park <id>` | talk; the same card twice (collaboration.md) |
| `pnpm sync` | update this clone from main (pulls with rebase, regenerates) |
| `pnpm dev` · `dev:phone` | the client on 5530+10·`DEV_SLOT` (no server before the MVP) · on the network, a QR code for a phone |
| `pnpm quick` | after each step: the changed files' Biome, tsc, related tests, content, docs tests; one line |
| `pnpm check:fast` / `pnpm check` | gen --check, tsc, Biome, tests, content / + slow tests: at the major points |
| `pnpm quiet <script> [args]` | any script, output in `.logs/`: one line when green, the first failure when red |
| `pnpm release` · `serve` · `deploy <host>` | checks, a production build with no dev code, `releases/<version>/` · served as a host would · to the host (docs/systems/release.md) |
| `pnpm balance` | the scripted players over 50 seeds of the causeway: a table, the aims (docs/systems/scripted.md) |
| `pnpm -F <pkg> exec vitest run <file>` | iterate on one test file (from PowerShell on Windows) |
| `pnpm gen` · `pnpm content:validate` · `pnpm i18n:report` · `pnpm fix` | regenerate · content · texts · Biome --write |
| `pnpm e2e <area>` | Playwright on the upright phone (`--all`: every screen and WebGL 2; `--browsers`: Firefox, WebKit); `screenshots/` |
| `pnpm assets` · `pnpm asset <id>` · `pnpm rework <id>` · `pnpm ink` | every asset to `.build/assets` + manifest · one review sheet (`--diff`) · an AI draft to its source (ADR 0027) · the brush textures to `public/ink` |

## Where things live

- `packages/shared` schemas, rules, Rng, math, the asset contract · `packages/i18n` messages ·
  `packages/game-data` data, locales · `packages/worldgen` modules → a map · `packages/game-core` the
  simulation · `packages/host` the host seam and the profile.
- `apps/client` (docs/systems/client.md): shell, kit, rendering, input, session, screens.
- `tools/assetkit`, `tools/pipeline`, `assets/` models from code · `tools/validation` gen, validation, repo tests
  (docs/systems/tooling.md) · `tools/work` the board · `tools/scripts` sync, quick, quiet, hooks.
- `e2e/` (docs/systems/testing.md) · `.github/workflows/` CI (run by hand until the MVP gate).
- Docs: `docs/README.md` maps them. Cards: `docs/milestones/`. Lanes: `docs/lanes/`. Design:
  `docs/game/`, assets in `docs/game/compendium/`. Architecture: `docs/architecture/`, `docs/adr/`.

## Verifying visually

e2e screenshots (`screenshots/e2e-*.png`), `/?gallery` (the kit), `?lang=qps` (long text), `?gl=webgl2`
(the fallback), the dev handle `window.__game`.

## Conventions

Strict TS, ESM, `import type`; snake_case content ids; world units (a map cell is 1 u), steps in the
simulation; tests next to code; React presentational; colours only from `ui/kit/tokens.css` and
`rendering/palette.ts`; files under 800 lines. Commits: `type(<card id or area>): subject` (`feat`, `fix`,
`docs`, `refactor`, `test`, `chore`). Dependencies in their own commit. Read narrowly, run narrowly, batch
reads and edits, write each fact once (docs/project/context-budgets.md).

## Skills (`.claude/skills`)

`/pickup` take the next card · `/wrap-up` verify and document · `/feature` full-stack checklist ·
`/content` data and validation · `/asset` make or rework an asset · `/playtest` e2e, screenshots, the
dev handle · `/ui` screens and kit pieces.
