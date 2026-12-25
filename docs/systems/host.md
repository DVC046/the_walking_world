# The host and the profile

`packages/host` (ADR 0006, 0023; the seam's ops: docs/architecture/technical-design.md#the-host-seam). The client never
touches storage: it asks a `Host`, and every answer is data (no op rejects).

## The interface

`src/host.ts`. `load()` gives `{ profile, saved, problems }`: the profile migrated to today's version, whether it is on
the device now, and what went wrong. `saveSettings(settings)` answers `{ ok: true, profile, saved, problem }`: a change
holds for the visit even when it could not be stored, and the answer says so.

`finishMap(journey)` (M3.D1): the journey after a map (game-core's `JourneyState`, its last `played` the map's summary)
is kept as `profile.journey` when it stands between two maps (`resumable`: not ended, a map played and one to come),
else the save is cleared: one journey in progress at most (ADR 0025). `finishJourney(outcome)` clears it. Still to come
(M4.D3): the materials and finds `finishMap` gives the profile by the shared rules (from `journey.played`), and
`buyUpgrade(id)`, typed now and answering `{ ok: false, reason: 'not_yet' }`.

`exportProfile()` (M4.D1) gives the profile as a file's text: `{ "game": "the_walking_world.profile", "profile": … }`
(`PROFILE_FILE`), pretty JSON. `importProfile(text)` puts such a file's profile, of any version, migrated, in the place
of this one and stores it at once; a file that is not one, or cannot be read, answers `unreadable`, one of a newer game
`newer`, and the profile is kept as it was. Its journey to resume, if it cannot be read, is left out
(`journey_set_aside`: the file still holds it); the store's own problem (`full` …) comes first. `readProfileFile(text)`
is the reading alone. The screens that offer them: settings, M5.C2.

`src/base.ts`: what every host shares. Ops run one at a time in the order asked, so two quick changes are stored in
order. A host says only how a profile is opened and stored.

## The hosts

| Host | Where | Used by |
| ---- | ----- | ------- |
| `MemoryHost` | the page's memory; `saved` is always false | tests, `/?fresh` |
| `BrowserHost` | IndexedDB and localStorage, both (`KeyStore`s the client gives it) | the browser |
| later | Capacitor (M6), Electron, a file in the user folder (M7), remote for cloud saves (M9) | the shells |

## The profile

`packages/shared/src/schemas/profile.ts`, one document with `version` (`PROFILE_VERSION`). Version 3: `settings`
(`language`: a locale code, or null to follow the device), `materials` (by resource id), `upgrades` (the colossus's
upgrades bought, in order), `archive` (the Living Archive by section, each in the order first met: `colossus`,
`creatures`, `bosses`, `sites`, `resources`, `memories`, the memories seen; the shared rule's `ArchiveBook`,
`@ww/shared/rules/archive`; `sites` are the discoveries a journey starts with), `maps` (the maps reached), `awakening`
(whether its scene has played, M4.C4), `journey` (`SavedJourney`, the journey to resume, or null). A settings field
that cannot be read falls back alone (`.catch`); it never condemns the profile, nor does a journey (below).
`newProfile()` is the empty one, `emptyArchive()` the empty Archive. Nothing fills the new fields yet: M4.D3.

## Migrations

`src/migrate.ts`: `MIGRATIONS[n]` takes a document of version n to n + 1; `migrate(value)` runs the chain and parses the
result, or says `corrupt` or `newer`. Version 0 is the settings alone, as M0.C1 kept them (`ww.settings` in localStorage):
the browser host reads them when no profile exists yet. Version 1 → 2 adds the journey (null). 2 → 3: version 2's
`archive.discovered` become the Archive's `sites`; nothing bought, reached or seen yet. A released migration is never
edited (version 0's once read today's `newProfile()`; it now spells out version 1's); a new version adds a migration,
its test and its new profile to the table of `host.test.ts`, which checks that every version's becomes today's.

## Keeping a save safe

`src/browser-host.ts`. The profile is written to every store as `{ save, rev, profile }` under `ww.profile`: `save` names
the save (a random id), `rev` counts its writes. On load the first store's save is played, in its latest copy.

- A copy that cannot be read is **set aside** (`ww.profile.aside.1`, `.2` …; an earlier one is never replaced) before
  anything is written over it, and reported (`set_aside`); when the other store's copy is good, nothing is lost
  (`recovered`, the console only).
- A copy that cannot be set aside (the storage is full) is left where it is, and that store is not written this visit.
- A store that cannot be read is not written over this visit; its save comes back on the next load.
- A saved journey that cannot be read (its shape, or not between two maps) is dropped from the profile and its copy set
  aside first (`journey_set_aside`, `migrate`'s `journeyLost`); the rest of the profile plays on. Not set aside (full),
  nothing is written this visit.
- A save by a newer version of the game (`newer`) is never touched: the visit plays unsaved.
- Full storage (`full`) or none at all (`unavailable`): the game plays on with the profile in memory.

## The browser's stores

`apps/client/src/platform/storage.ts`: `databaseStore` (IndexedDB `the_walking_world`, table `texts`; one that has not
answered in 2 s counts as unavailable) and `localStore` (localStorage). Both are reached inside the call: even naming them
can throw in a private window.

## In the client

`apps/client/src/platform/host.ts`: the host of the visit (`/?fresh`: a `MemoryHost`; the one on the device is neither
read nor written), `openProfile()` before the first render (`main.tsx`), `saveSettings`, `currentProfile()`, and
`finishMap`, `finishJourney`, and `useSaves` (`saved`, the `problem` the player should know of: the interface that
shows it comes with M5.C2; the `journey` to resume, docs/systems/expedition.md#saved-between-maps). The
settings store takes the profile's settings over (docs/systems/client.md#settings). The dev handle reads `profile()` and
`saves()`.

## Tests

`packages/host/src/host.test.ts`: a new profile, the order of changes, an old profile of every version, corrupt ones
(reported, kept aside, recovered from the other store, left alone when it cannot be set aside), a newer one, full and
missing storage, the memory host; the journey saved between maps, cleared at its end, never before its first map nor
ended, and one that cannot be read set aside with the profile kept; the profile as a file (export then import, stored at
once; an older file migrated; bad files, one of a newer game, refused with the profile kept; a journey that cannot be
read left out; full storage); the Archive the shared rule's book. `journey.spec.ts`: the page closed at the rest and
mid-map resumes at the next map; a corrupt saved journey is reported and set aside in IndexedDB. `e2e/specs/smoke.spec.ts`: the settings survive a reload; `?fresh` starts empty.
