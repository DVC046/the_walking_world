# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M5.D2] `combat.spec`'s crowd first contact (`?play&crowd=60&boons=first`) shows one 160 ms frame at step 349 on the
  phone (the desk 26 % busy), on main as well (M4.C6 found it): likely the first boon offer taken mid-fight (its card's
  flight, a stat fold) or a pipeline built then. Trace it as M3.D3 did; the spec stays red until then.
- [M5.D2] `growth.spec`'s Trail of Light (M4.C6) counts 110 draw calls on the desktop against its bound of under 110
  (M5.G0, alone as well; the phone passes): the wide view draws more of the map. Trim the draws or set the bound by layout.
- [M5.D3] M2.D1's card asks that a bug report include the run's replay: no bug report exists yet. When the opt-in reports
  come, attach `replayOf(session, sample)` (apps/client/src/dev/replay/SaveReplay.tsx, development only now) to one.
- [M5.C4] The recall's pull is instant on screen (M2.C1): the Wayfarer jumps up to 70 m in a step, with a streak and a
  landing ring drawn over it; the follow camera eases after it (6/s: most of the way in half a second, M2.C2). The GDD's
  "short flight" wants the Wayfarer drawn along the streak (its actor in game/actors.tsx) and the camera's glide timed
  with it, the simulation unchanged.
- [M5.C2] The host's `exportProfile` and `importProfile` work (M4.D1) but the client's `platform/host.ts` does not offer
  them yet: the settings' data section adds them there with the file picker and the download.
- [M5.A4] The scripted guardian stands still while the colossus walks on: `balance-185`'s expedition stops on the Ravine
  at step 14,400 (one in 200, the map unfinished at 36,000), `cross-1`'s causeway 82 steps just past the Wake's edge
  (`causeway.slow.test.ts` allows 1 % of the steps outside until then). It measures the balance, so it skews a row a little.
- [M5.A4] `e2e walk` is red since the colossus walks 1 m/s (M5.A2): the GameDriver fell 38 m, then 14 m behind it (under
  12 asked; green at 1.2 m/s); a like player in Node keeps within 4.5 m, so the browser's driver or a foot pins it.
- [M5.D2] The browser's step measures 274–320 µs at the Maw's fight with 11–19 Hollow (`pnpm e2e perf`, client.md#frame-time),
  some 6× Node's 45–58 µs for a like fight: 1–2 ms on a mid phone, over the 0.5 ms aim, if it is real. Read it on a
  production build (`vite preview`) and a cross-origin-isolated page (Chrome clamps the clock to 100 µs), then on a
  phone (M0.G1); if it holds, the parting and the crowding (`hollow/move.ts`, `behave.ts`) first.
- [M8] A site blocks a 3 m square under its model (worldgen.md#sites): the shrine (4 m) fits it, but the Wayfarer still
  walks into the workshop's outer walls (6 × 5 m) and between the camp's tents (8 × 8 m). The rework fits those models
  round a 3 m core, or a footprint per discovery with the reach measured from its edge.
- [M5.C4] A Ravager's charge runs before its strike (the simulation's last `chargeRunSteps`) while the screen holds
  `charge_wind` through the run and plays `charge` after the strike (`game/hollow/pose.ts`); the leap's `FLIGHT_STEPS`
  could take it, by its run's steps.
- [M5.C1] The guard's growl (`game/hollow/growl.ts`, M2.C3), the music's thinning (`game/wake/music.ts`, M2.C1) and
  the boss's roar (`game/boss/roar.ts`) are hooks with no sound yet: the audio listens to them. The recipes and a
  synthesiser are there (M5.B1, docs/systems/audio.md): `cuesFor` picks a cue by event, ref and distance; the loops
  (`core_hum`, `wind`) need starting and stopping; a looped piece's voices are scheduled by timers (a hidden tab must
  suspend the context); the theme's strike motif has no trigger yet (the Mark's answer, a safe transition).
- [M5.C4] At the Ravine's siege the follow camera sits behind the colossus: its body hides the rocks it strikes (the
  debris shows past its side, `e2e-siege-working.png`). A siege frame (the camera's `boss`-like hold, M2.C2) or the
  body faded while it works would show the boulders falling.
- [M1.G1] The blade swings at the Hollow only (M3.A2): it cuts a spit its arc happens to cover, never turns to one, so
  against Screamers alone the Wayfarer's answer is to step out of the circle or Arc Burst. Decide in play whether the
  blade should take an incoming projectile within its range as a target (`wayfarer/weapon.ts`, combat.md#projectiles).
- [M5.C4] The Maw goes for the colossus's legs, so in the boss frame it stands half behind them (M3.C2,
  `screenshots/e2e-boss-warning*.png`): the colossus fades its parts only on the line to the Wayfarer, and only the outline
  shows the Maw through them. Fade them on the line to a boss too, if play finds it hard to read; and the Wayfarer can sit
  under the stick at the frame's edge while the boss and the colossus are held (bossFocus, 14 m).
