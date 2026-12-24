# Combat on screen

The Hollow and the combat's effects on the game canvas (card M1.C1), in the client (client.md#the-session): they read the
session and never write the world. The proof is `e2e/specs/combat.spec.ts`; the numbers below come from it.

## The feed

The `Session` (`apps/client/src/game/session.ts`) keeps `events`, the events of the steps its last `advance` ran (the
simulation's own objects in a reused array), and `now`, the time drawn in steps (`world.step − 1 + alpha`): a warning that
started on step w and strikes on s is (now − w) / (s − w) filled, whole once its strike's step has run. Its projection adds
the Hollow alive and the warnings under way. `?play` plays the map's encounter (the sample causeway: its region's first
map's); `&crowd=<n>` replaces it with one group of n swarm Hollow sent at once (at most 60), for the frame-time check.

## The Hollow

`src/game/hollow/`: `bake.ts` samples each clip of a Hollow's model once at 25 keys into every part's matrix
(the parts are rigid on their nodes), so `HollowCrowd.tsx` draws each kind of the encounter by instances, one batch per
part, only the biggest casting a shadow, from the Hollow's table each frame (positions eased back by the velocity between
steps). `pose.ts` (no three) picks each body's clip from the state: its move clip looped by the distance walked,
`<attack>_wind` stretched over exactly the warning (the attack's kind found by the shape it shows: no content id),
`<attack>` for 18 steps after the strike, `hurt` and a white flash for 12 steps after a `hit`; the wind tints the body
violet (the tell). A fallen body stays where it fell (a ring of 24 a kind): `die` over 36 steps, then it sinks for 24.

## The effects

`src/rendering/effects/` (each reads a `CombatFeed`: the world, the frame's events, `now`; `feed.ts` has no three):
`Telegraphs.tsx` draws every attack still warning (`telegraph.ts`) as its shape on the ground at once, faint and whole, and
a fill in world-space stripes growing from its origin to that edge, gone on the strike's step; ember for harm (any Hollow's,
or harm to the Wayfarer), teal for the colossus's help; one batch of two draws per unit shape (`shapes.ts`: slices of a
disc, a strip), the circle and the line made at once. `Trails.tsx`: a teal crescent over each swing's arc (the core's
colour on a critical), a ring running out for a blow round the Wayfarer. `Particles.tsx`: a fallen body's ash flakes and
violet wisp from two pools (`pool.ts`). `HurtEdge.tsx`: a red edge (a DOM layer of its own; the canvas writes only its
opacity) for 24 steps after `wayfarer_hurt`. Nothing is allocated per frame; every batch is made when the screen opens and
stays visible with no instances (a draw of none is skipped and not counted), so no pipeline is built mid-fight.
`effectStats()` counts what was drawn (the dev handle's `effects()`).

## Frame time

`pnpm e2e combat` (headless Chrome with the GPU, dev desktop), 2026-12-24: 60 Hollowlings on the phone at ratio 2, 125–137
draws (a kind's parts one draw each, one shadow draw a kind, the effects' batches), some 145k triangles, 13.3 ms a frame (the
display's rate). A Ravager's nine parts and its shadow bring a mixed fight near the 150 budget (debt.md, M3.D2).
