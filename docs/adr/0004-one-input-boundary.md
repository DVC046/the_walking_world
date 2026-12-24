# 0004 · One input boundary

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

Touch, mouse, keyboard and later gamepads must drive the same Wayfarer; replays and scripted players must drive it too.

## Decision

Devices → `InputState` → one `InputFrame` per step → `step`. Nothing else reaches the simulation. The frame is a move
direction with a strength, an aim offset, and buttons (dash, burst, mark, interact, recall, pause); a boon choice is a frame too.

## Consequences

- A replay, a test driver and a scripted player are just sources of frames.
- A gamepad (M7) is an adapter, never a rule change.
- Feel lives in the adapters (dead zones, auto-aim for the mark), not in the rules.
