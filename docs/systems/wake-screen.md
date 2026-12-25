# The Wake on screen

The client's side of the Wake and the way back (card M2.C1; the rules: exploration.md), reading the world and never
writing it: `apps/client/src/game/wake/` (`look.ts`, pure and tested: the numbers; `WakeEffects.tsx`: the ground;
`music.ts`: the cue) and the HUD (hud.md).

- **The Wake's ring**: a faint teal ring (brightness `RING_REST` 0.16) of the colossus's `wake.radius` round its drawn
  centre, under the warnings; `wake_entered` or `wake_left` brightens it to whole, fading back over 45 steps.
- **The route ahead**: dashes every 2.5 m along `colossusPath` from the colossus 40 m on (fainter toward the end), for
  `ROUTE_STEPS` (240, 4 s) after `wake_left`, fading in and out over 30, and always while the Wayfarer is outside the
  Wake in a `quiet` phase (the encounter's `kind`).
- **The recall**: the button (ui/hud/RecallButton.tsx) shows while `recallOffered`, above the skill buttons at their
  outer edge; held by a thumb or the mouse it presses the input's `recall` control, R through the input itself
  (14-controls.md). A ring fills with `progress / RECALL_HOLD`; after a pull its rest empties round it as a skill's
  (`data-cooling`); beyond the lost band it pulses ember (`data-lost`), ready at once. On the ground a teal tether runs
  from the Wayfarer to the colossus while the hold counts; the pull (`recalled`) is instant in the simulation, and drawn as a **flight** (M5.C4): the session
  (`session.flight`, `view()`) carries the Wayfarer from where it stood to where it landed over `RECALL_FLIGHT` (36 steps),
  eased at both ends, over an arc `FLIGHT_ARC` (2.5 m) high (`game/actors.tsx`), facing the way it flies; the camera is
  carried with it (camera.md). A bright streak grows behind it, then a ring where it landed, both fading over
  `PULL_STEPS` (30).
- **The music's cue**: `BandWatch` in the HUD's frame cues `listenMusic`'s listeners when the band changes, with
  `musicThin(band)` (wake 0, exploring 0.35, far 0.7, lost 1); nothing plays it until the audio (M5.C1). The dev
  handle's `music()` gives the last cue.
- The projection carries `band` and `recall` (offered, hold, cooldown, count); `effects()` the ring's brightness, the
  route's dashes and the tether's pieces drawn (`ring`, `route`, `tether`).
- The dev panel's `away` cheat sets the Wayfarer 50 or 75 m from the colossus (testing.md#the-dev-panel).

`pnpm e2e wake --all` (`e2e/specs/wake.spec.ts`): the ring in the Wake, the route and the button out of it, the hold by
a thumb or the mouse to the pull, the rest after it in the far band, R in the lost band with no rest, the music's cues,
the run and its cheats replayed in Node; screenshots `wake-in`, `wake-exploring` (held), `wake-recalled`, `wake-far`,
`wake-lost`, `wake-flight` (mid-air, the camera gliding) on every project.
