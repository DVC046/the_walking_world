# The camera

The isometric follow camera (ADR 0024; the look: docs/game/11-art-direction.md#camera-and-light), `apps/client/src/rendering/camera/`.

## The numbers and the motion

`framing.ts` holds the numbers: pitch 50°, yaw 225° (screen-up is world +X +Z: the route runs up the screen), fov 30°;
the frames as ground to hold round the aim (`wake` 16 × 24 m, `explore` 13 × 19, `boss` 24 × 34; width × depth), the play
area and the Wayfarer's place per layout (slightly below centre, right of it when docked), and the share of each frame a
layout holds (the upright phone 0.65, the sideways phone 0.7: the Wayfarer reads, about 45 and 30 px tall). `frameFor`
picks the frame by the simulation's band (`wake` inside the Wake, `explore` out of it, `boss` while a boss is on the field,
M3.C2; `cameraHooks.boss` forces it). The aim leans toward a colossus within 30 m by 0.3 of the way, at most 5 m.

`rig.ts` eases the aim (rate 6/s) and the frame's distance (2.5/s), holds a colossus moment (`startMoment`, at most 1.5 s,
refused or ended while something warns at the Wayfarer), holds points it is shown beside the Wayfarer (`Focus.show`: the
aim to the middle of the box round them all, the `boss` frame, M5.C4: never so far that the Wayfarer comes nearer the
window's bottom than `KEEP_LOW` (0.2 of it below the centre: the stick and the skill buttons), its top than `KEEP_HIGH`
(0.3) or a side than `KEEP_SIDE` (0.3), `keepInView`), is carried along a recall's flight step for step (`Focus.glide`: the
Wayfarer's motion added to the aim, only the lean eased), and with reduced motion cuts instead of easing frames and
moments. `FollowCamera.tsx` applies it each frame and, in development, notes in `stats.ts` where the Wayfarer and the last
slam fall on screen (`window.__game.camera.stats()`; `.boss(true)` the boss frame's hook).

## What the play screen tells it (M2.C2)

`Play.tsx` builds the `Focus` each frame from the session: the frame by `world.wake.band`, and from `cues.ts`:

- `threatened`: an attack still warning whose shape holds the Wayfarer (padded 0.6 m); no moment then.
- `SlamCue`: from a `slam` support's wind-up (`support_charged`, by its action's kind, never its id) until 0.6 s after its
  blow, the strike and the ground point behind the colossus's fists (5 m ahead of its body, 6 m up, down the line of
  sight) are shown beside the Wayfarer: the Mark's answer, often up the screen from a fight behind the giant, comes into
  the frame by the framing, so a fight's warnings never refuse it.
- `bossFocus` (M3.C2, boss-screen.md#the-camera): while a boss is on the field, the `boss` frame, and the boss and the
  colossus within 14 m of the Wayfarer shown beside it, unless a slam's points are.
- `siegeFocus` (M5.C4, `game/colossus/sight.ts`): while the siege works, the rocks within `SIEGE_REACH` (24 m) of the
  Wayfarer shown beside it (the `boss` frame), unless a slam's or a boss's points are.
- `glide`: while the session draws a recall's flight (`session.flight`, wake-screen.md).

## The arrival

A journey's map opens on the colossus's face (`arrival.ts`): low before it as the loading screen lifts, held 0.8 s, then round
its shoulder and up to the play view by 3.4 s. The simulation runs on (the start is safe, 07-fairness.md); the Wayfarer's first
step or a warning sends the camera home five times as fast. Never with reduced motion, in a replay or on a development
link (`&arrive` asks for it there).

## Out of the way

Where the colossus stands before the Wayfarer, a boss on the field or the siege's rocks (`game/colossus/sight.ts`
`sightsBeyond`, by rank and stage; M5.C4), a round window opens through it about that place (`camera/window.ts`: three
uniforms, the cut in the body's material): the stone ends in a ragged edge with a thin line of the core's light, what is seen edge-on is cut further out (no crescent of a limb left hanging), legs thin away below 3.5 m, what stands up to 1.6 m
behind the place goes too (no cave of the far flank), the rest stays whole, nothing is
transparent, so no pipeline is built when it opens. Its shadow stays whole. `camera/silhouette.ts`: the Wayfarer (the
core's colour) and every Hollow (theirs) show as their own shape wherever anything opaque still hides them: the same bodies
drawn once more with a `greater` depth test, one batch a kind. The Hollow's fade out about the Wayfarer's place on the screen
(`clearOfWayfarer`): the window keeps that round open, and what stood behind the Wayfarer was drawn over it.

## Tests

`arrival.test.ts`, `rig.test.ts` (the frames, the holds, the lean, the easing, moments and shown points, the keep shares, the glide),
`cues.test.ts`, `game/colossus/sight.test.ts`; e2e `camera`
(`pnpm e2e camera --all`): a walk from the Wake to 40 m ahead and back with the Wayfarer on screen throughout, the frame by
the band, the boss hook, the slam's strike and fists on screen; screenshots `camera-wake`, `-explore`, `-behind`, `-boss`,
`-slam`.
