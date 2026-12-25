# The expedition

`packages/game-core/src/journey/` (M3.A5): a quick journey or an expedition (`journeys/*.json`) played map by map. The
design: docs/game/10-journey.md#sessions, #between-maps; the save: ADR 0025.

- **The state** (`JourneyState`, `startJourney(def, seed, start)`): the maps in order, the journey's seed, who walks it,
  the next map's index, what the next map starts with (`carry`), the maps played with their summaries, the materials
  (by id, summed), the memories, and its `end`. Plain data that changes only between maps, so a save is this state
  as it is (M3.D1); every function returns a new state.
- **Seeds:** map `i` plays on `mapSeed(seed, i)` (`<seed>/map:<i>`), its layout (worldgen's `assembleMap`) and its run
  alike: the same seed gives the same maps; a map's seed does not shift when another changes.
- **The next map** (`mapOptions(state, content, { maps, modules })`): the map built by its seed with its script and
  `journeyStart(state)`: the Wayfarer and the colossus, boons and upgrades held, the colossus's vitality carried, the
  discoveries found before (the profile's, then this journey's). Every map starts the Wayfarer whole and the zones
  mended. Problems (a map worldgen cannot build or check) come back instead of a world.
- **A map's end** (`finishMap(state, mapResult(world))`): materials, memories and discoveries are kept however it ended.
  Completed: the next map, with the vitality left plus `REST_RECOVERY` (30 %) of the whole, never past it; after the last
  the journey ends **completed**. Fallen: it ends **fallen** (`fell` the map's). A map left from the pause
  (`mapResult` of a world not ended: the counts so far, outcome `left`) ends it **left**; `leaveJourney` leaves between
  maps. Fragments are counted, not carried (the Resonator, M4).
- **The summary** (`journeySummary`): maps completed of all, the steps, Hollow defeated, lifts, zones broken, fragments
  summed over the maps, the last vitality, the materials and memories. `hashJourney` fingerprints the state.

**Tests.** `journey/journey.test.ts`: a seed per map in order; one seed builds the same three maps every time, another
others; vitality with 30 % recovered (clamped), boons, upgrades, discoveries carried, the next world with zones whole and
the Wayfarer healed; completed after the last map, fallen, left mid-map and between maps; a quick journey; three maps
played (900 steps each) to equal hashes, each replaying to its own. `journey/expedition.slow.test.ts` (slow tier,
~45 s): on seeds exp-1 and exp-2 the guardian completes the Ashen Marches expedition (a road standing in for the Black
Gate's missing gate module until M3.B2) in about 12 minutes, each map replaying to its hash.
