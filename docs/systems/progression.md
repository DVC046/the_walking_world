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
  frames than steps. The client need not step while its choice is on screen: one frame carrying `choose` is enough (the play screen waits so,
  hud.md#the-boon-choice).
- **The choice** is a frame: `choose` 0..2 takes that card if there is one (anything else waits): its boon id is pushed
  on `world.boons` (once per rank: the rank held is how often the id is there) and `boon_chosen` is emitted (`subject`
  the card, `amount` the rank, `ref` the boon). The next frame steps again.

## The offer

`drawOffer(boons, held, structures, rng)`: the candidates are every boon with a rank left whose `needsStructure` stands
(those on the colossus's back, `world.structures`: `standingStructures`), each at its next rank. Among the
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

`packages/game-core/src/boons/effects.ts` (gathering) and `src/stats.ts` (folding), M4.A2. ADR 0013: rules match the
effect's `kind`, never an id.

- **Gathered** (`heldEffects`): the upgrades held, then each boon once at the rank held (`rankHeld`: how often its id is
  in `world.boons`; a later rank's list replaces the earlier, past the last the last stands). A number's effects come to
  (base + Σ `add`) × Π `mul`, in any order; the last `dash_trail` held is the trail. `structure` is the structures'
  (colossus.md#structures).
- **Folded** (`foldStats`) into copies of the content's defs, which the systems read as before: `world.wayfarerDef`,
  `world.colossusDef`, `weapon.def`, `skills.dash|burst|mark`, each support's `def`; `world.stats` holds what no def does
  (`eliteDamage`, `damageTaken`, `trail`). When the world is made and again when a boon is taken (`applyStats`, from the
  choice). Not hashed: they follow from the content and the ids held, which are.
- **`wayfarer_stat`**: `max_health` → `health`, `speed`, `pickup_radius` → `pickupRadius`, `attack_damage`, `attack_range`,
  `crit_chance` (0–1) on the weapon; `attack_speed` is swings a second (×1.15: `every / 1.15` steps, at least 1);
  `elite_damage` multiplies the Wayfarer's blows (blade, Arc Burst, trail) on a body with `priority` above 0 (an elite or
  a boss), `damage_taken` the Hollow's blows on it after the Wake's share (combat.md).
- **`colossus_stat`**: `max_vitality`, `armour` (at most 0.8), `stability`, `recovery`, `core_energy` (its max),
  `energy_regen`, `walk_speed`, `wake_radius` (never past `far`), `zone_integrity` (every zone).
- **`skill_mod`** by slot: `cooldown`; the dash's `distance`; the burst's `radius`, `damage`, `windup`; the mark's
  `response` (both). **`support_mod`** by action kind (`slam`, `pulse`, `sweep`): `cooldown`, `windup` (never below 30
  steps, the warning floor), the slam's and the pulse's `radius` and `damage`, the pulse's `heal`, the sweep's `damage`;
  the mark gathers its group by the folded slam (`markGroupRadius`). A field the action lacks changes nothing.
- **A raised maximum** (health, vitality, energy, stability, a zone) gives its gain at once; a fallen Wayfarer stays down.
  Rests, wind-ups and a dash under way run on.
- **`dash_trail`** (`wayfarer/skills/trail.ts`): a dash lays a line `TRAIL_WIDTH` (1 m) wide from its start to its end
  (`skills.trail`, hashed); from `every` steps after the dash starts it burns every `every` steps until `lasts` steps
  after the dash's end: `hit` on each Hollow it touches (`ref` the boon), never the Wayfarer or the colossus.

**Tests:** `stats.test.ts` one per primitive, the ranks, the order, a boon taken mid-map; `skills/trail.test.ts`;
`boons/effects.test.ts` a row per boon and upgrade of the data, each rank changing what its text says its way.
