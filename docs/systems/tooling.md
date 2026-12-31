# Tooling

The workspace and its commands (docs/adr/0020-tooling.md).

## The workspace

pnpm 12 workspaces: `packages/*`, `apps/*`, `tools/*`, `e2e`. Packages export their source
(`"exports": { ".": "./src/index.ts" }`): nothing is built to run in development. TypeScript 7 with
project references: `pnpm typecheck` is `tsc -b`, each project checked once, its declarations in
`.tsbuild/` (gitignored). A workspace that imports another must list it in `dependencies` **and**
in its `tsconfig.json` `references`, or the type check fails.

Adding a workspace: its folder with `package.json`, `tsconfig.json` (extends
`tsconfig.base.json`), `vitest.config.ts` (re-exports `vitest.shared.ts`) and `src/index.ts`; one
line in the root `tsconfig.json`; `pnpm install`. Every package and app arrives this way.

## Commands

| Command | Does |
| ------- | ---- |
| `pnpm dev` | `pnpm gen`, then the client (Vite); there is no server before the MVP |
| `pnpm dev:phone` | `pnpm gen`, then the client on the network with a QR code of its address and a firewall note (docs/project/setup.md#a-phone) |
| `pnpm gen` | Writes every generated file; `--check` fails on a stale committed one; `--local` writes only gitignored ones (postinstall) |
| `pnpm typecheck` · `pnpm lint` · `pnpm fix` | `tsc -b` · `biome check .` · `biome check --write .` |
| `pnpm test` · `pnpm test:slow` | Vitest through Turborepo (cached per package) · the `*.slow.test.ts` tier, one package at a time |
| `pnpm content:validate` | Schemas, ids, references, text keys, locales |
| `pnpm i18n:report` | Unused keys, missing keys per locale, long translations (a warning) |
| `pnpm check:fast` | gen --check → tsc → Biome → tests → content → the i18n report |
| `pnpm check` | `check:fast`, then the slow tier |
| `pnpm quiet <script> [args]` | Any script with its output in `.logs/<script>.log`: one line when green, the first failure (≤ 60 lines) when red |
| `pnpm quick [files…]` | After a step: the changed files' Biome (written), `tsc -b`, the related Vitest tests per package, content and i18n when touched, the docs tests when a doc changed; one line, the log in `.logs/quick.log` |
| `pnpm e2e <area>` | Playwright specs whose file name matches, on the upright phone; `--all` runs all five screens and WebGL 2 (`tools/scripts/e2e.mjs`, docs/systems/testing.md) |
| `pnpm assets` · `pnpm asset <id>` · `pnpm rework <id>` | Every asset to `.build/assets` and the manifest · one review sheet (docs/systems/assets.md#the-pipeline) · a draft to its source (assets.md#imported-reworks) |
| `pnpm ink` | The Shattered Ink textures, drawn by the seeded brush in the e2e's Chromium, to `apps/client/public/ink/` as WebP; commit them with the recipe (ink.md) |
| `pnpm work …` · `pnpm sync` | The board (docs/project/collaboration.md) |

`pnpm e2e` is not part of `check:fast`: it needs a browser and its own dev server.

## Generated files

`tools/validation/src/generate.ts` lists them. Gitignored, written on install and by `pnpm gen`:
`packages/game-data/src/generated/registry.ts` (typed, one array and one by-id map per kind; each file parsed by its schema at `pnpm gen` and
written as its output, so a page load runs no Zod and a data edit needs `pnpm gen`; a kind with a failing file is parsed
at load instead, M5.D7),
`generated/locales.ts` (the source catalog bundled, other locales as lazy loaders),
`packages/game-data/schemas/*.json` (JSON Schemas for editors). Committed and checked fresh: `docs/adr/README.md` and the Compendium's `docs/game/compendium/assets.md` (every asset
as it builds, through `tools/pipeline`).

## Content kinds

`tools/validation/src/kinds.ts`: one entry per folder under `packages/game-data/data/` (folder,
schema, export names, JSON Schema name, checks beyond the schema). Today `wayfarers`, `weapons`,
`skills`, `colossi`, `supports`, `structures`, `upgrades`, `boons`, `enemies`, `resources`, `discoveries`, `memories`,
`encounters`, `modules` (checked by `moduleProblems`), `maps`, `regions`, `journeys`, `lessons` and `sounds`. `references.ts` checks what one kind names in another (a colossus's supports, an
upgrade's requirements, a map's modules by role in its region, an encounter's enemies). `content.ts` validates every
entry, that ids equal file names, and that every text key a data file names exists in
`locales/en`.

## Repository rule tests

In `tools/validation/src/`, run by `pnpm -F @ww/validation test` (never cached):

| Test | Enforces |
| ---- | -------- |
| `source-rules.test.ts` | No `Math.random` and no DOM globals in `packages/` and `tools/assetkit`; no content id in `game-core` or `worldgen`; no file over 800 lines; no text literals in client `.tsx` |
| `ink.test.ts` | The Shattered Ink textures, the list the client preloads and the sheets' `url()`s are the same set, within their budget; every ink rule sits under `:root[data-ink]` |
| `context-budget.test.ts` | The byte budgets of docs/project/context-budgets.md; `CLAUDE.md` imports exactly the always-loaded docs |
| `docs.test.ts` | Cards well formed, needs known and acyclic, **read sets exist**, records name known cards, MVP milestones before full ones, ADRs on the template |
| `content.test.ts` | Content validates; generated files are current |
| `compendium.test.ts` | Every model the data names (Wayfarer, weapon, colossus, attachments, structures, Hollow, pickups, sites) has a Compendium entry with its facts, now, redesign, image prompt and 3D prompt (≤ 2,000 characters) |

Biome adds the headless rule: `packages/**` and `tools/assetkit/**` may not import React, three or
`node:fs`.

## Hooks and scripts

- `tools/scripts/postinstall.mjs`: sets `core.hooksPath` to `.githooks`, copies `.env.example` to
  `.env` once, runs `pnpm gen --local` (skipped with `EB_SKIP_GEN=1`).
- `.githooks/pre-push` → `tools/scripts/verify-push.mjs`: the card guard, then what the change
  needs (docs only: the docs tests; code: gen, typecheck, lint on changed files, affected tests,
  the rule tests, content, i18n): a card's full check (testing.md#three-tiers). `SKIP_VERIFY=1`
  skips it once.
- `tools/scripts/sync.mjs`: pulls with rebase when `origin` exists, installs when dependencies
  changed, regenerates, prints the inbox. Without a remote it only regenerates.

## Slow commands

The checks do not depend on each other, so run them side by side when you need several (`tsc -b`, Biome, the tests, content).
`pnpm e2e` uses three workers. Slow tests run one package at a time, since they measure and use every core.
