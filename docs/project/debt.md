# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M0.B2] `docs/game/compendium/assets.md` (the generated table of built assets) does not exist until the pipeline writes it; the
  Compendium's README links it already.
- [M0.B1] `tools/assetkit` is an empty package; the kit from underkeep is ported by its card.
- [M3.A6] `marches_start_a`'s spawn spot at row 14, column 21 lies 13.4 m from the route's start (the GDD's floor is 14 m,
  06-maps.md#assembly); worldgen does not check spawn distances yet. Move the spot or let the check allow the director's
  runtime 14 m from the Wayfarer.
- [M1.A4] Drift cells (`~`) do not slow the Wayfarer yet (GDD 03 and 06-maps.md say 70 %); no data holds the share.
