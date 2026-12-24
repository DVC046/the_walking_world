# Client

`apps/client`: Vite, React, zustand; three.js through React Three Fiber in a lazy chunk
(docs/architecture/technical-design.md#client). Today it is the adaptive shell: the title with its colossus diorama, Settings, the
development gallery, and the game canvas with its materials and camera, shown on the development stage, and the input (docs/systems/input.md), shown on the development
input pad (`/?input`). The session arrives with M0.C3.

## The shell

`src/app/App.tsx`: `I18nProvider` → `main.ww-app` (the whole window, `data-screen`, `data-class`, `data-layout`) → the
screen. The page never scrolls; a screen that needs it scrolls inside.

`src/app/flow.ts`: the flow store (`screen`, `go`). Screens: `title`, `settings`, `gallery` (development: `/?gallery`), `stage`
(development: `/?stage`). One line per screen.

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

`src/settings/settings.ts`: one versioned document per device (`ww.settings` in localStorage through the guarded
`platform/storage.ts`), a zustand store, `updateSettings(patch)`, `sanitize` for anything read back. Today: `language`.
Progress never lives here: it goes through the host seam (M0.D1), which takes the settings over too.

## Platform

`src/platform/`: `platform.ts` (web, android, ios, desktop: Capacitor and `window.walkingWorldDesktop` are detected by their
globals), `storage.ts`. No other code asks where it runs (ADR 0009).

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

`src/rendering/camera/` (ADR 0024): `framing.ts` holds the numbers: pitch 50°, yaw 45° (screen-up is world −X −Z), fov 30°;
the frames as ground to hold round the aim (`wake` 16 × 24 m, `explore` 13 × 19, `boss` 24 × 34; width × depth), the play area
and the Wayfarer's place per layout (slightly below centre, right of it when docked); the aim leans toward a colossus within
30 m by 0.3 of the way, at most 5 m. `rig.ts` eases the aim (rate 6/s) and the frame's distance (2.5/s), holds a colossus
moment (`startMoment`, at most 1.5 s, refused or ended while something warns at the Wayfarer), and with reduced motion cuts
instead of easing frames and moments. `FollowCamera.tsx` applies it each frame. The frame to use is the session's to say
(M0.C3); M2.C2 blends them and fades the colossus out of the way.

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
sideways at ratio 2, desktop at 1. A real phone's number comes with M0.G1 (the reference phone, playable.md).

## The dev handle

Development builds set `window.__game` (`main.tsx`): the platform, the flow store, the renderer's state and the game
canvas's numbers (`perf()`). The e2e
GameDriver reads it; it grows with the session (testing.md#the-dev-handle).

## Ports

`vite.config.ts`: client `5530 + 10 × DEV_SLOT` (`CLIENT_PORT` overrides); e2e uses `5535 + 10 × DEV_SLOT`.
