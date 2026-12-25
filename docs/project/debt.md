# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M5.D3] M2.D1's card asks that a bug report include the run's replay: no bug report exists yet. When the opt-in reports
  come, attach `replayOf(session, sample)` (apps/client/src/dev/replay/SaveReplay.tsx, development only now) to one.
- [M5.B2] The recall's pull is instant on screen (M2.C1): the Wayfarer jumps up to 70 m in a step, with a streak and a
  landing ring drawn over it; the follow camera eases after it (6/s: most of the way in half a second, M2.C2). The GDD's
  "short flight" wants the Wayfarer drawn along the streak (its actor in game/actors.tsx) and the camera's glide timed
  with it, the simulation unchanged.
- [M4.D3] The sites (M2.A2) take the profile's found discoveries as `start.discovered`, but nothing passes them yet: the
  client's session starts every run with none known (a once-per-profile site gives its lens every time). The map's
  summary carries what was found (M4.A5); the host passes the Archive's `sites` as `start.discovered`. game-core's
  comments still name the profile's `archive.discovered` (world.ts, sites/state.ts, journey/state.ts): since profile v3
  (M4.D1) it is `archive.sites`.
- [M5.C2] The host's `exportProfile` and `importProfile` work (M4.D1) but the client's `platform/host.ts` does not offer
  them yet: the settings' data section adds them there with the file picker and the download.
  summary carries what was found (M4.A5); the host passes the Archive's `sites` as `start.discovered`.
- [M4.A5] The sites (M2.A2) take the profile's found discoveries as `start.discovered` and leave `world.sites.found` and
  `memories`, but nothing passes them yet: the client's session starts every run with none known (a once-per-profile
  site gives its lens every time) and the map's summary does not carry what was found. Wire both with the Archive rule.
- [M5.A2] Boons now work (M4.A2) and the guardian takes every offer's first card: the expedition (exp-1) is through in
  9.5 min, under the 10–20 of 10-journey.md#sessions (the Ravine 45 s and the Black Gate 62 s shorter than with boons
  inert; exp-2 11.1); `expedition.slow.test.ts` holds 9 min until the balance sets it back to 10. On siege-1 the guardian
  keeps the legs whole through the siege but the Ravagers left over break them 524 steps into the walk on (112 of 500
  left there even with boons inert): `obstacle.slow.test.ts` now asks the legs whole while the siege lasts.
- [M5.A2] No scripted player recalls (M2.A4): the random one wanders beyond the Wake and never completes; the balance
  table cannot measure "recall used, rarely needed" (16-design-guidance.md). Let the random player recall when lost and
  count `world.recall.count` in its measure.
- [M5.D2] The browser's step measures 274–320 µs at the Maw's fight with 11–19 Hollow (`pnpm e2e perf`, client.md#frame-time),
  some 6× Node's 45–58 µs for a like fight: 1–2 ms on a mid phone, over the 0.5 ms aim, if it is real. Read it on a
  production build (`vite preview`) and a cross-origin-isolated page (Chrome clamps the clock to 100 µs), then on a
  phone (M0.G1); if it holds, the parting and the crowding (`hollow/move.ts`, `behave.ts`) first.
- [M4.D4] Functional e2e misses (`pnpm e2e --all`, M3.D3, M4.G0): `skills.spec`'s first dash did not leave the Wake
  (phone, twice, under load; passed alone); `sites.spec`'s workshop walk stalls 45 m short after 3600 steps on the
  desktop, now alone too (3 of 3, M4.G0); `input.spec`'s mouse walk 0 m on `small` once. The driver's `moveTo`
  steers by looks: by steps or the route's cells.
- [M5.B2] The Wayfarer walks through a site's model (M2.C3): the `S` cell and its neighbours are open floor, so it stands
  sunk in the shrine's platform or inside the workshop. Block the model's footprint in the side modules (the reach of
  2.5 m leaves 0.5 m outside a 4 m platform) or lift the Wayfarer onto it.
- [M5.B2] A Ravager's charge runs before its strike (the simulation's last `chargeRunSteps`) while the screen holds
  `charge_wind` through the run and plays `charge` after the strike (`game/hollow/pose.ts`); the leap's `FLIGHT_STEPS`
  could take it, by its run's steps.
- [M5.C1] The guard's growl (`game/hollow/growl.ts`, M2.C3) and the music's thinning (`game/wake/music.ts`, M2.C1)
  are hooks with no sound yet: the audio listens to both.
- [M5.B2] At the Ravine's siege the follow camera sits behind the colossus: its body hides the rocks it strikes (the
  debris shows past its side, `e2e-siege-working.png`). A siege frame (the camera's `boss`-like hold, M2.C2) or the
  body faded while it works would show the boulders falling.
- [M5.A2] The blade swings at the Hollow only (M3.A2): it cuts a spit its arc happens to cover, never turns to one, so
  against Screamers alone the Wayfarer's answer is to step out of the circle or Arc Burst. Decide in play whether the
  blade should take an incoming projectile within its range as a target (`wayfarer/weapon.ts`, combat.md#projectiles);
  no scripted player dodges a spit either, so `pnpm balance` overstates their damage once the Ravine has them.
- [M5.A2] A Screamer that is too near backs straight off (hollow/ranged.ts, `keep_distance`): against a wall it stays
  there and spits from too near. Back off down the flow field away from the target, or sideways, if play shows it.
- [M5.B2] The Maw goes for the colossus's legs, so in the boss frame it stands half behind them (M3.C2,
  `screenshots/e2e-boss-warning*.png`): the colossus fades its parts only on the line to the Wayfarer, and only the outline
  shows the Maw through them. Fade them on the line to a boss too, if play finds it hard to read; and the Wayfarer can sit
  under the stick at the frame's edge while the boss and the colossus are held (bossFocus, 14 m).
