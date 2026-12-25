// What the follow camera did in its last frame, for the dev handle (`window.__game.camera`, main.tsx) and e2e: the
// frame it holds, whether it holds a moment or a slam, and where the Wayfarer and the last slam's strike and fists fall on the screen
// (normalised device coordinates: −1 to 1 across and up, the canvas's edges). And its one test hook: the boss frame,
// until a mini-boss calls for it (M3). Written by `FollowCamera.tsx` and the play screen; no three here.
import type { Frame } from './framing';

interface Screen {
  x: number;
  y: number;
}

export const cameraStats = {
  frame: 'wake' as Frame,
  /** A colossus moment holds the view; points beside the Wayfarer (a slam) hold it. */
  moment: false,
  showing: false,
  /** The aim glides close behind a recall's flight (card M5.C4). */
  glide: false,
  /** The Wayfarer's middle on the screen. */
  wayfarer: { x: 0, y: 0 } as Screen,
  /** The last slam (cues.ts) in the world and on the screen this frame: its strike on the ground and the fists. */
  slam: null as null | { strike: { x: number; z: number }; fists: { x: number; y: number; z: number } },
  slamScreen: null as null | { strike: Screen; fists: Screen },
};

export const cameraHooks = {
  /** The boss frame wanted (a test hook: `window.__game.camera.boss(true)`). */
  boss: false,
};

/** The dev handle's `camera`. */
export const cameraHandle = {
  stats: () => structuredClone(cameraStats),
  boss: (on: boolean) => {
    cameraHooks.boss = on;
  },
};
