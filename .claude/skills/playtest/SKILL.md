---
name: playtest
description: Run and look at The Walking World — e2e specs by area with their screenshots, the interface gallery, the dev handle window.__game, the scripted players, the pseudo-locale and the WebGL 2 fallback — to verify a change visually or reproduce a bug. Use for "run the game", "take screenshots", "does it work on a phone", "check the HUD", "playtest the boon choice".
---

# Playtesting

Specs and tiers: docs/systems/testing.md.

## Quick looks

```bash
pnpm e2e smoke              # the title on the phone, renderer → screenshots/e2e-smoke-*.png
pnpm e2e smoke --all        # … on every screen: phone, small, sideways, tablet, desktop, WebGL 2
pnpm e2e ui-gallery         # every kit piece → screenshots/e2e-ui-gallery*.png
```

Read the screenshots of the specs you ran (they are the visual check); look at few images.

## By hand (the user's machine)

`pnpm dev` → http://localhost:<5530+10·slot>. URL switches: `?gallery` (development), `?lang=qps`,
`?gl=webgl2`; later `?play=<sample>` (M0.C3) and `?perf` (M0.C1). The switches and the dev handle's
methods are listed in docs/project/playable.md as they arrive. Look at a phone layout and a desktop layout each time; feel
needs a real phone (docs/project/setup.md#a-phone).

## Driving the game

The dev handle `window.__game` (development builds) and the `GameDriver` fixture (it plays from M0.D3): open a
sample map, move to a place, mark a group, read the state. Prefer a focused spec over clicking around.

## The scripted players

From M1.D1: three profiles (guardian, careless, random) play maps headless in `packages/game-core`
(`*.slow.test.ts`, `pnpm balance` from M1.D1) and report clear rate, time, damage taken, the colossus's lowest vitality and marks per minute. Diagnose a stuck run with a throwaway test that starts at that step
and logs the state.

## Rules

- e2e runs on dedicated ports (5535 + 10·slot); never edit client files while it runs.
- The fixture fails on any page or console error: fix the error, don't silence it.
- Nothing you ran goes unnoted (CLAUDE.md golden rule 13), in the same session: what a human should
  check and what you found in docs/project/playtest.md (one line each); docs/project/playable.md
  when what plays differs from it (a `> ⚠ Stale …` mark there is yours to fill: a new dated section
  from what you saw, then delete the mark); what still fails in a task card (docs/project/workflow.md#open-items-go-to-a-card). Commit, push.
