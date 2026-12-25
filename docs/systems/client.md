# Client

`apps/client`: Vite, React, zustand; three.js through React Three Fiber in a lazy chunk
(docs/architecture/technical-design.md#client). Today it is the adaptive shell: the title with its colossus diorama, Settings, the
development gallery, the game canvas with its materials and camera, shown on the development stage, the input (docs/systems/input.md), shown on the development
input pad (`/?input`), and the session: the Wayfarer walking a sample map beside the colossus (`/?play`).

## The shell

`src/app/App.tsx`: `I18nProvider` → `main.ww-app` (the whole window, `data-screen`, `data-class`, `data-layout`) → the
screen. The page never scrolls; a screen that needs it scrolls inside.

`src/app/flow.ts`: the flow store (`screen`, `go`, `journeys`, the `journey` under way, `rest`, `result`). Screens: `title`, `settings`, `gallery` (development:
`/?gallery`), `stage` (development: `/?stage`), `input` (development: `/?input`), `play` (development: `/?play=<sample>`), `rest` (between maps: expedition.md#on-screen), `result`.
One line per screen; the round trip: journey.md#on-screen.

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

`sky.ts` (no three) and `Atmosphere.tsx`: the light and air of the sky a map names (`MapDef.sky`; `&sky=` in development):
`amber`, `dusk`, `gate` (darker, redder). A warm low sun from the left whose shadow follows where the camera looks,
the sky's cool hemisphere light, the haze as background and fog (its reach per sky), and ash motes (140) with embers (14)
drifting round it (two instanced draws). `field.ts` and `Showcase.tsx`: the
dev stage's field of boxes, every slot in one instanced batch, round a 14 m block.

### The camera

`src/rendering/camera/` (ADR 0024): the frames, the rig, the slam held in view, the outlines: camera.md.

### The sites

`src/game/sites/` (M2.C3): the sites turned to the route with their columns of light, the pickups, the relic in hand,
with the HUD's Interact button and discovery card: sites-screen.md.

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
triangles, 13.3–13.5 ms a frame on every project (the display's 75 Hz: not the GPU's limit); phone and
sideways at ratio 2, desktop at 1. The play screen, `pnpm e2e play --all`, 2026-12-24 with the colossus's model (M0.C4): 117–121 draws (the ground's 21 batches, the Wayfarer, the colossus by node
and slot, the shadow pass), 113k–265k triangles by the screen, 13.2–13.5 ms on every project (the display's rate); with 60 Hollow, effects.md. A real phone's number comes with M0.G1 (playable.md).
The session times each `step` and `perf()` gives the second's mean and slowest (`stepMs`, `stepWorstMs`). **The
boss fight**, `pnpm e2e perf` (card M3.D2), 2026-12-25 on the phone (WebGPU, dev server): the Black Gate's boss phase
started by the dev panel, god mode, the boss frame, a group each of Ravagers and Hollowlings for the Maw's adds; up to 19
Hollow over 20 s: **13.3 ms a frame** (the median of the seconds' means; the display's rate), the worst frame 211–214 ms
(the first contact's hitch, M3.D3), 132–134 draws (the Maw's parts over the crowd's 110; under the 150 budget);
**the step 274–320 µs** (the slowest 1.1–1.3 ms), some 6× Node's for a like fight (simulation.md#the-cost): over the
0.5 ms aim on a mid phone if it holds there. Chrome clamps `performance.now` to 100 µs off a cross-origin-isolated
page and the dev server serves the code unbundled: the reading and the gap go to M3.D3 (debt.md).

## The session

`src/game/` (a lazy chunk with three). `session.ts` (no three): the `Session` owns the world, the accumulator and the input
log. Each rendered frame hands it the time that passed (`advance(dt)`); it runs whole 60 Hz steps, one `InputFrame` each from
its source (the input through the camera; a scripted player in tests), records each in the log, and after a long frame
catches up at most five steps, then drops the rest (`dropped` counts those frames). It keeps the last two states:
`view()` gives the actors between them by `alpha` (the facing by the shorter way round). A hidden tab or a pause (`setPaused`) stops it; the
time away is never caught up. A replay's session (card M2.D1, testing.md#replays) runs `speed` steps per clock step and stops at its `until`. `projection()`: hud.md; `logText()` and `hash()` replay the run with the map, the content, the seed and the
start.

`sample.ts`: `?play=<sample>` builds the map with worldgen from the game's modules: `causeway` (the default, worldgen's
sample, always its fixed layout) or a map's id, laid out by the session's seed (worldgen's `assembleMap`; the fixed layout without a seed or with `&layout=fixed`); the first Wayfarer and colossus of the content; the seed `&seed=`, else `play/<sample>`, with its
encounter (effects.md). A map that cannot be built shows one line instead. `Play.tsx`: the screen: the input attached to its surface with the touch
controls over it, the input's view from the game camera (`bridge.tsx` holds the camera for pointer rays), and on the game
canvas `SessionClock` (steps first in each frame, priority −1), then the camera, the ground and the actors (`actors.tsx`):
the Wayfarer's model with its blade on `hand_r`, run or idle by its speed; the colossus (below); the Hollow and the combat's
effects (effects.md). `live.ts` holds the session on screen outside the chunk for the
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
`ruin_wall` per pair of ruin cells, a `broken_pillar` on one alone, a `dead_tree` on `t`; variants and quarter turns from a stream named by the map. Tiles stand `SURFACE` (0.04 m, the kit's,
held by a test) low. The roles name the Marches' pieces (`MARCHES_KIT`).
`models.ts` loads the manifest and each glb once for the page (`ww:assets` empties the cache in development) and bakes a
piece's look into one geometry per slot. `Ground.tsx` draws them by instances, one batch per piece, variant and slot
(23 for the Marches) over a wide plain of ash; a module is ~58k triangles, so when the camera has moved 0.75 m each
batch is refilled with only the pieces whose cell meets the view (the view's corners at ground and cliff height, then
the frustum), tall ones 5 m beyond it for their shadows. `Landmarks.tsx`: the map's landmark (`Sample.look`) on its
anchors (`layLandmarks`), its length along the route, never culled: only the fog takes it.

## The dev handle

Development builds set `window.__game` (`main.tsx`): the platform, the flow store, the renderer's state, the game
canvas's numbers (`perf()`), `effects()` (effects.md), and the session's: `play()` (its projection, null off the play screen), `log()` (the input log as
text), `hash()`, `sessions()` (on screen now, entered since the page loaded), `profile()`, `saves()`, `dev` (testing.md#the-dev-panel). The e2e
GameDriver reads it (testing.md#the-dev-handle).

## Ports

`vite.config.ts`: client `5530 + 10 × DEV_SLOT` (`CLIENT_PORT` overrides); e2e uses `5535 + 10 × DEV_SLOT`.
