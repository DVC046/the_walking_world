# The sites on screen

The client's side of the sites, the pickups and the guards (card M2.C3; the rules: exploration.md#sites,
exploration.md#pickups, hollow.md#guards), reading the world and never writing it: `apps/client/src/game/sites/`
(`look.ts`, pure and tested: the numbers; `SiteActors.tsx`: the sites; `Pickups.tsx`: what lies and what is carried),
the HUD's `ui/hud/Interact.tsx`, and in `game/hollow/` the guard's eyes, the leap and the growl.

## The sites

- **Turned to the route**: each site's model stands on its `at`, its front (+z) turned toward the route's nearest point
  (`routeFacing`): the camera looks from the south-west, and a model at yaw 0 would show its back.
- **Its clips**: `wake` (or `open`, the workshop's) once when the Wayfarer comes within `WAKE_NEAR` (7 m) or the channel
  has begun; `spent` once found (`siteMood`). Played once and held, mixed outside the simulation.
- **The column of light**: two open cylinders, gold and a white core, `COLUMN_H` (34 m) high over the model's `glow` or
  `fire` node (a site whose model has not loaded yet: 1.5 m over its `at`), fog off so it shows from afar through gaps;
  found, it sinks out over `COLUMN_FADE` (90 steps).
- **The reach**: a gold ring of `INTERACT_RADIUS` (2.5 m) round a site not yet found, faint from `REACH_SHOWN` (10 m),
  bright in reach (`reachGlow`).
- **The burst** on `site_found`: over `BURST_STEPS` (48) a white flash at the light swelling and fading, a gold ring
  running out to 7.5 m over the ground, the column flaring. A find the screen did not see (none yet) only sinks the column.

## The Interact button

`InteractButton` (ui/hud/Interact.tsx) shows while `interactPaint` offers something: the simulation's site in reach
(`world.sites.channel`, the fallen and an ended map none), else a relic lying within `INTERACT_RADIUS` while none is
carried. The HUD places it beside the recall, toward the middle, above the skill buttons; held by a thumb or the mouse it
presses the input's `interact` control (F through the input itself, 14-controls.md), and a gold ring fills with
`progress / channel` (`--ww-interact-hold`), as the simulation counts it: a hit on an interruptible site empties it.
`data-offered` is `site` or `relic`.

## The discovery's card

On `site_found` the projection's `discovery` (HudMemory keeps the last find and its step) carries its name, hint and
`rewardLines`: each resource rolled (`+{amount} {name}`), the memory (not when a once-per-profile site was known),
a boon offer, the heal's share, in the discovery's order. `DiscoveryCard` shows it for `DISCOVERY_STEPS` (300, 5 s) at
a fifth of the height, narrow enough to leave a sideways phone's controls clear: "Discovered", the name in gold, the
rewards with their icons, the hint in italics.

## Pickups and the relic in hand

`Pickups.tsx`: every resource's model baked once (`hollow/bake.ts`), one instanced batch per part; each pickup lying
plays its `spin` looped at its own phase (by where it lies), a drifting one flies 0.45 m up with three motes trailing
(cyan for a fragment, gold else). The relic carried is held before the Wayfarer's `chest` socket, turning slowly.

## The guard

- **Its eyes**: from `hollow_roused` (`rousedAt`) the `glow_eye` parts brighten to 3.2× over `ROUSE_GLOW_STEPS` (12) and
  stay lit while it hunts; withdrawn to its post, dark again (`rousedGlow`).
- **The growl**: `cueGrowls` (game/hollow/growl.ts) cues each `hollow_roused` with the enemy's id and place for the audio
  (M5.C1) to voice by the enemy's data; the dev handle's `growl()` gives the last cue and the count.
- **The leap** (any attack whose kind moves the body before its strike, `FLIGHT_STEPS`: the leap's `LEAP_STEPS`): the
  `leap_wind` crouch over the warning until the flight, then the `leap` clip over the flight (its height is the clip's;
  the simulation moves it over the ground), landing at `LAND_AT` (0.8) of it on the strike's step and finishing over
  `LAND_STEPS` (10).

## Proofs

`sites/look.test.ts`: the facing, the column and the burst, the button offered only in reach and filling over the
channel, the card's lines (a known site's rare rewards left out), a relic offered only when none is carried.
`hollow/pose.test.ts`: the leap's crouch, flight and landing; the eyes. `hollow/growl.test.ts`.
`pnpm e2e sites --all` (`e2e/specs/sites.spec.ts`): on the Broken Causeway's fixed layout (seed `e2e-sites`) the
Wayfarer walks to the Forgotten Shrine (its column drawn), holds Interact (a thumb, or F) through the channel, and the
card shows its name and three rewards, the column sinks; the run replays in Node to the same hash; the Ancient Workshop's
find drops its relic parts and ashstone, drawn and drifting in, then taken. Screenshots `sites-column`, `sites-reach`,
`sites-channel`, `sites-found`, `sites-workshop` on every project. The guard, the leap and the relic in hand are not
yet seen by an e2e (the Ravine's hidden workshop: playtest.md).
