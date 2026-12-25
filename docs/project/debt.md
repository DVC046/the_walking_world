# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M5.C3] The lessons (M5.C5): `lesson.move.text` says "the stick" on the desktop too (a line per device needs a
  field in the lesson schema or a key per device); the sideways run's `e2e-lessons-dash-sideways.png` caught the dash line
  without its arrow once (the phone's has it): check the arrow above a button on every layout (`lessons.spec` asserts it
  only for the move). `lessons.spec` plays the move, the blade and the dash in the browser; the mark, the answer, the
  Resonator, leaving the Wake, a site and the recall are played only in Node (first-journey.slow.test.ts).
- [M5.D2] `combat.spec`'s crowd first contact (`?play&crowd=60&boons=first`) shows one 160 ms frame at step 349 on the
- [M5.D6] `combat.spec`'s crowd first contact (`?play&crowd=60&boons=first`) shows one 160 ms frame at step 349 on the
  phone (the desk 26 % busy), on main as well (M4.C6 found it): likely the first boon offer taken mid-fight (its card's
  flight, a stat fold) or a pipeline built then. Trace it as M3.D3 did; the spec stays red until then.
- [M5.D6] `growth.spec`'s Trail of Light (M4.C6) counts 110 draw calls on the desktop against its bound of under 110
  (M5.G0, alone as well; the phone passes): the wide view draws more of the map. Trim the draws or set the bound by layout.
- [M5.D3] M2.D1's card asks that a bug report include the run's replay: no bug report exists yet. When the opt-in reports
  come, attach `replayOf(session, sample)` (apps/client/src/dev/replay/SaveReplay.tsx, development only now) to one.
- [M5.A4] The scripted guardian stands still while the colossus walks on: `balance-185`'s expedition stops on the Ravine
  at step 14,400 (one in 200, the map unfinished at 36,000), `cross-1`'s causeway 82 steps just past the Wake's edge
  (`causeway.slow.test.ts` allows 1 % of the steps outside until then). It measures the balance, so it skews a row a little.
- [M5.A4] `e2e walk` is red since the colossus walks 1 m/s (M5.A2): the GameDriver fell 38 m, then 14 m behind it (under
  12 asked; green at 1.2 m/s); a like player in Node keeps within 4.5 m, so the browser's driver or a foot pins it.
- [M5.C2] The host's `exportProfile` and `importProfile` work (M4.D1) but the client's `platform/host.ts` does not offer
  them yet: the settings' data section adds them there with the file picker and the download.
- [M5.D6] The browser's step at the Maw's fight: 274–320 µs on the dev server (M3.D2), 485–490 µs on the profile build at
  4× CPU (M5.D2), so some 120 µs at full speed: under the 0.5 ms aim on the stand-in; read it again on a phone (M0.G1)
  and a cross-origin-isolated page (Chrome clamps the clock to 100 µs) before touching `hollow/move.ts`, `behave.ts`.
- [M5.D6] The perf spec is red on the stand-in (M5.D2): the causeway 28.7–29.0 ms a frame (60 fps wants 16.7), the boss
  38–40 ms with 133–172 ms worst (33 wanted). CPU-bound in three's renderer: per drawn object (`_renderObjectDirect`,
  `writeBuffer`), the shadow pass a fifth, transparents a third (performance.md).
- [M5.D6] The title's diorama builds its shaders in one task of ~2 s at 4× CPU (TSL's node builder, ~0.5 s on the
  desk): a press on Begin then waits. Stage the scene's materials over frames with its lights in place first (a new
  light rebuilds every program), or warm them before it shows.
- [M5.D6] Every page load parses all content with Zod (game-data's generated registry, `Wayfarer.parse(…)`…): ~550 ms
  at 4× CPU before the title, about a sixth of its first second. Validated at build already: a registry that trusts
  its checked data (tools/validation gen) or one loaded after the title.
- [M8] A site blocks a 3 m square under its model (worldgen.md#sites): the shrine (4 m) fits it, but the Wayfarer still
  walks into the workshop's outer walls (6 × 5 m) and between the camp's tents (8 × 8 m). The rework fits those models
  round a 3 m core, or a footprint per discovery with the reach measured from its edge.
- [M1.G1] The blade swings at the Hollow only (M3.A2): it cuts a spit its arc happens to cover, never turns to one, so
  against Screamers alone the Wayfarer's answer is to step out of the circle or Arc Burst. Decide in play whether the
  blade should take an incoming projectile within its range as a target (`wayfarer/weapon.ts`, combat.md#projectiles).
- [M5.D4] The static host must serve `/sw.js`, `/index.html` and the manifests with `Cache-Control: no-cache` (hashed
  files may be immutable), else a new version reaches players a day late (client.md#offline). Two tabs: one taking an
  update at the title drops the old version's cache under a tab still in a map (offline, its later fetches fail); rare.
- [M5.D5] `offline.spec` asks Chrome's DevTools protocol whether the app installs (`Page.getInstallabilityErrors`): skip
  that check on Firefox and WebKit; their offline load and update need the same run.
