---
name: feature
description: Full-stack checklist for building a The Walking World feature or mechanic — schema, content data, assets, simulation, host seam, client (rendering, input on every device, UI through the kit and text keys), tests at each layer, docs. Use when implementing any gameplay feature or system from a task card ("add the siege", "build the boon choice", "save the journey between maps").
---

# Building a feature, full stack

Claim its card first (`/pickup`). The layers, in order where they apply:

1. **Schema** — `packages/shared/src/schemas/<shape>.ts` (Zod; types are `z.infer`); export it from
   `schemas/index.ts`; a new content kind is one entry in `tools/validation/src/kinds.ts`. `pnpm gen`.
2. **Content** — `packages/game-data/data/<kind>/<id>.json` with `"$schema"`; tuning numbers live
   here, not in systems. Player text: keys in `locales/en/*.json`. `pnpm content:validate`.
3. **Assets** — simple low-poly via `/asset`, on the contract of their Compendium entry.
4. **Simulation** — `packages/worldgen` for the map, `packages/game-core` for play: a system in the ordered
   list in `step.ts`, events out (never UI calls), named states for clips. Randomness from named
   `Rng` forks; no content id in the code (match kinds, tags, families).
5. **Host seam** — ops carry ids and run summaries; amounts come from shared rules; a profile change is a new
   version with its migration and test; never a silent reset.
6. **Client** — rendering reads the world (refs, `useFrame`), UI from the kit and tokens, every string through
   `t()`, input by touch and by mouse and keyboard, all four layouts.
7. **Tests** at each layer: rules and invariants (fast), the scripted player for mechanics (slow),
   the host's ops with old and broken profiles, the area's e2e spec and screenshots for visible parts.
8. **Docs** — `/wrap-up`.

## Definition of done

Works end to end in the running game · data-driven · deterministic (seed + log → the same hash) ·
by touch and by mouse and keyboard, on phone and desktop · tests green · docs and briefs current · pushed and recorded (`pnpm work done`).

## Pitfalls

- A file approaching 800 lines: split by responsibility now.
- A hub file (`step.ts`, `session.ts`, `schemas/index.ts`, locale files): additive edits only,
  right after a fresh read; push soon after so others rebase onto it early.
- Never `Math.random`, DOM or three in packages; never a literal string in JSX.
