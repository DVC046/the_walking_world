# 0015 · One modular colossus: a rigid model with zones and sockets

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The concept calls the colossus the most important asset and warns that a giant with complex movement and modular upgrades
becomes expensive. Upgrades must show on its body.

## Decision

The colossus is one model of rigid named nodes (body, head, core, four limbs in segments, the back shrine) with **sockets**
for attachments (back, shoulders, arms, crown, chest) and named clips. Its **zones** (legs, arms, back, core; head and chest
later) are rules in the simulation, drawn by the client on the matching nodes. An upgrade shows as an attachment on its sockets.

## Consequences

- A new upgrade is an attachment model and data, never a new colossus.
- The rework keeps the node names, sockets and clips (docs/game/compendium/colossus.md).
- Damage states are shown by tint, cracks and glow on the zone's nodes, not by new meshes.
