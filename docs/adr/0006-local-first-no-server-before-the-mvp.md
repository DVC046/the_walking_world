# 0006 · Local-first: no server before the MVP

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The concept is single-player and needs no multiplayer. A server costs money, security work and a lane before the fun is
proven.

## Decision

No server and no account before the MVP. The profile (the colossus's development, materials, the Archive, memories, a
journey to resume, settings) lives on the device behind the host seam (`packages/host`, ADR 0023). Cloud saves come after the
MVP with a remote host.

## Consequences

- The MVP is a static site; a release is copying files (M5.D4).
- Export and import of the profile stand in for cloud saves (M4.D1).
- Playtest metrics are opt-in and go to a tiny collector, not a game server (M5.D3).
