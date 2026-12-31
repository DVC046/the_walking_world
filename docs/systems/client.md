# Client

`apps/client`: Vite, React, zustand; three.js through React Three Fiber in a lazy chunk
(docs/architecture/technical-design.md#client); the input: docs/systems/input.md.

## The shell

`src/app/App.tsx`: `I18nProvider` → `main.ww-app` (the window, `data-screen`, `data-class`, `data-layout`) → the
screen. The page never scrolls; a screen that needs it scrolls inside.

`src/app/flow.ts`: the flow store (`screen`, `go`, `journeys`, `chosen`, the `journey` under way, `rest`, `result`). Screens: `site` (site.md), `title`, `settings`, `gallery`, `stage`,
`input` (development: `/?<name>`), `play` (development: `/?play=<sample>`, loading: site.md), `journeys`, `rest`, `sanctuary` and `archive` (expedition.md), `awakening`, `ending` and `memory` (story.md), `result`.
One line per screen; round trip: journey.md#on-screen.

## Screen classes

`src/app/screen-class.ts` (ADR 0008): the viewport gives `phone` (short side < 600), `tablet` (width < 1100) or `desktop`, and
one of four layouts: `column`, `sideways`, `wide`, `docked`. CSS reads `[data-layout='…']`; a component reads `useScreen()`
only when it renders something different. It follows the window live (turning a phone, resizing a desktop window).

Rules: safe areas through `env(safe-area-inset-*)`; heights in `dvh`; logical properties; no fixed pixel widths beyond
the tokens.

## The kit

`src/ui/kit/` (ADR 0011, docs/game/13-ui-ux.md), all of it at `/?gallery`:

- `tokens.css`: every colour, size and duration as `--ww-*`: the palette and its roles
  (life, vitality, energy, warning, danger, hollow, rare, relic, the boon targets). Reduced motion sets the durations to zero. A test
  refuses colour literals elsewhere in the client.
- `kit.css` and `kit.tsx`: buttons, chips, meters, panels, toggles, options, `BoonCard` (target, rarity, icon, name, one line,
  rank). Pieces take translated strings; they hold no text and no state of the game.
- `icons.tsx`: line icons as inline SVG (docs/game/compendium/ui-and-audio.md#icons).
- `format.ts`: numbers and class names. `ink/`: the brush layer (ink.md).

Fonts: Cinzel (titles, numbers) and Nunito Sans (text) through `@fontsource` in `main.tsx`. A new piece joins the gallery in
the same change; `pnpm e2e ui-gallery` checks that it fits every screen and that buttons are at least 44 px.

## Settings

`src/settings/settings.ts` and the settings screen: docs/systems/settings.md.

## Platform

`src/platform/`: `platform.ts` (web, android, ios, desktop: Capacitor and `window.walkingWorldDesktop` are detected by their
globals), `host.ts` and `storage.ts` (the host of the visit and its stores: docs/systems/host.md). No other code asks where it runs (ADR 0009).

### Offline

`platform/sw.ts` (M5.D1), the service worker: `vite build`'s `ww-offline` (vite.config.ts) writes it to `/sw.js` after the
models, headed by the build's files (no sourcemaps) and their hash, `VERSION`. At install it caches them all in
`ww-<VERSION>`, then answers from it first (a page address: `/index.html`), the rest from the network.
`platform/offline.ts` registers it in a production build on the web only, once the title has drawn (or after 10 s: its
install fetches the whole build and must not share the line with the first load); a new version installs and waits for the title
(`safeToUpdate`), takes over and the page reloads: never in a map. Installing: the manifest's PNG and maskable icons, the
browser's own prompt. e2e `offline` runs on a build (testing.md).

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
flare) lights a glow slot; `dress(root)` gives a loaded glb's meshes the library's material of their slot (a texture: reworks.md). The title's
diorama too. `kitMaterial(name, lit)` (M5.D6): many slots one draw, a vertex its slot's
look and (lit) light.

`sky.ts` (no three) and `Atmosphere.tsx`: the light and air of the sky a map names (`MapDef.sky`; `&sky=` in development):
`amber`, `dusk`, `gate` (darker, redder). A warm low sun from the left whose shadow follows where the camera looks,
the sky's cool hemisphere light, the haze as background and fog (its reach per sky), and ash motes (140) with embers (14)
drifting round it (two instanced draws). `field.ts` and `Showcase.tsx`: the
dev stage's field of boxes, every slot in one instanced batch, round a 14 m block.

### The camera

`src/rendering/camera/` (ADR 0024): the frames, the rig, the slam held in view, the outlines: camera.md.

### The sites and the boss

`src/game/sites/` (M2.C3): the sites with their light columns, the pickups, the relic in hand, the Interact button
and the find's card: sites-screen.md. `src/game/boss/` (M3.C2): boss-screen.md.

### The game canvas

`src/game/GameCanvas.tsx`: one lazy canvas; its props are `follow` (read every frame: the Wayfarer, the colossus, the frame,
whether something threatens), an optional `rig`, the `sky`, and its children (the session's map and actors, M0.C3). The
camera moves first each frame, then the atmosphere follows where it looks. `rendering/perf/`: `PerfProbe` reads the draw
calls and triangles of each frame (the shadow pass included; three's counters reset by hand, R3F renders outside three's loop),
times the frames, and `governor.ts` gives up the shadow's rate and the pixel ratio when they run long
(performance.md#the-frame-governor). `stats.ts` (no three) holds the numbers and `DRAW_CALL_BUDGET` (150 a frame, shadows
included); `?perf` lays them over the canvas, `window.__game.perf()` returns them, `window.__game.scene(part?)` counts the
objects drawn (`inventory.ts`). An empty instanced batch is hidden once drawn (`instances.ts`).

`/?stage` (development, `ui/screens/Stage.tsx`): the showcase on the game canvas with buttons for the three frames and a
colossus moment; `&frame=explore` starts in another frame. e2e `stage` checks it on both backends.

### Frame time

`perf()` also gives the step's second mean and slowest (`stepMs`, `stepWorstMs`). What a frame costs, on the desk and on the
reference phone's stand-in (the `profile` build at 4× CPU), and the first load: performance.md.

## The session

`src/game/` (a lazy chunk with three). `session.ts` (no three): the `Session` owns the world, the accumulator and the input
log. Each rendered frame hands it the time that passed (`advance(dt)`); it runs whole 60 Hz steps, one `InputFrame` each from
its source (the input through the camera; a scripted player in tests), records each in the log, and after a long frame
catches up at most five steps, then drops the rest (`dropped` counts those frames). It keeps the last two states:
`view()` gives the actors between them by `alpha`. A hidden tab or a pause (`setPaused`) stops it; the
time away is never caught up. A replay's session (card M2.D1, testing.md#replays) runs `speed` steps per clock step and stops at its `until`. A boon offer: hud.md#the-boon-choice. `projection()`: hud.md; `logText()` and `hash()` replay the run with the map, the content, the seed and the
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
motion. The body is drawn one skinned mesh on the lit kit (`merge.ts`, M5.D6); each moving node fades, by a hash of its
bones' opacity (never transparent: no pipeline built mid-run), when the line from the camera to the Wayfarer crosses
its box, or the line to a boss on the field or to the siege's rocks (`sight.ts`, M5.C4). Every number is in `tuning.ts`.

### The map

`src/rendering/map/`: `pieces.ts` (no three) lays a map's cells out as the ground kit's pieces by the legend:
a ground tile under every open cell (ash and drift: `ash_ground`, the road: `stone_path`), `cliff` on cliff, a
`ruin_wall` per pair of ruin cells, a `broken_pillar` on one alone, a `dead_tree` on `t`; variants and quarter turns from a stream named by the map. Tiles stand `SURFACE` (0.04 m, the kit's,
held by a test) low. The roles name the Marches' pieces (`MARCHES_KIT`).
`models.ts` loads the manifest and each glb once for the page (`ww:assets` empties the cache in development) and bakes a
piece's look into one geometry per slot. `Ground.tsx` draws them by instances, one batch a family of roles (four,
M5.D6) over a wide plain of ash: a family's looks one geometry on the kit, each vertex
tagged with its look; an instance's `pick` keeps its look's vertices. A module is ~58k triangles, so when the camera
has moved 0.75 m each batch is refilled with the pieces whose cell meets the view (its corners at ground and cliff height, then the frustum), tall ones 5 m beyond it for their shadows. `Landmarks.tsx`: the map's landmark (`Sample.look`) on its
anchors (`layLandmarks`) along the route, on the kit, never culled: only the fog takes it.

## The dev handle

Development builds set `window.__game` (`main.tsx`, each member described there): the platform, the flow, the renderer,
`perf()`, the session's `play()`, `log()`, `hash()`, the profile, the saves, `dev` (testing.md#the-dev-panel). The e2e GameDriver reads it (testing.md#the-dev-handle).

## Ports

`vite.config.ts`: client `5530 + 10 × DEV_SLOT` (`CLIENT_PORT` overrides); e2e uses `5535 + 10 × DEV_SLOT`, its builds' previews 5537–5539 (testing.md#e2e-by-area).
