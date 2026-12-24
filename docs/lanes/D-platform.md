# Lane D · Platform

What carries the game and the team: `packages/host` (the profile behind the host seam), `apps/client/src/platform/`,
the tools (`tools/work`, `tools/scripts`, `tools/validation`), e2e fixtures and the GameDriver, CI, release, offline,
speed, and later the Android and desktop shells.

**Owns:** `packages/host/**`, `packages/shared/src/schemas/profile.ts`, `apps/client/src/platform/**`, `tools/work/**`,
`tools/scripts/**`, `tools/validation/**` (with A for kinds), `e2e/fixtures/**`, `.github/**`, `.githooks/**`,
`.claude/**`, `docs/project/**`.

**Golden rules that bite here:** local-first: no server before the MVP; the profile is versioned and migrated, never
silently reset (ADR 0006, 0023); a saved journey is written only at a safe transition (ADR 0025). Secrets live only in
`.env`. Budgets are tests (frame cost, downloads, docs). The board's rules (claims as locks, status derived, never
force-push) are ADR 0017; tools change carefully: every session depends on them.

**Verify:** the tool's own tests; `pnpm e2e --all` when a fixture changes; for the profile, a migrated old profile and
a corrupt one in tests.

**Models to look at** (read, never edit): `evobloom/packages/host` and `underkeep/packages/host` for the seam and
migrations, `underkeep/e2e/fixtures` for the GameDriver, `verdant_crown` for PWA and release.

**Docs you keep:** `docs/systems/host.md`, `release.md`, `testing.md`, `tooling.md`; `docs/project/*` for process
changes.

**Talks to:** A through the map summary and the rules of what a map gives · C through the host and the platform
functions · everyone through the board.
