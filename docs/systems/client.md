# Client

`apps/client`: Vite, React, zustand; three.js through React Three Fiber in a lazy chunk
(docs/architecture/technical-design.md#client). Today it is the adaptive shell: the title with its colossus diorama, Settings, the
development gallery, the game canvas with its materials and camera, shown on the development stage, the input (docs/systems/input.md), shown on the development
input pad (`/?input`), and the session: the Wayfarer walking a sample map beside the colossus (`/?play`).

## The shell

`src/app/App.tsx`: `I18nProvider` → `main.ww-app` (the whole window, `data-screen`, `data-class`, `data-layout`) → the
screen. The page never scrolls; a screen that needs it scrolls inside.

`src/app/flow.ts`: the flow store (`screen`, `go`). Screens: `title`, `settings`, `gallery` (development: `/?gallery`), `stage`
(development: `/?stage`), `input` (development: `/?input`), `play` (development: `/?play=<sample>`; the title opens it with M1.C4).
One line per screen.

## Screen classes

`src/app/screen-class.ts` (ADR 0008): the viewport gives `phone` (short side < 600), `tablet` (width < 1100) or `desktop`, and
one of four layouts: `column`, `sideways`, `wide`, `docked`. CSS reads `[data-layout='…']`; a component reads `useScreen()`
only when it renders something different. It follows the window live (turning a phone, resizing a desktop window).

Rules: safe areas through `env(safe-area-inset-*)`; heights in `dvh`; logical properties; no fixed pixel widths beyond
the tokens.

## The kit

`src/ui/kit/` (ADR 0011, docs/game/13-ui-ux.md), all of it at `/?gallery`:

- `tokens.css`: every colour, size and duration as `--ww-*`: basalt and ash, the teal resonance action, pale gold, the
  roles (life, vitality, energy, warning, danger, hollow, rare, relic, the two boon targets). Reduced motion sets the durations to zero. A test
  refuses colour literals elsewhere in the client.
- `kit.css` and `kit.tsx`: buttons, chips, meters, panels, toggles, options, `BoonCard` (target, rarity, icon, name, one line,
  rank). Pieces take translated strings; they hold no text and no state of the game.
- `icons.tsx`: line icons as inline SVG (docs/game/compendium/ui-and-audio.md#icons).
- `format.ts`: numbers and class names.

Fonts: Cinzel (titles, numbers) and Nunito Sans (text) through `@fontsource` in `main.tsx`. A new piece joins the gallery in
the same change; `pnpm e2e ui-gallery` checks that it fits every screen and that buttons are at least 44 px.

## Settings

`src/settings/settings.ts`: the profile's settings in a zustand store, taken from the host before the first render;
`updateSettings(patch)` hands them back to it (docs/systems/host.md#in-the-client). Today: `language`.

## Platform

`src/platform/`: `platform.ts` (web, android, ios, desktop: Capacitor and `window.walkingWorldDesktop` are detected by their
globals), `host.ts` and `storage.ts` (the host of the visit and its stores: docs/systems/host.md). No other code asks where it runs (ADR 0009).

## Rendering

`src/rendering/palette.ts`: the scene's colours. Everything with three in it loads in a lazy chunk; `rendering/probe/canvas.tsx`
gives every canvas the same `WebGPURenderer` (WebGL 2 with `?gl=webgl2`), registers three/webgpu's classes for JSX, and a
boundary that hides the scene when there is no 3D context. `probe/probe-store.ts` keeps the backend and a frame count without
importing three.

### Materials

`src/rendering/materials/`: `looks.ts` (no three) gives each `MATERIAL_SLOTS` slot its colour from the palette or a mix of two,
roughness and metalness, and for a glow slot its light and how dark it goes when out; the asset sheets read the same table
(`tools/pipeline/src/looks.ts`), so a sheet shows what the game draws. `library.ts`: `materials()` builds one flat-shaded
`MeshStandardNodeMaterial` per slot once, shared by every canvas; `glow(slot).value` (a TSL uniform: 0 out, 1 full, above 1 a
flare) lights a glow slot; `dress(root)` gives a loaded glb's meshes the library's material named by their slot. The title's
diorama draws in it too.

`sky.ts` (no three) and `Atmosphere.tsx`: the light and air of a map: `dusk` (the Ashen Marches) and `gate` (darker, redder).
One warm low sun (about 30° up, from the screen's left) whose shadow follows the point the camera looks at, the sky's cool
hemisphere light in the shade, the haze as background and fog that starts 12 m beyond that point and is whole at 70 m, and
ash motes (140) with embers (14) drifting in a box round it, two instanced draws. `field.ts` and `Showcase.tsx`: the
development stage's field of boxes, every slot in one instanced batch, round a 14 m block.

### The camera

`src/rendering/camera/` (ADR 0024): `framing.ts` holds the numbers: pitch 50°, yaw 225° (screen-up is world +X +Z: the route runs up the screen), fov 30°;
the frames as ground to hold round the aim (`wake` 16 × 24 m, `explore` 13 × 19, `boss` 24 × 34; width × depth), the play area
and the Wayfarer's place per layout (slightly below centre, right of it when docked), and the share of each frame a layout holds (the upright phone 0.65: the Wayfarer reads); the aim leans toward a colossus within
30 m by 0.3 of the way, at most 5 m. `rig.ts` eases the aim (rate 6/s) and the frame's distance (2.5/s), holds a colossus
moment (`startMoment`, at most 1.5 s, refused or ended while something warns at the Wayfarer), and with reduced motion cuts
instead of easing frames and moments. `FollowCamera.tsx` applies it each frame. The frame to use is the session's to say
(M0.C3); M2.C2 blends them. The colossus fades its own parts out of the way (below).

### The game canvas

`src/game/GameCanvas.tsx`: one lazy canvas; its props are `follow` (read every frame: the Wayfarer, the colossus, the frame,
whether something threatens), an optional `rig`, the `sky`, and its children (the session's map and actors, M0.C3). The
camera moves first each frame, then the atmosphere follows where it looks. `rendering/perf/`: `PerfProbe` reads the draw
calls and triangles of each frame (the shadow pass included; three's counters reset by hand, R3F renders outside three's loop),
times the frames, and `governor.ts` sets the pixel ratio: the device's, at most 2, down a quarter per 30 frames averaging over
20 ms, to 1 at least; up again after six quick windows (under 12 ms). `stats.ts` (no three) holds the numbers and
`DRAW_CALL_BUDGET` (150 a frame, shadows included); `?perf` lays them over the canvas, `window.__game.perf()` returns them.

`/?stage` (development, `ui/screens/Stage.tsx`): the showcase on the game canvas with buttons for the three frames and a
colossus moment; `&frame=explore` starts in another frame. e2e `stage` checks it on both backends.

### Frame time

The stage, `pnpm e2e stage` (headless Chrome with the GPU, dev desktop), 2026-12-24: 65 draws (35 and the shadow pass), 8k
triangles, 13.3–13.5 ms a frame on every project, which is the display's 75 Hz: the GPU is not the limit there; phone and
sideways at ratio 2, desktop at 1. The play screen, `pnpm e2e play --all`, 2026-12-24 with the colossus's model (M0.C4): 117–121 draws (the ground's 21 batches, the Wayfarer, the colossus by node
and slot, the shadow pass), 113k–265k triangles by the screen, 13.2–13.5 ms on every project (the display's rate again). With
the Hollow (M1.C1), `pnpm e2e combat`, 2026-12-24: 60 Hollowlings on the phone at ratio 2, 125–137 draws (each kind one draw a
part, one shadow draw a kind, the effects' batches), some 145k triangles, 13.3 ms (the display's rate); a Ravager's nine parts
bring a mixed fight near the 150 budget (debt.md, M3.D2). A real phone's number comes with M0.G1 (the reference phone, playable.md).

## The session

`src/game/` (a lazy chunk with three). `session.ts` (no three): the `Session` owns the world, the accumulator and the input
log. Each rendered frame hands it the time that passed (`advance(dt)`); it runs whole 60 Hz steps, one `InputFrame` each from
its source (the input through the camera; a scripted player in tests), records each in the log, and after a long frame
catches up at most five steps, then drops the rest (`dropped` counts those frames). It keeps the last two states:
`view()` gives the actors between them by `alpha` (the facing by the shorter way round). A hidden tab pauses it and the
time away is never caught up. `projection()` is the world in brief (the map and its route, the step, the Wayfarer, the
colossus, ended, paused, logged); `logText()` and `hash()` replay the run with the map, the content, the seed and the start
(`session.test.ts` replays one through `run`). `events` holds the events of the steps the last `advance` ran (the
simulation's own objects in a reused array) and `now` the time drawn in steps (`world.step − 1 + alpha`): what the combat's
effects read; the projection adds the Hollow alive and the warnings under way.

`sample.ts`: `?play=<sample>` builds the map with worldgen from the game's modules: `causeway` (the default, worldgen's
sample) or a map's id (its fixed layout); the first Wayfarer and colossus of the content; the seed `&seed=`, else `play/<sample>`; the map's
encounter (the causeway: its region's first map's), or with `&crowd=<n>` a script of one group of n swarm Hollow sent at once
(at most 60: the frame-time check). A map that cannot be built shows one line instead. `Play.tsx`: the screen: the input attached to its surface with the touch
controls over it, the input's view from the game camera (`bridge.tsx` holds the camera for pointer rays), and on the game
canvas `SessionClock` (steps first in each frame, priority −1), then the camera, the ground and the actors (`actors.tsx`):
the Wayfarer's model with its blade on `hand_r`, run or idle by its speed; the colossus (below); the Hollow and the combat's
effects (below), the hurt edge over the canvas. `live.ts` holds the session on screen outside the chunk for the
dev handle; leaving the screen detaches the input, disposes the batches and stops the mixers.

### The colossus

`src/game/colossus/` (card M0.C4, ADR 0015): `ColossusActor.tsx` draws the Last Pilgrim's model on the interpolated pose
(the view carries the distance walked and the speed too). The `walk` clip is not played in time but set to the stride's
phase (distance ÷ stride, offset half a swing so its footfalls land with the simulation's), so its sway and bob follow the
gait and stop when the body stops; it blends into `idle` by speed. After the clips, each limb node (on the data's foot
nearest its joint) is aimed at its foot as the simulation places it (`pose.ts`): standing where it stands, in the air eased
from where it left to where it lands and lifted at mid-swing; the limb is rigid, its joint rises or sinks so it reaches.
The feet never slide (pose.test.ts). A foot that lands (air → standing)
raises a dust ring (a pool of 8) and a light camera shake that fades with the distance from the Wayfarer, none with reduced
motion. Each moving node with its own copies of its materials fades when the line from the camera to the Wayfarer crosses
its box. Every number is in `tuning.ts`.

### The map

`src/rendering/map/`: `pieces.ts` (no three) lays a map's cells out as the ground kit's pieces by the legend:
a ground tile under every open cell (ash and drift: `ash_ground`, the road: `stone_path`), `cliff` on cliff, a
`ruin_wall` per pair of ruin cells, a `broken_pillar` on one alone, a `dead_tree` on `t`; variants and quarter turns from a stream named by the map, so a map always looks the same. Tiles stand `SURFACE` (0.04 m, the kit's,
held by a test) low. The roles name the Ashen Marches' pieces (`MARCHES_KIT`) until a region names its own.
`models.ts` loads the manifest and each glb once for the page (`ww:assets` empties the cache in development) and bakes a
piece's look into one geometry per slot. `Ground.tsx` draws them by instances, one batch per piece, variant and slot
(23 for the Marches), over a wide plain of ash; a module is some 58k triangles, so when the camera has moved 0.75 m each
batch is refilled with only the pieces whose cell meets the view (the view's corners on the ground and at cliff height, then
the frustum), tall ones 5 m beyond it for their shadows.

### Combat on screen

Card M1.C1. `src/game/hollow/`: `bake.ts` samples each clip of a Hollow's model once at 25 keys into every part's matrix
(the parts are rigid on their nodes), so `HollowCrowd.tsx` draws each kind of the encounter by instances, one batch per
part, only the biggest casting a shadow, from the Hollow's table each frame (positions eased back by the velocity between
steps). `pose.ts` (no three) picks each body's clip from the state: its move clip looped by the distance walked,
`<attack>_wind` stretched over exactly the warning (the attack's kind found by the shape it shows: no content id),
`<attack>` for 18 steps after the strike, `hurt` and a white flash for 12 steps after a `hit`; the wind tints the body
violet (the tell). A fallen body stays where it fell (a ring of 24 a kind): `die` over 36 steps, then it sinks for 24.

`src/rendering/effects/` (each reads a `CombatFeed`: the world, the frame's events, `now`; `feed.ts` has no three):
`Telegraphs.tsx` draws every attack still warning (`telegraph.ts`) as its shape on the ground at once, faint and whole, and
a fill in world-space stripes growing from its origin to that edge, gone on the strike's step; ember for harm (any Hollow's,
or harm to the Wayfarer), teal for the colossus's help; one batch of two draws per unit shape (`shapes.ts`: slices of a
disc, a strip), the circle and the line made at once. `Trails.tsx`: a teal crescent over each swing's arc (the core's
colour on a critical), a ring running out for a blow round the Wayfarer. `Particles.tsx`: a fallen body's ash flakes and
violet wisp from two pools (`pool.ts`). `HurtEdge.tsx`: a red edge (a DOM layer of its own; the canvas writes only its
opacity) for 24 steps after `wayfarer_hurt`. Nothing is allocated per frame; every batch is made when the screen opens and
stays visible with no instances (a draw of none is skipped and not counted), so no pipeline is built mid-fight.
`effectStats()` counts what was drawn (the dev handle's `effects()`). The proof: `e2e/specs/combat.spec.ts`.

## The dev handle

Development builds set `window.__game` (`main.tsx`): the platform, the flow store, the renderer's state, the game
canvas's numbers (`perf()`), what the combat's effects drew (`effects()`), and the session's: `play()` (its projection, null off the play screen), `log()` (the input log as
text), `hash()`, `sessions()` (on screen now, entered since the page loaded), `profile()`, `saves()`. The e2e
GameDriver reads it; it grows with the session (testing.md#the-dev-handle).

## Ports

`vite.config.ts`: client `5530 + 10 × DEV_SLOT` (`CLIENT_PORT` overrides); e2e uses `5535 + 10 × DEV_SLOT`.
