# The expedition

`packages/game-core/src/journey/` (M3.A5): a quick journey or an expedition (`journeys/*.json`) played map by map. The
design: docs/game/10-journey.md#sessions, #between-maps; the save: ADR 0025.

- **The state** (`JourneyState`, `startJourney(def, seed, start)`): the maps in order, the journey's seed, who walks it,
  the next map's index, what the next map starts with (`carry`), the maps played with their summaries, the materials
  (by id, summed), the memories, and its `end`. Plain data that changes only between maps, so a save is this state
  as it is (the profile's `SavedJourney`, below); every function returns a new state.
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

### Buying an upgrade

`@ww/shared/rules/upgrades` (M4.A3), for the host's `buyUpgrade` (M4.D3) and the sanctuary (M4.C2):
`canBuyUpgrade(upgrade, owned, materials, resources)` asks in order: held already (`owned`), the rank before missing
(`rank`, `needs`), something short (`relic` when a relic, the Crystal Lens, is among it, else `materials`; `missing`
counts each short resource). `buyUpgrade` returns the upgrades held with it last and the materials less its whole cost
(the relic spent too; no zero counts), and throws on a refusal. `rules/upgrades.test.ts`: each refusal, their order, a
purchase. What a held upgrade does in a run: colossus.md#structures, the stats (M4.A2).

### The Living Archive

`@ww/shared/rules/archive` (M4.A5), for the host's `finishMap` and `buyUpgrade` (M4.D3), the Archive screen (M4.C3)
and the memory's scene (M4.C5). The design: docs/game/09-progression.md#the-living-archive. An `ArchiveBook` holds the
ids by section (`colossus`, `creatures`, `bosses`, `sites`, `resources`, `memories`), each in the order first met.
`archiveGains(book, source, content)` reads what a map met: a map's summary fits the source (journey.md#the-end-of-a-map:
`defeatedKinds`, `found`, `memories`, `materials`, `fragments`), an upgrade bought passes `{ upgrades }`. A Hollow goes to
`bosses` or `creatures` by its `rank`, the resources of kind `fragment` join when fragments were taken. Each id joins
its section once; it returns the new book, the entries `added` and the `memories` the map triggers (those a site gave
that the book did not hold: the forgotten shrine's plays once, however often it is woken). `archiveAll` folds a
journey's played summaries. A save from before carries none of the three (read as empty). `rules/archive.test.ts`:
sections and order, once only, a replayed summary adds nothing, the memory once, bosses by rank, an old save.

On screen (M4.C3, `ui/screens/Archive.tsx`, a lazy chunk; the title's Living Archive, Escape or Back home): the
sections as tabs with `known/total`, a section's entries from the data in its order (`archive-entries.ts`: the colossus
itself always known and its upgrades, Hollow split by `rank`, the discoveries, resources, memories), each known when
the profile's `archive` holds it. A known tile shows its icon and name (the kit's `enemyIcon`, `resourceIcon` …; a model
view waits for the assets' rework), an unknown one a dark silhouette of its icon with the section's how-to-find hint;
the chosen entry's words stand below the tiles on an upright phone, beside them elsewhere. A known memory's **Remember
again** shows its lines one by one (the memory's scene, M4.C5, takes it over). `pnpm e2e archive --all` opens every
section on every screen and replays the memory (`screenshots/e2e-archive*.png`); `archive-entries.test.ts`.

### On screen

The client (M3.C1, `apps/client/src/game/journey.ts`, `ui/screens/Rest.tsx`). The title's first Begin the journey begins the
default journey, the first expedition open from the start (`ashen_expedition`), with the awakening; after it the title
opens the **journey hub** (M4.D2, `ui/screens/Journeys.tsx`, a lazy chunk; `journeys` in the flow): Continue a saved
journey (`app/resume.ts`, focused, its stones and map; Begin of another sets it down), the long journeys, then the quick
ones in the order the expeditions walk their maps, each open from the start or once the profile's `maps` holds the map
its `unlock` names, else dimmed and dashed with that map's name (`journeys-view.ts`). The one begun is `flow.chosen`;
Again begins it anew (development: `&journey=<id>` wins), on the visit's next seed (`journey/<n>`, a link's `&seed=` wins). The flow store holds the
`JourneyState` (`journey`, types only: the title's chunk stays light); the play screen builds the next map from it
(`journeySample`: `mapOptions` with the map's look and name). A map's end, or the pause's Leave, goes through
`afterMap` (`finishMap` on `mapResult`): completed with a map still to come, the field fades to dark over the end's beat
and the **rest** (`rest`) fades in: the colossus lying at rest (`rest` clip) with the Wayfarer by it in the next map's
sky (`rendering/rest/RestCanvas.tsx`, lazy), the journey's maps as three stones (crossed, next, ahead: shape, not hue
alone), the map crossed with its Hollow defeated, time and sites found, what it gathered (chips), the vitality the next
map starts with (30 % rested), the next map's name, **Continue** (focused) and Leave the journey (`leaveJourney`).
Otherwise the result screen shows the journey (an expedition completed: after its ending, story.md): how it ended, the counts summed over its maps (`journeyResult`). A saved
replay (development) is offered on a journey's first map only: the later ones start with what the first carried.
The second expedition (`long_way_round`, four maps, ending at the Black Gate so the ending holds) opens once the Ravine
is reached; a locked one says which map to reach. `pnpm e2e journey --all` crosses the causeway (the dev panel's arrive) to the rest and the Ravine, and leaves from
the second rest, on every screen (`screenshots/e2e-journey-rest*.png`); `game/journey.test.ts` the default, the seeds, the
rest's view, the results.

**The sanctuary** (M4.C2, `ui/screens/Sanctuary.tsx`, a lazy chunk; `sanctuary` in the flow): from the title and from
the rest (its Back goes where it came from; from the rest, Continue too). The rest's scene (`RestCanvas`, framed higher:
`framing`) wears the attachments of the upgrades held (`wear`: each upgrade's `shows` on its sockets' nodes) and
says where the zones fall on screen (`anchors` → `onSpots`, the nearest of a zone's nodes), where their hotspots
stand; a row of the same zones in the panel. Arms and back open (the zones the data has upgrades for), legs, head and core
locked ("later in the journey"). A zone's upgrades by rank: what they do, their cost against what the profile holds, and
Build, or the shared rule's refusal in words (on the body, the rank before, the relic, short). Build asks the host's
`buyUpgrade`; the model wears it at once, and the journey under way at the rest carries it (the flow's `carryUpgrade`).
`pnpm e2e sanctuary --all`: Stone Knuckles from the title (`data-worn` on the stage), the hotspots clear of the panel,
a locked zone, and a purchase at the rest that reaches the next map (`screenshots/e2e-sanctuary*.png`).

### Saved between maps

Card M3.D1, ADR 0025: `apps/client/src/app/resume.ts` keeps the host's save in step with the flow store
(`keepJourney`, from `main.tsx`). Every map's end, however it ended, is handed to the host (`keepMap`, from
`game/journey.ts` `afterMap`; what it gave joins the profile: docs/systems/host.md#what-a-map-gives), and the rest's
journey is saved (`finishMap`: the profile's `journey`, the schema
`SavedJourney` in `packages/shared/src/schemas/profile.ts`, the same shape as `JourneyState`, a type check in
`resume.ts`); a journey's end (its last map, a fall, Leave from the pause or the rest) and a new journey begun clear it
(`finishJourney`). With one saved the title shows **Continue** first (`resume`: `play` with the saved journey, its next
map built from its seed with what the maps before carried), New journey beside it, and a line: "Your journey waits at
map 2 of 3". Closed during a map, the journey resumes at that map's start. A quick journey ends after its one map: never
saved. `app/resume.test.ts`; `pnpm e2e journey`: the page closed at the rest and mid-map, a corrupt save set aside
(docs/systems/host.md#keeping-a-save-safe), `screenshots/e2e-journey-resume*.png`.
