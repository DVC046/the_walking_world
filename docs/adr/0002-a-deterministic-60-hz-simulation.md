# 0002 · A deterministic 60 Hz simulation from a seed

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

Journeys vary by seed, a long expedition must resume after an interruption, fairness rules ("every attack warns") must be
proved over thousands of runs, and a bug should be a file.

## Decision

The game runs in `packages/game-core` as a fixed 60 Hz step over plain state, with no clock: a map's play is (rules
version, content, map seed, starting state, input log). Floats only with `+ − × ÷ sqrt` and our own trigonometry;
randomness only from named `Rng` forks; the client interpolates for drawing and never writes the world.

## Consequences

- A bug is a file: seed, start and log reproduce it exactly, in the browser and in Node.
- Scripted players and slow tests play thousands of journeys (balance, fairness).
- Saves at safe transitions (ADR 0025) are small: the state between maps, not a frame dump.
- Every change that alters a run raises `RULES_VERSION` and re-pins its golden hashes, on purpose.
