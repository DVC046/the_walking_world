# Exploration

`packages/game-core/src/colossus/wake.ts` (M2.A1): the Guardian's Wake and the distance bands; `sites/` (M2.A2): the
sites and interaction. The design is docs/game/05-exploration.md; the step and the hash in simulation.md. To come here:
recall (M2.A4), pickups and relics carried home (M2.A3).

## The bands

The colossus's `wake` (`colossi/*.json`): `radius` 14, `far` 45, `lost` 70 m (the schema refuses them out of order).
`bandAt(wake, d²)` gives the band at a squared distance from the colossus's centre, each edge to the nearer band:

| Band | Distance | What reads it |
| ---- | -------- | ------------- |
| `wake` | ≤ `radius` | the damage taken, regeneration, the Mark's quicker answer (skills.md), the map's end (journey.md) |
| `exploring` | ≤ `far` | the Hollow Stalker may hunt (`outsideWakeOnly`, hollow.md) beyond the Wake |
| `far` | ≤ `lost` | the colossus waits at `waitSpeed` (colossus.md#walking); it holds (below) |
| `lost` | beyond | as far; the recall at once (M2.A4) |

`wakeBand(world)` reads the band from where the Wayfarer and the colossus stand now: the walk, the Mark, the damage path,
the Hollow's aim and the objective ask it mid-step, so no system keeps its own distance check. `isFar(band)`: far or
lost. The `wake` system (its slot after `pickups`) keeps the band the step ended in, `world.wake.band`, for the screen
(M2.C1 moves the HUD's compass onto it).

## Inside the Wake

- **Damage taken** × `wake.damageTaken` (0.8): `hurtWayfarer` multiplies through `dealtDamage` (combat.md), before the
  35 cap. A hit sets `wayfarer.hurtAt`.
- **Regeneration**: standing, hurt, inside the Wake and unhit for `REGEN_QUIET` (180 steps, 3 s), health comes back
  `wake.regen` (1) a second. `world.wake.heal` carries the part not yet whole, in sixtieths of a point; it empties
  whenever regeneration stops.
- **`wake_entered`** and **`wake_left`** at the Wayfarer when it crosses the Wake's edge (`ref`: the band it is in now),
  once per crossing; moving between exploring, far and lost emits nothing.

## A waiting colossus

What the Hollow do while the Wayfarer is away (decided in M2.A1 from `pnpm balance`, scripted.md): before it, a player
far from the Wake met no Hollow while the waiting colossus, slowed for it, fell to them in every run.

- **The encounter's clock runs with its walk** (`encounter/director.ts`, hollow.md#the-director): a step at walking
  speed counts one, a step at the waiting speed half, a stagger or the route's end none. A group's `every` counts on
  that clock, so a waiting colossus meets no more Hollow on its way than a walking one.
- **It holds**: while the Wayfarer is far or lost, a blow leaves the colossus at least `wake.holds` (0.25) of its most
  vitality, or what it has if that is less (`vitalityFloor`; zones still break down to it). A journey never ends
  because the Wayfarer was far away (07-fairness.md); coming back, the Hollow at its legs can finish it, so the way
  back is urgent.

`pnpm balance` after (rules 8): the random player, 97 % of its steps beyond the Wake, no longer loses the colossus (0 %
fallen; its least vitality 25 %, the worst 5 % once it wandered back within 45 m); it never completes, having no recall
yet. Meeting the Hollow out there is the Hollow Stalker's (M2.A5).

## Sites

`sites/` (M2.A2), the `pickups` slot of the step (after the damage). The map's `sites` (worldgen's `MapSite` fits
`SimSite`: `index`, `discovery`, `guard`, `at`, `post`) become `world.sites.list`, each with its `discoveries/*.json`.
A site whose discovery the content lacks is left out (worldgen's sample causeway names placeholders); a guard the content
lacks throws.

- **Interaction**: the nearest site not yet found within `INTERACT_RADIUS` (2.5 m) of its `at` is the one in reach
  (`world.sites.channel`, −1 for none; the one being channelled keeps it while in reach). Holding `interact` adds a step
  to its `progress`; at the discovery's `channel` it is **found**. Letting go or stepping out keeps the progress; a hit
  (`wayfarer.hurtAt` this step) on an `interruptible` site in reach **restarts** it from 0. The fallen interact with nothing.
- **Found**: `site_found` at `at` (`subject` the map's site index, `ref` the discovery), its id joins
  `world.sites.found` (for the profile's `archive.discovered`), then its rewards in order: a resource's amount drawn
  from `min`..`max` on the stream `site:<index>` into the site's `gained` (M2.A3 turns them into pickups and counts),
  a memory into `world.sites.memories` (once), a boon offer counted in `boonOffers` (the Resonator's offer: M4), a heal
  of `share` × the most health. A site is found once per map.
- **Once per profile**: `start.discovered` (`WorldStart`, so a replay carries it) holds the discovery ids the profile
  found before. A `once: profile` site among them (`known`) leaves out its **rare** rewards: relics (a resource of kind
  `relic`) and memories; the rest it gives again. A `once: journey` site gives all of it on every map.
- **Guards**: a site's `guard` enemy joins the Hollow table's kinds and one slot beside the encounter's cap. It spawns
  once, when the Wayfarer comes within `GUARD_APPROACH` (24 m, the screen's edge) of the site, at the `post` (or the
  site) or the nearest free place round it (`canEnter`, as the director's groups), with `hollow_spawned`. Its attacks
  warn as every Hollow's (combat.md); its `guard` behaviour, the withdrawal and the cue are the stalker's card (M2.A5).
  A guard alive counts against the encounter's cap (the director sends at most `cap − alive`).

The hash covers each site's progress, found, guard and gains, the channel, the found ids, the memories and the offers.

## Tests

`colossus/wake.test.ts`: each band's edges, the band from where both stand, the damage share in and out, regeneration
after 3 s and only inside (never above the most, never for the fallen), a hit starting the wait again, the crossing
events, the colossus never slowing while the Wayfarer is within `far` and waiting beyond it, the hold and the clock.
`sites/sites.test.ts`: interaction only within the radius, progress kept when let go, an interrupted channel restarting
(and a non-interruptible one not), the rewards once, a once-per-profile site's rare rewards only the first time, the
guard spawned once on approach at its post and warning before every blow, a site the content lacks left out, equal hashes.
