# 0024 · An isometric follow camera with three compositions

- Status: accepted (2026-12-24), amended 2026-12-24 (M0.C4: the frames as GDD 11 has them, the yaw 225°), 2026-12-25 (M2.C2:
  the Mark's slam held in view by the framing, not a moment) · Supersedes: — ·
  Superseded by: —

## Context

The concept asks for an isometric, slightly elevated view where the player stays readable and the colossus looks enormous,
with three compositions (combat, exploration, a short colossus moment) and no frequent cinematics.

## Decision

One perspective camera with a narrow lens at a fixed yaw (225°: the camera south-west of what it looks at, so the
route, south to north, runs up the screen) and pitch (about 50° down), following the Wayfarer with the colossus
kept in frame when it is near. **The Wake** holds a wider frame with the Wayfarer prominent and the colossus
near; **exploration** comes closer outside the Wake (docs/game/11-art-direction.md#camera-and-light); a **colossus moment** (up to 1.5 s) frames the colossus for Groundbreaker, a boss's entry or the gate,
only when no attack warns at the Wayfarer. The Mark's slam (Groundbreaker, answering in the middle of a fight) is held by
the framing instead: the view pulls back to the boss frame round the Wayfarer, the strike and the fists, and keeps the
Wayfarer in it, so warnings never refuse it. The framing per screen class is a table; what stands between the camera and the
Wayfarer fades (the colossus's parts) and the Wayfarer and the Hollow behind anything are outlined.

## Consequences

- The fixed yaw makes the stick and the world agree: up on the stick is always up the screen, north-east on the map.
- The camera never rotates on its own; reduced motion turns the moments into cuts.
- Combat readability is tested with screenshots on the upright phone.
