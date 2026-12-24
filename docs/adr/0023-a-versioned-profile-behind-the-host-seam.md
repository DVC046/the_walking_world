# 0023 · A versioned profile on the device behind the host seam

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

Without a server (ADR 0006), the profile is the player's whole history. Browsers can clear storage; later shells and a server
will keep it elsewhere.

## Decision

The profile is one schema with a version number; every version has a migration and a test. The client reaches it only
through the `Host` interface: `MemoryHost` for tests, `BrowserHost` (IndexedDB with a localStorage fallback) now, Capacitor,
Electron and remote hosts later. Export and import are files.

## Consequences

- Saves survive updates; a broken save is reported and kept aside, never silently reset.
- A cloud save later is a new host, not a new game.
