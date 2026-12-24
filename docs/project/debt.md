# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M3.A6] `marches_start_a`'s spawn spot at row 14, column 21 lies 13.4 m from the route's start (the GDD's floor is 14 m,
  06-maps.md#assembly); worldgen does not check spawn distances yet. Move the spot or let the check allow the director's
  runtime 14 m from the Wayfarer.
- [M3.D2] When the first Hollow reach the colossus (step ≈ 260 of `?play&crowd=60`) a frame takes 250–400 ms, and again
  when they first turn on the Wayfarer; it happens with the Hollow and the effects not drawn, so it is the game's own (the
  flow fields' first build in `hollow/behave.ts` is likely). `combat.spec.ts` measures before it.
- [M3.D2] Draw headroom: 60 Hollowlings bring the play screen to 125–137 of the 150 draws; a Ravager adds ten (nine parts and
  a shadow). If a full fight passes the budget, merge a kind's parts by slot with a node index (one draw a slot).
- [M1.A6] The client picks a Hollow's wind and strike clips by the shape its attack shows (`apps/client/src/game/hollow/pose.ts`):
  the bite and the charge are both lines, so a Ravager's charge would play `bite_wind`. Carry the attack's kind on
  `AttackState` (or the warned event) when the charge comes, and pick by it.
- [M1.C3] The ember chevron at the screen's edge for a warning aimed at the Wayfarer that started off screen
  (07-fairness.md#how-danger-shows) is not drawn yet: the HUD's, beside the compass.
- [M3.D2] 60 Hollow cost about 110 µs a step on the dev desktop (simulation.md#the-cost): some 0.5 ms on a mid phone, the
  whole aim. The parting and the crowding (`hollow/move.ts`, `behave.ts`) are the most; measure on a phone first.
- [M2.C2] The sideways phone (844×390) still holds the whole Wake frame: the Wayfarer stands about 20 px tall there
  (`play-colossus-*-sideways`). Give it a `hold` below 1 like the column's (`rendering/camera/framing.ts`) after M0.G1.
