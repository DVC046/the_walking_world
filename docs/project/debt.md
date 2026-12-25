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
- [M4.A5] The sites (M2.A2) take the profile's found discoveries as `start.discovered` and leave `world.sites.found` and
  `memories`, but nothing passes them yet: the client's session starts every run with none known (a once-per-profile
  site gives its lens every time) and the map's summary does not carry what was found. Wire both with the Archive rule.
- [M5.A2] No scripted player recalls (M2.A4): the random one wanders beyond the Wake and never completes; the balance
  table cannot measure "recall used, rarely needed" (16-design-guidance.md). Let the random player recall when lost and
  count `world.recall.count` in its measure.
- [M3.A6] `marches_start_a`'s spawn spot at row 14, column 21 lies 13.4 m from the route's start (the GDD's floor is 14 m,
  06-maps.md#assembly); worldgen does not check spawn distances yet. Move the spot or let the check allow the director's
  runtime 14 m from the Wayfarer.
- [M3.A6] A landmark (`fallen_statue` 3.4 × 3.4 m, `broken_aqueduct` 7 × 2 m) stands on its `L` anchor, an open cell: the
  Wayfarer and the Hollow walk through it. Block its footprint in worldgen (cells round the anchor as ruin), or mark it
  in the modules; the aqueduct's arch (2 m wide between its piers) may stay open.
- [M3.B1] The Ravine's script sends Screamers, which have no model yet: `?play=hollow_ravine` logs "no asset 'screamer' in the
  manifest" and draws none (the e2e of its start uses `&crowd=1`, `explore` `&crowd=6`, until then).
- [M3.D3] When the first Hollow reach the colossus (step ≈ 260 of `?play&crowd=60`) a frame takes 250–400 ms, and again
  when they first turn on the Wayfarer; it happens with the Hollow and the effects not drawn, so it is the game's own (the
  flow fields' first build in `hollow/behave.ts` is likely). `combat.spec.ts` measures before it.
- [M3.C5] Draw headroom: 60 Hollowlings bring the play screen to 125–137 of the 150 draws; a Ravager adds ten (nine parts and
  a shadow). If a full fight passes the budget, merge a kind's parts by slot with a node index (one draw a slot).
- [M3.C5] The Wayfarer's dash ghost turns its materials transparent (`game/actors.tsx`): the first dash builds those
  pipelines mid-fight (a hitch not measured). Warm them when the screen opens, or fade by a node opacity.
- [M3.D2] 60 Hollow cost about 110 µs a step on the dev desktop (simulation.md#the-cost): some 0.5 ms on a mid phone, the
  whole aim. The parting and the crowding (`hollow/move.ts`, `behave.ts`) are the most; measure on a phone first.
- [M5.B2] The Wayfarer walks through a site's model (M2.C3): the `S` cell and its neighbours are open floor, so it stands
  sunk in the shrine's platform or inside the workshop. Block the model's footprint in the side modules (the reach of
  2.5 m leaves 0.5 m outside a 4 m platform) or lift the Wayfarer onto it.
- [M5.B2] A Ravager's charge runs before its strike (the simulation's last `chargeRunSteps`) while the screen holds
  `charge_wind` through the run and plays `charge` after the strike (`game/hollow/pose.ts`); the leap's `FLIGHT_STEPS`
  could take it, by its run's steps.
- [M5.C1] The guard's growl (`game/hollow/growl.ts`, M2.C3) and the music's thinning (`game/wake/music.ts`, M2.C1)
  are hooks with no sound yet: the audio listens to both.
- [M3.D3] The e2e frame checks (20 ms mean, `combat.spec.ts`, `play.spec.ts`) fail when the desk is loaded by other work (the
  M0.G1 run: 20–30 ms at 100% CPU, 13–17 ms at rest): they measure the desk, not the game. Read the load first (skip or
  annotate above a threshold), or count the game's own CPU time per frame instead of the wall clock. Under the same
  load a few functional checks miss their window too (`skills.spec` polls past the Mark's wind-up, `fight.spec`'s
  `support_fired` beyond 240 steps on webgl2 (counted from before the press since M2.C2), `combat.spec` sees 10 of 12 attacks sideways): all pass alone.
- [M5.A2] The blade swings at the Hollow only (M3.A2): it cuts a spit its arc happens to cover, never turns to one, so
  against Screamers alone the Wayfarer's answer is to step out of the circle or Arc Burst. Decide in play whether the
  blade should take an incoming projectile within its range as a target (`wayfarer/weapon.ts`, combat.md#projectiles);
  no scripted player dodges a spit either, so `pnpm balance` overstates their damage once the Ravine has them.
- [M5.A2] A Screamer that is too near backs straight off (hollow/ranged.ts, `keep_distance`): against a wall it stays
  there and spits from too near. Back off down the flow field away from the target, or sideways, if play shows it.
- [M3.C2] The Maw's phases on screen (M3.A4b): `boss_roared` (`subject` its slot, `amount` the phase) starts the roar
  (2 s, it stands; its stun clock, so the client must tell the roar from a stun by the event); `world.arena` (`x`, `z`,
  `stopAt`, −1: none) is where the colossus stands through the fight (the camera's `boss` frame); neither is in the
  projection yet.
