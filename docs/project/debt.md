# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M5.G1] `combat.spec`'s crowd first contact (`?play&crowd=60&boons=first`) shows one 160 ms frame at step 349 on the
  phone (the desk 26 % busy), on main as well (M4.C6 found it): likely the first boon offer taken mid-fight (its card's
  flight, a stat fold) or a pipeline built then. Green on 2026-12-25 (M5.D6's run, 4 passed): trace it as M3.D3 did if it
  comes back.
- [M5.A4] The scripted guardian stands still while the colossus walks on: `balance-185`'s expedition stops on the Ravine
  at step 14,400 (one in 200, the map unfinished at 36,000), `cross-1`'s causeway 82 steps just past the Wake's edge
  (`causeway.slow.test.ts` allows 1 % of the steps outside until then). It measures the balance, so it skews a row a little.
- [M5.A4] `e2e walk` is red since the colossus walks 1 m/s (M5.A2): the GameDriver fell 38 m, then 14 m behind it (under
  12 asked; green at 1.2 m/s); a like player in Node keeps within 4.5 m, so the browser's driver or a foot pins it.
- [M5.C2] The host's `exportProfile` and `importProfile` work (M4.D1) but the client's `platform/host.ts` does not offer
  them yet: the settings' data section adds them there with the file picker and the download.
- [M5.G1] The browser's step at the Maw's fight, never read on a quiet desk or a phone: 567–734 µs warm on the stand-in
  with the desk 58 % busy (M5.D6), 518 µs with it 76 % busy after M5.A6 cut the step in Node by over a third (34–41 →
  21–25 µs replayed; 2026-12-25, not counted). The browser runs 1.5–3× Node's warm code (the frame's three work between
  steps, the JIT); read it on a phone (M0.G1) and a cross-origin-isolated page (Chrome clamps the clock to 100 µs).
- [M5.G1] mvp: The frame targets are read only on the stand-in (`pnpm e2e perf`), never on a phone, and the boss's never
  green. M5.D6's last runs (2026-12-25, the desk 58 % busy): the causeway 16.2–19.5 ms (60 fps wants 16.7;
  15.5 once on a quiet desk), the boss 23–31 ms median, worst 76–242 ms (33 wanted). Traced: the boss's long frames hold
  21–49 ms of the page's own work, the rest waiting (the desk); that work is an ordinary frame's (three ~0.2 ms an object
  at 4×, its native side, the step). Read both on the reference phone (M0.G1, M5.G1); a miss becomes a card.
- [M5.D5] `hud.spec`'s compass never shows on main (2026-12-25, before M5.D6's steps too): standing still for 20 s,
  the colossus stays 12 m away in the Wake (M5.A2 slowed it to 1 m/s; or it waits). Walk the Wayfarer out or wait on
  the band, not the clock.
- [M8] A site blocks a 3 m square under its model (worldgen.md#sites): the shrine (4 m) fits it, but the Wayfarer still
  walks into the workshop's outer walls (6 × 5 m) and between the camp's tents (8 × 8 m). The rework fits those models
  round a 3 m core, or a footprint per discovery with the reach measured from its edge.
- [M1.G1] The blade swings at the Hollow only (M3.A2): it cuts a spit its arc happens to cover, never turns to one, so
  against Screamers alone the Wayfarer's answer is to step out of the circle or Arc Burst. Decide in play whether the
  blade should take an incoming projectile within its range as a target (`wayfarer/weapon.ts`, combat.md#projectiles).
- [M5.G1] Two tabs: one taking an update at the title drops the old version's cache under a tab still in a map (offline,
  its later fetches fail; client.md#offline); rare. A server of our own (rsync) must send the cache headers itself
  (release.md#hosts); Netlify and Cloudflare Pages read the release's `_headers`.
- [M5.B10] The imported ground was tried in the game (M5.B4, `e2e-rework-*` screenshots): ash_ground's draft is a raised
  block with earthen sides (0.28 u), stone_path's a 0.23 u slab with a kerb of blocks; every cell showed outlined by dark
  seams, so the code tiles stay. The fallen rocks and the settlement were not tried: their
  drafts cannot meet their contracts (Compendium entries). Their 3D prompts are sharpened for a new draft.
- [M5.G1] The imported Ashen Maw's `stagger` and `die` leave a few slivers (0.3–0.7 m) where its neck meets its body
  (the head's seam, y 4–4.7; M5.B7). M5.B12's `import.blend` does not serve it: a band made it no better, a cut would
  open the neck (assets/boss/ashen_maw, reworks.md). Maybe a gentler head turn in those clips.
- [M5.G1] `e2e boss` once missed the Wayfarer's keep by 0.005 (|x| 0.705 against 0.7, 2026-12-31): passed again on
  the rerun; the keep's slack (rig.ts `KEEP_LOW`, boss.spec) is marginal.
- [M5.G1] `e2e offline` "a new version waits…" fails in the desk's Chrome (2027-01-01): after a map was played the waiting
  worker gets `ww:take-over` and calls `skipWaiting()`, which never settles, so the old version stays until its tabs close (a
  later visit has the new one). Not the look pass: the build of 519fbee does the same. An update found at the title takes
  over as it should. Ruled out: open requests, unanswered fetch events, streamed bodies (answered from memory: the same).
- [M5.G1] `e2e perf` the boss: the step 0.56–0.58 ms against 0.5 (2027-01-01), within what this desk measured before the look
  pass (0.57–0.73, performance.md); its frames now 18–24 ms median at 4× CPU.
- [M8] The Pale Drifts, the Cinder Wood and the Sunken Court borrow loading paintings (`BORROWED`, LoadingScreen.tsx) and
  landmarks; the wood's `dead_tree` has one look at one size. Each wants its own.
