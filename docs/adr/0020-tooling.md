# 0020 · Tooling: pnpm, Turborepo, TypeScript 7, Biome

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The tooling must be fast for many small sessions on Windows and macOS alike, and the same as the earlier projects.

## Decision

pnpm workspaces, Turborepo, TypeScript 7 with project references, Biome for lint and format, Vitest, Playwright, Zod.
`pnpm quick` checks what changed; `pnpm check:fast` and `pnpm check` at the major points; `pnpm quiet` keeps output short.

## Consequences

- The same commands as EvoBloom and Underkeep; the board and hooks are ported.
- Node and pnpm versions are pinned (`.nvmrc`, `packageManager`).
