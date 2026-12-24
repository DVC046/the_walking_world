# 0003 · Schemas are the truth, content is data

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

Several people and AI sessions add enemies, boons, upgrades, modules and encounters at once. Hand-registered content and
duplicated types drift; balance needs its numbers in one place.

## Decision

Every kind of content is JSON in `packages/game-data/data/<kind>/`, validated by Zod schemas in
`packages/shared/src/schemas`; the registry and JSON Schemas are generated (`pnpm gen`). Cross-references are checked by
`pnpm content:validate`. Published ids are never renamed or deleted.

## Consequences

- A new enemy, boon or upgrade is a data change with a validator, not a code change (with ADR 0013).
- Change the schema first, then the data; floors such as the warning minimum live in the schema.
- Content reaches the simulation as an argument, so tests use their own small content.
