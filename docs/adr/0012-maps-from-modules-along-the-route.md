# 0012 · Maps from hand-made modules along the colossus's route

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The concept recommends authored map modules combined by controlled procedural variation, not an open world, and a route
the colossus follows on its own.

## Decision

A map is a strip of 24 × 24 m **route modules** from south to north, each carrying a piece of the route, with **side
modules** (pockets, clearings, canyons) joined at side doors to hold the discovery sites. A map's data names its route roles,
its sites and their depth; `assembleMap` picks modules by seed, mirrors them, joins doors, and checks reachability, return
times and spawn spots.

## Consequences

- Variety without an open world; every module is reviewed by hand.
- The route is data, so the colossus never needs steering (ADR 0016).
- Fairness is checked by code over thousands of seeds (M3.A6).
