# Client

`apps/client`: Vite, React, zustand; three.js through React Three Fiber in a lazy chunk
(docs/architecture/technical-design.md#client). Today it is the adaptive shell: the title with its colossus diorama, Settings and the
development gallery. The game canvas and materials arrive with M0.C1, input with M0.C2, the session with M0.C3.

## The shell

`src/app/App.tsx`: `I18nProvider` → `main.ww-app` (the whole window, `data-screen`, `data-class`, `data-layout`) → the
screen. The page never scrolls; a screen that needs it scrolls inside.

`src/app/flow.ts`: the flow store (`screen`, `go`). Screens: `title`, `settings`, `gallery` (development: `/?gallery`). One
line per screen.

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

`src/rendering/palette.ts`: the scene's colours. `src/rendering/title/`: `layout.ts` (the title plain as numbers from named
`Rng` forks, tested) and `TitleCanvas.tsx` (lazy; the colossus knuckle-walking with its shrine and pulsing core, the Wayfarer, passing pillars and embers from primitives on
`WebGPURenderer`, WebGL 2 with `?gl=webgl2`). With reduced motion it draws once and holds still.
`src/rendering/probe/probe-store.ts` keeps the backend and a frame count without importing three. The diorama is a stand-in, not
an asset; M0.C1 and M0.B4 replace it.

## The dev handle

Development builds set `window.__game` (`main.tsx`): the platform, the flow store and the renderer's state. The e2e
GameDriver reads it; it grows with the session (testing.md#the-dev-handle).

## Ports

`vite.config.ts`: client `5530 + 10 × DEV_SLOT` (`CLIENT_PORT` overrides); e2e uses `5535 + 10 × DEV_SLOT`.
