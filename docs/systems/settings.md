# Settings

What the player sets (card M5.C2, docs/game/13-ui-ux.md#settings): part of the profile (`Settings`,
`packages/shared/src/schemas/profile.ts`), kept by the host (host.md), held in the client by a zustand store.

## The fields

Each falls back alone (`.catch`): a profile written before a field reads its default, so a new field needs no migration.

| Field | Values (default first) | Seen in |
| ----- | ---------------------- | ------- |
| `language` | null (the device) or a locale code | i18n.md |
| `volumes` | `music` 0.7, `effects` 1, `colossus` 1 (0 to 1) | the mix, `audio/mixer.ts` `setVolumes` (audio.md#in-the-game) |
| `muted` | false | the mix's mute, at once |
| `stick` | `left`, `right` | `attachInput(…, { side })` and `TouchControls side` (input.md) |
| `mark` | `drag` (a tap marks the best group, a drag aims), `tap` (a touch never aims) | `InputState.configure` |
| `aim` | `normal` (the rule's 1.5 m snap), `strong` (an aimed mark first drawn to the nearest Hollow within 3 m, `markStrongSnap`) | `InputState.configure`, the view's `nearestHollow` |
| `shake` | true | `shakes()`: the footfalls' (ColossusActor) and the blows' (BlowEffects) |
| `reducedMotion` | false; the device's preference reduces motion too | `reducedMotion()` for the scenes; `data-motion="reduce"` on the root for the kit's CSS |
| `patterns` | false | Telegraphs: the colossus's help filled with a grid, harm keeping its stripes (effects.md); `effects().gridded` |
| `text` | `normal`, `large` (112.5 %), `larger` (125 %) | `data-text` on the root; the kit's sizes are in rem |
| `metrics` | false | the playtest numbers (below): a summary per map only when true and the build names an address |

The auto-aim and the Mark's mode are the adapter's feel (ADR 0004): the frame carries the aim either way, so a log
replays the same whatever the settings.

## In the client

`src/settings/settings.ts`: `useSettings`, `adoptSettings(settings)` (before the first render, `main.tsx`, and after an
import or a reset), `updateSettings(patch)` (parsed, applied, handed to the host's `saveSettings`), `reducedMotion()`,
`shakes()`. Applying sets the mix's volumes and mute and the root's `data-text` and `data-motion`. The play screen reads
the stick, the Mark and the aim from the store; the stick re-attaches the devices when it changes (the pause's settings).

`ui/screens/Settings.tsx`: Sound (the kit's `Slider`, the mute), Controls, Display and comfort, Language, the progress
(`SettingsData.tsx`), the about line. The progress: a quiet notice when the profile is not saved or something was set
aside (`useSaves`: `unsaved`, `set_aside`, `journey_set_aside`, `newer`, `full`, `unavailable`; the title's status line
says "Not saved" then); Export (`downloadProfile`, `the-walking-world-profile.json`); Import (a file picker,
`importProfile(file)`: an unreadable or newer file changes nothing and says so); Reset behind the typed word
(`ui.settings.reset_word`), `resetProfile()`: a new profile with the settings kept; **Show the lessons again**
(`forgetLessons()`): the next journey teaches the first journey's lessons anew (lessons.md#on-screen). An imported or reset profile's
settings, language and awakening are taken over at once (platform/host.ts, host.md#in-the-client).

## Playtest numbers

Card M5.D3; the measures answer docs/game/16-design-guidance.md#what-we-measure; privacy: technical-design.md#privacy.
Off by default (`metrics`). The build's `VITE_METRICS_URL` names where they go (`.env`); unset, the play screen makes no
meter and Settings says nothing leaves the device.

- `platform/meter.ts`: `metered(meter, source)` wraps the live play's frame source (Play.tsx; not a replay's) and reads
  the step before each frame, as the scripted players' `playOut` measures (game-core's `inFight`): fight and quiet steps,
  marks and marks in a fight, outside the Wake and beyond its `far`, sites found, the supports that fired, the frame
  (`perfStats` once a second). `reportMap(session, { leg, legs })` at the map's end or when the player leaves it from
  the pause: one summary per map, sent only when opted in.
- `platform/metrics.ts` (no game-core: Settings reads it): `metricsAddress()`, `sendMetrics(payload, { enabled, url })`
  (a POST of JSON, `keepalive` under 60 kB, failures swallowed; nothing when off, unset or off its schema), `installId()`
  (a random UUID in `localStorage` `ww.metrics.id`; without storage, one per visit).
- The payload: `MapMetrics` (packages/shared/src/schemas/metrics.ts, `METRICS_VERSION` 1): the id, the build, the map,
  its leg of the journey, completed, fallen (and what fell) or left, seconds, marks, fight marks and seconds, the quiet,
  outside and far shares, recalls, sites, supports by id, upgrades and boons held, the frame's mean and worst. A fallen
  map carries its replay (the seed, the start, the steps, the log under 200,000 characters, the hash): the same build
  replays it with game-core's `run`. Settings lists all of it (`ui.settings.metrics_sent`).

## Tests

`input/state.test.ts`: the Mark set to tap never aims; auto-aim strong draws an aimed mark to a Hollow near it.
`packages/host/src/host.test.ts`: a profile written before a setting reads its default; a volume that cannot be read
its own. `e2e/specs/settings.spec.ts` (`--all`): every setting changed, kept after a reload and seen (the volumes, the
root's text size and motion, the buttons' side in play, a mark's wind-up filled with a grid); export, import of a good
and a bad file, the reset behind its word; the notice with `?fresh`. `platform/metrics.test.ts`: the meter counts as `playOut` does on the same run; a summary matches its schema, a fallen map's replay replays to its hash; nothing is sent when off or without an address, one POST when on.
