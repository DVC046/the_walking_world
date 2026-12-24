# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M2.C2] ADR 0024 says exploration pulls the camera back by a third; GDD 11, technical-design.md#client and M2.C2 say closer
  outside the Wake. `rendering/camera/framing.ts` follows the GDD (explore 13 × 19 m, wake 16 × 24); M2.C2 amends the ADR
  with a superseding note once the director has seen both (M0.G1).
- [M5.C2] ADR 0010 gives the right mouse button to Arc Burst; docs/game/14-controls.md (and `input/tuning.ts`) give it to
  dash. The input follows the GDD; M5.C2 (the controls settings) settles it with the director and amends the ADR.
- [M3.A6] `marches_start_a`'s spawn spot at row 14, column 21 lies 13.4 m from the route's start (the GDD's floor is 14 m,
  06-maps.md#assembly); worldgen does not check spawn distances yet. Move the spot or let the check allow the director's
  runtime 14 m from the Wayfarer.
- [M2.C2] The camera stands at +X +Z (ADR 0024) and routes run +Z, so the journey walks toward the camera: down-left on
  screen, little ground ahead of the Wayfarer, the colossus behind and above. A yaw of 225° would put north up-right; the
  director decides at M0.G1 (playtest.md CHECK), M2.C2 turns it and amends the ADR if so.
- [M1.A4] Drift cells (`~`) do not slow the Wayfarer yet (GDD 03 and 06-maps.md say 70 %); no data holds the share.
