# 0016 · The colossus walks a route; its feet are in the simulation

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

Walking is the colossus's most important animation, its footsteps should touch the world, and the player must never steer it.

## Decision

The colossus follows the map's route polyline at its walking speed, turning at its turn rate. Its gait is a fixed lateral
sequence in the simulation: each foot is planted at a computed place for a share of the cycle, and a **footfall** happens when it
lands. The client plays the walk clip in phase with the simulation and puts each foot where the simulation says. It slows when
the Wayfarer is far, waits at a transition, and stops where the route says.

## Consequences

- Footfalls are rules (damage, knockback, dust) and sound cues at the same step everywhere.
- No foot sliding: the client never invents a foot position.
- No inverse kinematics in the MVP; the ground is flat enough under the route (modules keep it so).
