# 0001 · A web TypeScript stack, not Godot

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The concept recommends Godot with 3D rendering for Android and iOS. The director asked for a browser game first, good on
phones and desktops alike, with Android and desktop (Electron) builds later, and named three of our own web games (Verdant
Crown, Underkeep, EvoBloom) as the model.

## Decision

TypeScript everywhere: React 19 and three.js (React Three Fiber) in the client, headless packages for the rules and the
map, Node for tools and tests. The later shells (Capacitor, Electron) wrap the same web build. A server, when online modes
come (after the MVP), is Node with PostgreSQL.

## Consequences

- One language and one simulation for browser, tests, tools and a later server; ADR 0002 becomes cheap.
- The tooling, the board and the workflow of the earlier projects carry over (ADR 0017, 0020).
- We write our own small simulation, map assembly and asset kit instead of an engine's.
- A walking colossus, a hundred Hollow and effects on a mid phone is the risk the concept names: performance budgets are
  part of the design from M0 (M0.G1, M3.D2, M5.D2).
