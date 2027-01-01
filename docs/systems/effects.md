# Combat on screen

The Hollow and the combat's effects on the game canvas (card M1.C1) and the skills with the giant's answer (M1.C2), in the client (client.md#the-session): they read the
session and never write the world. The proofs are `e2e/specs/combat.spec.ts` and `skills.spec.ts`; the numbers below come from them.

## The feed

The `Session` (`apps/client/src/game/session.ts`) keeps `events`, the events of the steps its last `advance` ran (the
simulation's own objects in a reused array), and `now`, the time drawn in steps (`world.step − 1 + alpha`): a warning that
started on step w and strikes on s is (now − w) / (s − w) filled, whole once its strike's step has run. Its projection adds
the Hollow alive and the warnings under way. `?play` plays the map's encounter (the sample causeway: its region's first
map's); `&crowd=<n>` replaces it with one group of n swarm Hollow sent at once (at most 60), for the frame-time check;
`&pursuers=<m>` adds a group of m pursuers (the draw check, not kept in a replay).

## The Hollow

`src/game/hollow/`: `bake.ts` samples each clip of a Hollow's model once at 25 keys into every part's matrix
(the parts are rigid on their nodes), so `HollowCrowd.tsx` draws each kind of the encounter by instances from the
Hollow's table each frame (positions eased back by the velocity between steps), **one draw for its solid slots and one a
glow slot** (cards M3.C5, M5.D6, `crowd.ts`; the eyes tinted alone): a batch's parts are one geometry, each vertex tagged with its part, and every clip's keys one float
texture (a row a key, four texels a part); a body is an instance (where it stands and its squash, its facing and the row
of its key), so the vertex reads its part's matrix and stands it in the world. The slot that holds the biggest part casts
the kind's shadow (the shadow pass draws the same position). The Wayfarer is drawn as one skinned mesh on the lit kit (client.md#materials),
each part a bone of itself (`game/merge.ts`), its clips as before; its dash ghost fades by a hash of its opacity
(`alphaHash`), never transparent, so the dash builds no pipeline. `pose.ts` (no three) picks each body's clip from the state: its move clip looped by the distance walked,
`<attack>_wind` stretched over exactly the warning (the attack's kind found by the shape it shows: no content id),
`<attack>` for 18 steps after the strike (a charge: over its run instead, the simulation's last `chargeRunSteps` of the
warning, ending on the strike, M5.C4; `effects().runs` counts the bodies running), `hurt` and a white flash for 12 steps after a `hit`; the wind tints the body
violet (the tell). A fallen body stays where it fell (a ring of 24 a kind): `die` over 36 steps, then it sinks for 24.

## The effects

`src/rendering/effects/` (each reads a `CombatFeed`: the world, the frame's events, `now`; `feed.ts` has no three):
`Telegraphs.tsx` draws every attack still warning (`telegraph.ts`) as its shape on the ground at once: a bright edge
(0.1 m on a bite as on a slam: the material measures from the edge in metres), and a striped fill burning out from its
origin to that edge behind a hot front, gone on the strike's step; ember for harm (any Hollow's, or harm to the Wayfarer),
teal for the colossus's help; **one draw a unit shape** (`shapes.ts`: slices of a disc, a strip), the circle and the line made at once. `Trails.tsx`: a teal crescent swept across each swing's arc, thin at its ends, every other one the other way (the
core's colour on a critical), a ring running out for a blow round the Wayfarer. `Particles.tsx`: a fallen body's ash flakes
and violet wisp from two pools (`pool.ts`), in dark smoke. `HurtEdge.tsx`: a red edge (a DOM layer of its own; the canvas writes only its
opacity) for 24 steps after `wayfarer_hurt`, drawn at 0.01 the screen's first 60 frames so its gradient is rastered then (M3.D3). Nothing is allocated per frame; every batch is made when the screen opens and
stays visible with no instances (a draw of none is skipped and not counted), so no pipeline is built mid-fight. A first-draw stall with no new three pipeline is likely the DOM's (hud.md: the warm).
`effectStats()` counts what was drawn (the dev handle's `effects()`: also `marks`, `blows`, `fists`, below; `ring`, `route`, `tether`:
wake-screen.md). The supports'
wind-ups are warnings too (with the settings' colour-blind `patterns`, help fills with a grid of lines, and harm keeps its stripes: `gridded` counts them): Telegraphs draws each support winding up (`world.supports`, its `shape`) teal, filled from its
`support_charged` (`windupFill`) to its strike, Groundbreaker's circle at the mark and the sweep's strip alike.

### The light

`light.ts`: how the effects' light is painted over a unit shape's `uv`: `band`, `line`, `disc`, `beam`, `streak`,
`swathe`, `column`, `orb`, `sigil`; soft edges, hot past 1 where it is thickest (the bloom takes it up, terrain.md#the-picture),
broken by the ground's noise. A `makePiece` names its look; pieces of one look share one material and their rooms come in
three sizes, so a map's loading builds a pipeline a look, not one a piece (121 → 87 in all, 2027-01-01).

### Dust

`smoke.ts` (no three) and `SmokeField.tsx`: one pool of 160 soft puffs facing the camera, in one draw, for everything
that raises them: the giant's footfalls, its blows, a dash, a body falling to ash (`GLOOM`, violet-dark).

## Skills

`src/game/skills/` (card M1.C2). `look.ts` (no three): the buttons' paint (`paintSkills`: each slot's `cooldownShare`; the
Mark blocked when a mark now would fail: beyond the colossus's `reach`, less core energy than its answer's, the answer
winding up or resting, a stagger), the colossus's moments and the shake. `SkillButton` (ui/kit) shows the ring and on the Mark
its energy cost; the touch controls paint every button each animation frame (`paintSkill`: `--ww-skill-left`,
`data-cooling`, `data-blocked`, outside React). `MarkEffects.tsx`: while the Mark is aimed (a drag, E at the cursor, an armed
click: `input.look().mark`), its reach round the Wayfarer, the place it will fall as `aimMark` snaps it, the blow's radius round
it and a line to it, ember when it would fail; once placed (`world.skills.markAt`) a teal sigil, rings, ticks and two turning triangles
popping in, and a line from the Wayfarer until `answerAt`; `support_failed` an ember crossed ring that pops up and fades over
60 steps. `BlowEffects.tsx`: through a slam's wind-up the fists glow (spheres on the model's `arm_l`, `arm_r` sockets); its
`support_fired` a white-teal flash (16 steps), a shock ring out past its radius (26), 22 stones and a wall of dust, the ground cracked for 7 s, its cracks cooling from the core's light (`cracks.ts`),
and a shake of 0.42 m faded over 36 m from the Wayfarer (none with reduced motion); a sweep's dust rolls outward along its
strip; each dash leaves a teal streak along its way, and the Wayfarer is half seen while it shields (`actors.tsx`). All of it
in a dozen instanced batches made once (`pieces.ts`), visible at none. The colossus (`ColossusActor.tsx`) plays `slam` or
`sweep` once over the walk from `support_charged`, timed so the clip's blow (0.7 and 0.6 of it) lands on the strike's step,
and `stagger` over a stagger's steps; eased in and out, the walk's weight giving way, the arms leaving their feet by its weight.

## Projectiles

Card M3.C3. `rendering/effects/projectiles.ts` (no three) and `SpitEffects.tsx` read `world.projectiles`
(combat.md#projectiles): each spit a violet ball, in its owner's mouth until `launchAt`, then on its line in an arc (1.1 m
up, 2.2 m over the middle, down on the landing circle's middle on `landAt`) with a trail of five ghosts 1.8 steps apart;
an ember ring on its landing circle's edge from its warning's start until it lands, beating faster toward the strike (the
circle's fill is the warning's, Telegraphs). Each `projectile_ended` by its `amount`: a violet splash where it landed,
sparks where a wall or a foot stopped it, a teal flash where the blade cut it; one lost with its owner simply goes. A
scream that strikes sends a violet wave out to its ring (its warned ring is the Telegraphs' ember); the Hollow it
hastens burn warm while the haste runs (`game/hollow/screamer.ts`: `hasteGlow` from the table's `haste`,
`hasteUntil`, fading over its last 30 steps). A body winding up a spit off the screen gets a violet beating chevron at
the edge toward it (hud.md, `spitters`), so each spit is traced back to the one that spat it. `effectStats()` adds
`projectiles` (balls), `landings`, `screams`, `underWay` and `flying` (the world's spits not yet landed and those
in flight: each has its ring). Five batches made once.

The siege (journey.md#the-siege): `game/colossus/SiegeRocks.tsx` puts `fallen_rocks` at `world.siege`'s place, its front
back down the road, its `break` clip held at the strikes landed (a stage a second after each, `siege.ts`), the rubble
lying 2.5 s once broken then sinking out of sight; `siegeMoment` plays the colossus's `slam` so its blow lands on each
strike (after a support's own moment), and `BlowEffects` gives each `obstacle_struck` the slam's look at the rocks
(3.5 m: flash, shock ring, crater, debris, shake). The proof: `e2e/specs/spits.spec.ts`.

## Growth

Card M4.C6: what the colossus has grown, in the run (`rendering/effects/shots.ts` pure, `game/colossus/Structures.tsx`,
`Pulse.tsx`; the trail in `game/actors.tsx`). `wornOf` puts each upgrade held (`world.upgrades`) on the sockets its `shows`
names, as the sanctuary does, and finds the structure on each as game-core builds them (colossus.md#structures). A turret
turns its `head` and `crystal` to the body its last shot flies at, plays `fire` and flashes on its socket at each
`structure_fired` (14 steps), and dims to 40 % (its glow 15 %) while `structuresStopped`. Each shot in flight is a teal
bolt with a halo: the simulation flies it from the centre, `boltAt` draws it from the socket to the body at 0.8 m, the
socket's offset shrinking with the share flown. The Resonance Pulse's wind-up plays the colossus's `pulse` (`MOMENT_CLIPS`,
the wave leaving at 0.4 of it; the lift keeps its own override), its `support_fired` a core-white ring and a teal one 7 steps
behind, spreading from 2.5 m to its radius over 40 steps; a standing Wayfarer in the wave (`inWave`) gets three rings
rising round it (45 steps). A lifted Wayfarer is carried down from the colossus's back to where the simulation set it
(`landingSpot`) over 0.9 s on an arc. Trail of Light's lines (`world.skills.trail`) glow 1 m wide with round ends, flaring
at each burn and fading over their last 18 steps (`trailGlow`). Six batches, made once, visible at none. `effectStats()`
adds `worn`, `turrets`, `dimmed`, `bolts`, `flashes`, `pulses`, `heals`, `lines`. Development: `?play&upgrades=<id>,…` and
`&held=<boon>,…` start the run holding them. The proof: `e2e/specs/growth.spec.ts`.

## Frame time

`pnpm e2e combat` (headless Chrome with the GPU, dev desktop), 2026-12-24: 60 Hollowlings on the phone at ratio 2, 125–137
draws (a kind's parts one draw each, one shadow draw a kind, the effects' batches), some 145k triangles, 13.3 ms a frame (the
display's rate). 2026-12-25 (M3.C5), 60 Hollowlings and 6 Ravagers (`&crowd=60&pursuers=6`) on the phone at ratio 1.75:
144 draws by parts, 107 by slots (a Hollowling two slots, a Ravager three, a shadow each; the Wayfarer 21 parts and 21
shadows down to 6 and 6), 156k triangles, 14.8 ms mean; the colossus's 22 parts and their shadows are the next
largest share. Under 110 asserted in `combat.spec.ts`.
`pnpm e2e spits`, 2026-12-25: 77 Screamers with 30 spits under way on the phone, 137 draws, 148k triangles, 13.3 ms at
ratio 1.5 (one run at ratio 1 measured 20.8 ms, the governor at work; the Screamers alone 17.3 ms at 1.25).
