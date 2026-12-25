# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M2.C2] The recall's pull is instant on screen (M2.C1): the Wayfarer and the follow camera jump up to 70 m in a step,
  with a streak and a landing ring drawn over it. The GDD's "short flight" wants the camera eased over the pull (and
  the Wayfarer drawn along the streak, its actor in game/actors.tsx), the simulation unchanged.
- [M4.A5] The sites (M2.A2) take the profile's found discoveries as `start.discovered` and leave `world.sites.found` and
  `memories`, but nothing passes them yet: the client's session starts every run with none known (a once-per-profile
  site gives its lens every time) and the map's summary does not carry what was found. Wire both with the Archive rule.
- [M5.A2] No scripted player recalls (M2.A4): the random one wanders beyond the Wake and never completes; the balance
  table cannot measure "recall used, rarely needed" (16-design-guidance.md). Let the random player recall when lost and
  count `world.recall.count` in its measure.
- [M3.A6] `marches_start_a`'s spawn spot at row 14, column 21 lies 13.4 m from the route's start (the GDD's floor is 14 m,
  06-maps.md#assembly); worldgen does not check spawn distances yet. Move the spot or let the check allow the director's
  runtime 14 m from the Wayfarer.
- [M3.A6] A landmark (`fallen_statue` 3.4 × 3.4 m, `broken_aqueduct` 7 × 2 m) stands on its `L` anchor, an open cell: the
  Wayfarer and the Hollow walk through it. Block its footprint in worldgen (cells round the anchor as ruin), or mark it
  in the modules; the aqueduct's arch (2 m wide between its piers) may stay open.
- [M3.B1] The Ravine's script sends Screamers, which have no model yet: `?play=hollow_ravine` logs "no asset 'screamer' in the
  manifest" and draws none (the e2e of its start uses `&crowd=1` until then).
- [M3.D2] When the first Hollow reach the colossus (step ≈ 260 of `?play&crowd=60`) a frame takes 250–400 ms, and again
  when they first turn on the Wayfarer; it happens with the Hollow and the effects not drawn, so it is the game's own (the
  flow fields' first build in `hollow/behave.ts` is likely). `combat.spec.ts` measures before it.
- [M3.D2] Draw headroom: 60 Hollowlings bring the play screen to 125–137 of the 150 draws; a Ravager adds ten (nine parts and
  a shadow). If a full fight passes the budget, merge a kind's parts by slot with a node index (one draw a slot).
- [M2.C2] The Mark often falls behind the colossus (the Hollow come from behind, the camera follows from behind): its
  `slam` clip and glowing fists play at its front, off the top of the phone's screen, so the answer reads by the ring and
  the impact alone. A colossus moment (`CameraRig.startMoment`) on the slam, or the camera's framing, would show it.
- [M3.D2] The Wayfarer's dash ghost turns its materials transparent (`game/actors.tsx`): the first dash builds those
  pipelines mid-fight (a hitch not measured). Warm them when the screen opens, or fade by a node opacity.
- [M3.D2] 60 Hollow cost about 110 µs a step on the dev desktop (simulation.md#the-cost): some 0.5 ms on a mid phone, the
  whole aim. The parting and the crowding (`hollow/move.ts`, `behave.ts`) are the most; measure on a phone first.
- [M2.C2] The sideways phone (844×390) still holds the whole Wake frame: the Wayfarer stands about 20 px tall there
  (`play-colossus-*-sideways`). Give it a `hold` below 1 like the column's (`rendering/camera/framing.ts`) after M0.G1.
- [M2.C3] The sites' models (M2.B1) face +z; the camera looks from the south-west, so a site set at yaw 0 shows its back.
  The workshop's lamp hangs in its doorway and is hidden from behind (`structure/ancient_workshop/sites.test.ts`): turn
  each site with its front to the route, and draw the column of light over its `glow`/`fire` node on top.
- [M3.D2] The e2e frame checks (20 ms mean, `combat.spec.ts`, `play.spec.ts`) fail when the desk is loaded by other work (the
  M0.G1 run: 20–30 ms at 100% CPU, 13–17 ms at rest): they measure the desk, not the game. Read the load first (skip or
  annotate above a threshold), or count the game's own CPU time per frame instead of the wall clock. Under the same
  load a few functional checks miss their window too (`skills.spec` polls past the Mark's wind-up, `fight.spec`'s
  `support_fired` beyond 240 steps on webgl2, `combat.spec` sees 10 of 12 attacks sideways): all pass alone.
