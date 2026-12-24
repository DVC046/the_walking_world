# 0013 · Effects, behaviours and attacks by primitive

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

Many enemies, boons, upgrades and supports will be added by different people. If rules name content ids, every addition is a
code change and balance hides in code.

## Decision

Boons and upgrades carry **effects** (`wayfarer_stat`, `colossus_stat`, `skill_mod`, `support_mod`, `dash_trail`,
`structure`); enemies carry **behaviours** (chase, swarm, keep_distance, guard, flank, burrow) and **attacks** (bite, charge,
spit, leap, ring, scream, maul); supports carry **actions** (slam, pulse, sweep). The simulation matches kinds, roles and
tags; a test refuses a content id in `game-core` or `worldgen`.

## Consequences

- A new enemy or boon is data only, unless it needs a new primitive.
- A new primitive is a schema entry and one system, reviewed with its fairness floor.
