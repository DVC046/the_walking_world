# The host and the profile

`packages/host` (ADR 0006, 0023; the seam's ops: docs/architecture/technical-design.md#the-host-seam). The client never
touches storage: it asks a `Host`, and every answer is data (no op rejects).

## The interface

`src/host.ts`. `load()` gives `{ profile, saved, problems }`: the profile migrated to today's version, whether it is on
the device now, and what went wrong. `saveSettings(settings)` answers `{ ok: true, profile, saved, problem }`: a change
holds for the visit even when it could not be stored, and the answer says so.

Typed now, answering `{ ok: false, reason: 'not_yet' }` until their cards: `finishMap(summary)` (M2, the materials a map
gives by a shared rule; M3, the journey saved), `finishJourney(outcome)` (M3, the save cleared), `buyUpgrade(id)` (M4),
`exportProfile()` and `importProfile(text)` (M4.D1).

`src/base.ts`: what every host shares. Ops run one at a time in the order asked, so two quick changes are stored in
order. A host says only how a profile is opened and stored.

## The hosts

| Host | Where | Used by |
| ---- | ----- | ------- |
| `MemoryHost` | the page's memory; `saved` is always false | tests, `/?fresh` |
| `BrowserHost` | IndexedDB and localStorage, both (`KeyStore`s the client gives it) | the browser |
| later | Capacitor (M6), Electron, a file in the user folder (M7), remote for cloud saves (M9) | the shells |

## The profile

`packages/shared/src/schemas/profile.ts`, one document with `version` (`PROFILE_VERSION`). Version 1: `settings`
(`language`: a locale code, or null to follow the device), `materials` (by resource id, empty), `archive.discovered`
(empty), `journey` (null: the saved journey of ADR 0025 arrives with M3 and a new version). A settings field that cannot
be read falls back alone (`.catch`); it never condemns the profile. `newProfile()` is the empty one.

## Migrations

`src/migrate.ts`: `MIGRATIONS[n]` takes a document of version n to n + 1; `migrate(value)` runs the chain and parses the
result, or says `corrupt` or `newer`. Version 0 is the settings alone, as M0.C1 kept them (`ww.settings` in localStorage):
the browser host reads them when no profile exists yet. A released migration is never edited; a new version adds a
migration and its test (`host.test.ts` checks that every version has one).

## Keeping a save safe

`src/browser-host.ts`. The profile is written to every store as `{ save, rev, profile }` under `ww.profile`: `save` names
the save (a random id), `rev` counts its writes. On load the first store's save is played, in its latest copy.

- A copy that cannot be read is **set aside** (`ww.profile.aside.1`, `.2` …; an earlier one is never replaced) before
  anything is written over it, and reported (`set_aside`); when the other store's copy is good, nothing is lost
  (`recovered`, the console only).
- A copy that cannot be set aside (the storage is full) is left where it is, and that store is not written this visit.
- A store that cannot be read is not written over this visit; its save comes back on the next load.
- A save by a newer version of the game (`newer`) is never touched: the visit plays unsaved.
- Full storage (`full`) or none at all (`unavailable`): the game plays on with the profile in memory.

## The browser's stores

`apps/client/src/platform/storage.ts`: `databaseStore` (IndexedDB `the_walking_world`, table `texts`; one that has not
answered in 2 s counts as unavailable) and `localStore` (localStorage). Both are reached inside the call: even naming them
can throw in a private window.

## In the client

`apps/client/src/platform/host.ts`: the host of the visit (`/?fresh`: a `MemoryHost`; the one on the device is neither
read nor written), `openProfile()` before the first render (`main.tsx`), `saveSettings`, `currentProfile()`, and
`useSaves` (`saved`, and the `problem` the player should know of; the interface that shows it comes with M5.C2). The
settings store takes the profile's settings over (docs/systems/client.md#settings). The dev handle reads `profile()` and
`saves()`.

## Tests

`packages/host/src/host.test.ts`: a new profile, the order of changes, an old profile of every version, corrupt ones
(reported, kept aside, recovered from the other store, left alone when it cannot be set aside), a newer one, full and
missing storage, the memory host. `e2e/specs/smoke.spec.ts`: the settings survive a reload; `?fresh` starts empty.
