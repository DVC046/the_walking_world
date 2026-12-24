# 0024 · An isometric follow camera with three compositions

- Status: accepted (2026-12-24) · Supersedes: — · Superseded by: —

## Context

The concept asks for an isometric, slightly elevated view where the player stays readable and the colossus looks enormous,
with three compositions (combat, exploration, a short colossus moment) and no frequent cinematics.

## Decision

One perspective camera with a narrow lens at a fixed yaw and pitch (about 50° down), following the Wayfarer with the colossus
kept in frame when it is near. **Combat** holds the Wayfarer prominent; **exploration** pulls back by a third outside the Wake
when nothing threatens; a **colossus moment** (up to 1.5 s) frames the colossus for Groundbreaker, a boss's entry or the gate,
only when no attack warns at the Wayfarer. The framing per screen class is a table.

## Consequences

- The fixed yaw makes the stick and the world agree: up on the stick is always north-west on screen.
- The camera never rotates on its own; reduced motion turns the moments into cuts.
- Combat readability is tested with screenshots on the upright phone.
