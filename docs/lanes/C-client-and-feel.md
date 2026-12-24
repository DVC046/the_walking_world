# Lane C · Client and feel

Everything the player sees, touches and hears in the browser: `apps/client` (the shell, the kit, screens, rendering,
input, the session, the HUD, effects, sound playback).

**Owns:** `apps/client/src/**` (except `platform/`), `packages/game-data/locales/en/ui.json`.
**Shared hubs:** `apps/client/src/app/flow.ts` (one screen per line), `ui/kit/tokens.css` (roles only, additive),
`rendering/palette.ts`, `e2e/specs/<area>.spec.ts` for its screens.

**Golden rules that bite here:** React is presentational: the world is read by reference in `useFrame`, never copied
into React state; the HUD reads its projection; nothing in the client writes the world except through the
`InputFrame`. **Phone and desktop alike:** every feature works with one thumb at 390×844 and 360×640 and by mouse and
keyboard, in all four layouts (column, sideways, docked, wide); no hover-only, no two-hand gestures; touch targets ≥ 44
px. Every string through `t('…')`; colours only from the tokens and the palette; new pieces go into the kit and the
gallery first (`/ui` skill). Warnings never rely on hue alone and are never hidden by effects.

**Look before you finish:** `pnpm e2e <area>` and its screenshots on phone, small, sideways and desktop; `?lang=qps`
for long text; `?gl=webgl2` for the fallback; a real phone for feel (`pnpm dev:phone`).

**Models to look at** (read, never edit): `evobloom/apps/client` (the shell, layouts, kit, session),
`underkeep/apps/client` (an isometric follow camera, telegraphs as decals, the HUD projection).

**Docs you keep:** `docs/systems/client.md`, `input.md`; GDD 11, 13 and 14 when a screen or a control changes.

**Talks to:** A through events, the projection and the frame · B through the manifest and clips · D through the
host and the platform functions.
