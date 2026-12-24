# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M3.A6] `marches_start_a`'s spawn spot at row 14, column 21 lies 13.4 m from the route's start (the GDD's floor is 14 m,
  06-maps.md#assembly); worldgen does not check spawn distances yet. Move the spot or let the check allow the director's
  runtime 14 m from the Wayfarer.
- [M1.C1] `/?play` builds its map with no `encounter`, so no Hollow come there (`apps/client/src/game/sample.ts`): add
  the map def's (`{ ...walkMap, encounter: def.encounter }`; the sample causeway: the first map's) once the Hollow are drawn.
- [M3.D2] 60 Hollow cost about 110 µs a step on the dev desktop (simulation.md#the-cost): some 0.5 ms on a mid phone, the
  whole aim. The parting and the crowding (`hollow/move.ts`, `behave.ts`) are the most; measure on a phone first.
- [M2.C2] The sideways phone (844×390) still holds the whole Wake frame: the Wayfarer stands about 20 px tall there
  (`play-colossus-*-sideways`). Give it a `hold` below 1 like the column's (`rendering/camera/framing.ts`) after M0.G1.
