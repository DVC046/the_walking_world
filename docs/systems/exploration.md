# Exploration

`packages/game-core/src/colossus/wake.ts` (M2.A1): the Guardian's Wake and the distance bands; `sites/` (M2.A2): the
sites and interaction; `pickups/` (M2.A3): drops, pickups and the relic carried home; `wayfarer/recall.ts` (M2.A4):
the recall. The design is docs/game/05-exploration.md and 09-progression.md#resources; the step and the hash in
simulation.md.

## The bands

The colossus's `wake` (`colossi/*.json`): `radius` 14, `far` 45, `lost` 70 m (the schema refuses them out of order).
`bandAt(wake, d²)` gives the band at a squared distance from the colossus's centre, each edge to the nearer band:

| Band | Distance | What reads it |
| ---- | -------- | ------------- |
| `wake` | ≤ `radius` | the damage taken, regeneration, the Mark's quicker answer (skills.md), the map's end (journey.md) |
| `exploring` | ≤ `far` | the Hollow Stalker may hunt (`outsideWakeOnly`, hollow.md) beyond the Wake |
| `far` | ≤ `lost` | the colossus waits at `waitSpeed` (colossus.md#walking); it holds (below) |
| `lost` | beyond | as far; the recall without its cooldown (below) |

`wakeBand(world)` reads the band from where the Wayfarer and the colossus stand now: the walk, the Mark, the damage path,
the Hollow's aim and the objective ask it mid-step, so no system keeps its own distance check. `isFar(band)`: far or
lost. The `wake` system (its slot after `pickups`) keeps the band the step ended in, `world.wake.band`, for the screen
(the HUD's compass and the screen read it, below).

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

## The recall

`wayfarer/recall.ts` (M2.A4), its own `recall` slot after the damage (so this step's hit is seen) and before the pickups.
`world.recall`: `progress`, `readyAt` (the cooldown's end), `count` (recalls this map).

- **The hold**: while `recallOffered` (standing, outside the Wake, the map not ended) and the cooldown is over, each step
  `recall` is held adds one to `progress`; at `RECALL_HOLD` (60 steps, 1 s) the Wayfarer is pulled. Letting go, entering
  the Wake or falling loses the progress; a hit (`wayfarer.hurtAt` this step) **restarts** it: still held, it counts
  again from the next step.
- **The cooldown**: `RECALL_COOLDOWN` (3600 steps, 60 s) from the pull; `recallCooldown(world)` the steps left, always 0
  in the lost band (beyond `wake.lost` it never waits).
- **The landing** (`landingSpot`): on rings of `LANDING_RINGS` (5, 7, 9 m; those inside the Wake's radius) round the
  colossus's centre, twelve bearings each from straight behind it round both sides; a place must be on the map, on open
  ground, clear by 0.5 m of every foot (where it stands and where it comes down), every Hollow body and every warned area
  that hurts (`canLand`). Of the free places, the one farthest from the nearest Hollow (up to 12 m; beyond, the first
  tried). No place free: the recall stays charged, held, and lands on the first step one is.
- **The pull**: the Wayfarer stands there still (velocity and knockback cleared), facing the colossus's way;
  `recalled` where it lands (`ref` the band it left, `amount` the metres flown). A carried relic comes too: in the
  Wake, the pickups deliver it the same step.

The hash covers the progress, the cooldown's end and the count. The screen's button, hold ring and tether: below.

## Sites

`sites/` (M2.A2), the `pickups` slot of the step (after the damage). The map's `sites` (worldgen's `MapSite` fits
`SimSite`: `index`, `discovery`, `guard`, `at`, `post`) become `world.sites.list`, each with its `discoveries/*.json`.
A site whose discovery the content lacks is left out (worldgen's sample causeway names placeholders); a guard the content
lacks throws.

- **Interaction**: the nearest site not yet found within `INTERACT_RADIUS` (2.5 m, units.ts) of its `at` is the one in reach
  (its model blocks 1.5 m round: the Wayfarer reaches it from its edge, worldgen.md#sites)
  (`world.sites.channel`, −1 for none; the one being channelled keeps it while in reach). Holding `interact` adds a step
  to its `progress`; at the discovery's `channel` it is **found**. Letting go or stepping out keeps the progress; a hit
  (`wayfarer.hurtAt` this step) on an `interruptible` site in reach **restarts** it from 0. The fallen interact with nothing.
- **Found**: `site_found` at `at` (`subject` the map's site index, `ref` the discovery), its id joins
  `world.sites.found` (for the profile's `archive.discovered`), then its rewards in order: a resource's amount drawn
  from `min`..`max` on the stream `site:<index>` into the site's `gained` (dropped as pickups at the site, below),
  a memory into `world.sites.memories` (once), a boon offer counted in `boonOffers` (the Resonator's offer: progression.md#the-resonator), a heal
  of `share` × the most health. A site is found once per map.
- **Once per profile**: `start.discovered` (`WorldStart`, so a replay carries it) holds the discovery ids the profile
  found before. A `once: profile` site among them (`known`) leaves out its **rare** rewards: relics (a resource of kind
  `relic`) and memories; the rest it gives again. A `once: journey` site gives all of it on every map.
- **Guards**: a site's `guard` enemy joins the Hollow table's kinds and one slot beside the encounter's cap. It spawns
  once, when the Wayfarer comes within `GUARD_APPROACH` (24 m, the screen's edge) of the site, at the `post` (or the
  site) or the nearest free place round it (`canEnter`, as the director's groups), with `hollow_spawned`. Its attacks
  warn as every Hollow's (combat.md); it keeps its post until roused, growls and withdraws (hollow.md#guards).
  It lives beside the encounter's cap: the director counts the living guards (`guardSlot`, −1 once fallen) out of it.

The hash covers each site's progress, found, guard and gains, the channel, the found ids, the memories and the offers.

## Pickups

`pickups/` (M2.A3), in the `pickups` slot after the sites. `world.pickups.resources` is the content's resources sorted by
id; a pickup names its resource by index there, and the fragment Hollow drop is the first of kind `fragment` (no id in
code, ADR 0013).

- **Drops**: each `hollow_died` this step drops its enemy's `drops.fragments` as one fragment pickup and rolls its
  `drops.table` (`chance`, `count`) on the stream `drops`; each `site_found` drops the site's `gained`. A drop's pickups
  lie round the spot `SCATTER` (0.35 m) apart (a sunflower). They lie until taken; the map's end leaves them.
- **Drift**: a `magnet` pickup within the pickup radius (the Wayfarer's `pickupRadius`, 2.5 m, × the Wake's `pickup`,
  1.5, inside it: `pickupRadius(world)`) starts drifting and flies to the Wayfarer at `DRIFT_SPEED` (10 m/s); within
  the Wayfarer's radius and its own it is taken: counted in `taken` by resource, `pickup` at the Wayfarer (`ref` the
  resource, `amount`). A fallen Wayfarer takes nothing and the drifting stop where they are.
- **A relic** (`carried`): taken by holding `interact` within `INTERACT_RADIUS` of it (not while the hold opens a site;
  one at a time), `pickup` as above. Carried (`carrying`, `carried`), the Wayfarer runs at the resource's `carrySpeed`
  (0.7 for the Crystal Lens; `carrySpeed(world)` in `steerWayfarer`) and Dash is locked (`isCarrying`: a press waits
  out its buffer). A fall lets it fall where the Wayfarer lies, to be taken again. Inside the Wake it is **delivered**:
  counted in `taken`, its id in `delivered`, `relic_delivered` at the Wayfarer (`ref`, `amount`).
- **The summary**: the map's end writes `fragments` (taken) and `materials` (by id: materials taken and relics
  delivered) into `objective.summary` however it ends (journey.md#the-end-of-a-map); a relic still carried is not
  delivered. The Resonator reads the fragments (progression.md#the-resonator); boons' `pickup_radius` (M4) is not applied yet.

The hash covers what lies (place, resource, amount, drifting), the counts, the relic carried and the delivered ids.

## On screen

The ring, the route, the recall's button and tether, the music's cue: wake-screen.md (M2.C1). The sites, their columns
and the Interact button, the discovery's card, the pickups and the relic in hand, the guard's eyes and growl:
sites-screen.md (M2.C3).

## Tests

`colossus/wake.test.ts`: each band's edges, the band from where both stand, the damage share in and out, regeneration
after 3 s and only inside (never above the most, never for the fallen), a hit starting the wait again, the crossing
events, the colossus never slowing while the Wayfarer is within `far` and waiting beyond it, the hold and the clock.
`wayfarer/recall.test.ts`: the pull after a second's hold outside the Wake (into it), nothing inside it nor for
the fallen, the hold lost when let go, restarted by a hit, the cooldown and none in the lost band, a carried relic
delivered on landing, the side away from the Hollow, never on blocked ground, a foot or a Hollow over 40 crowds, waiting
charged with no place free, equal hashes.
`sites/sites.test.ts`: interaction only within the radius, progress kept when let go, an interrupted channel restarting
(and a non-interruptible one not), the rewards once, a once-per-profile site's rare rewards only the first time, the
guard spawned once on approach at its post and warning before every blow, a site the content lacks left out, equal hashes.
`pickups/pickups.test.ts`: a fallen Hollow's drops by its data, the drift within the radius and its speed, the wider
radius in the Wake, a relic taken by the hold (slower, no Dash), dropped on a fall and taken again, delivered once in
the Wake, a site's rewards dropped at it, the summary keeping what was taken when the map fails, equal hashes.
e2e `explore` (M2.D2, testing.md): the hidden workshop reached round the Ravine's walls, found, its Lens carried home by
one recall; its Stalker roused only beyond the Wake, quiet in it, roused again outside.
