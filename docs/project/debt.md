# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M0.C1] The asset sheets' slot colours are a stand-in mixed from the scene palette (`tools/pipeline/src/looks.ts`): when the
  material library exists, export its looks (colour, emissive) and let `loadSheetLooks` read them, so sheets show what the game draws.
- [M3.A6] `marches_start_a`'s spawn spot at row 14, column 21 lies 13.4 m from the route's start (the GDD's floor is 14 m,
  06-maps.md#assembly); worldgen does not check spawn distances yet. Move the spot or let the check allow the director's
  runtime 14 m from the Wayfarer.
- [M1.A4] Drift cells (`~`) do not slow the Wayfarer yet (GDD 03 and 06-maps.md say 70 %); no data holds the share.
