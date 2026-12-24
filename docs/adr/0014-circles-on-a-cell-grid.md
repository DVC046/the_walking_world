# 0014 · Circles on a cell grid, no physics engine

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The Wayfarer, the Hollow, pickups and the colossus's feet are round enough; cliffs and ruins are cells. Determinism rules out
most physics engines.

## Decision

Every body is a circle; terrain is the map's 1 m cell grid. Movement accelerates toward the input, slides along blocked
cells, never moves more than a fraction of a cell per step. The colossus's feet are moving circles that push, never trap.
Contacts go through a spatial hash in stable order. Knockback is a velocity, not a simulation of mass.

## Consequences

- Cheap and deterministic for a hundred Hollow on a phone.
- Narrow passages are designed in cells and checked by radius.
- No ragdolls or destruction; big moments are scripted (the concept's own advice).
