# Progression

Boons during a journey, the colossus's upgrades between maps. The design: docs/game/09-progression.md; the offer's
rules: ADR 0022.

## The Resonator

`packages/shared/src/rules/offer.ts` (the numbers and the draw, pure) and `packages/game-core/src/boons/` (M4.A1).

- **The bar**: the fragments taken this map (`fragmentsTaken`, exploration.md#pickups) fill it: `RESONATOR_FIRST` (10),
  then `RESONATOR_GROWTH` (6) more each bar (10, 16, 22, …; `resonatorBar(fragments)` gives the bars filled, the one
  filling and its size, for the HUD). The bar starts empty on each map: a journey carries the boons, not the bar.
- **Offers waiting**: one per bar filled and one per shrine's `boon_offer` (`sites.boonOffers`), less those made
  (`resonator.made`). The `resonator` system, last in the step (after `objective`, never once the map has ended), makes
  the next: it draws from the stream `offer:<n>` (n = offers made) and, when the draw has a card, stands it in
  `resonator.offer` and emits `resonator_full` at the Wayfarer (`amount` the cards). An offer with nothing left to give
  counts as made and opens nothing.
- **The pause**: while an offer stands, `step` applies the frame to the input (the buttons held stay true) and takes a
  choice, nothing else: no system runs and `world.step` stands still, so no timer runs on and a log may hold more
  frames than steps. The client need not step while its choice is on screen: one frame carrying `choose` is enough.
- **The choice** is a frame: `choose` 0..2 takes that card if there is one (anything else waits): its boon id is pushed
  on `world.boons` (once per rank: the rank held is how often the id is there) and `boon_chosen` is emitted (`subject`
  the card, `amount` the rank, `ref` the boon). The next frame steps again.

## The offer

`drawOffer(boons, held, structures, rng)`: the candidates are every boon with a rank left whose `needsStructure` stands
(the structures the held upgrades' `structure` effects raise: `standingStructures`), each at its next rank. Among the
sets of as many candidates as can be (up to `OFFER_SIZE`, 3) **no two sharing a tag**, the rules keep, in this order,
those with a **Wayfarer** card, those with a **colossus** card, and, when the build holds fewer than `SMALL_BUILD` (4)
distinct boons, those with a **rank** of a held boon; a rule that no set left can hold gives way. The cards are then
drawn one by one by **rarity weight** (`RARITY_WEIGHTS`: common 6, uncommon 3, rare 1) from those that still complete a
kept set. The same boons, build and stream give the same offer, whatever order the boons come in.

The data's tags make most offers one colossus card and two of the Wayfarer's: every colossus boon and Quick Mark carry
`colossus`.

**Tests** (`boons/offer.test.ts`): the bar's numbers; 10,000 random builds and structures (the game's boons and two that
need a structure) against a brute-force check of every rule (size, tags, ranks, structures, targets, the small build's
rank) and the rare boon drawn far less than a common one; the pause (step, colossus and hash stand still) and the
choice; two bars and a shrine giving three offers; a guardian's log with choices replaying to the same hash. The scripted
players take an offer's first card (`choosing`, scripted.md); the golden runs hold five offers each.

## The effects

Boons and upgrades held change nothing yet: M4.A2 folds their effects into the stats.
