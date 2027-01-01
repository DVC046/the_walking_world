// What the game canvas measures each frame, for `?perf`, the dev handle (`window.__game.perf()`) and the
// e2e budget check. No three here: the shell reads it without loading the 3D chunk.

import type { ShadowEvery } from './governor';
import type { SceneInventory } from './inventory';

/** Draw calls per frame, the shadow pass included, on the reference phone (docs/systems/client.md#frame-time). */
export const DRAW_CALL_BUDGET = 150;

export interface PerfStats {
  /** Frames drawn by the game canvas. */
  frames: number;
  /** The mean and the slowest frame of the last second, in ms. */
  frameMs: number;
  worstMs: number;
  drawCalls: number;
  triangles: number;
  pixelRatio: number;
  /** The sun's shadow drawn every frame (1), every other (2) or not at all (0): the governor's (governor.ts). */
  shadowEvery: ShadowEvery;
  /** The glows spill over their edges (rendering/post/Grade.tsx), or the governor has shed it. */
  bloom: boolean;
  /** The mean and the slowest simulation step of the last second, in ms (the session times each step, card M3.D2). */
  stepMs: number;
  stepWorstMs: number;
  /** `DRAW_CALL_BUDGET`, for whoever reads the numbers from outside. */
  budget: number;
}

const stats: PerfStats = {
  frames: 0,
  frameMs: 0,
  worstMs: 0,
  drawCalls: 0,
  triangles: 0,
  pixelRatio: 1,
  shadowEvery: 1,
  bloom: true,
  stepMs: 0,
  stepWorstMs: 0,
  budget: DRAW_CALL_BUDGET,
};

export function perfStats(): PerfStats {
  return { ...stats };
}

/** How often the sun's shadow is drawn now (read each frame by the light, rendering/materials/Atmosphere.tsx). */
export function shadowEvery(): ShadowEvery {
  return stats.shadowEvery;
}

/** Whether the bloom is drawn now (read each frame, rendering/post/Grade.tsx). */
export function bloomOn(): boolean {
  return stats.bloom;
}

export function notePerf(patch: Partial<PerfStats>): void {
  Object.assign(stats, patch);
}

const steps = { start: 0, count: 0, sum: 0, worst: 0 };

/** One simulation step took `ms` (at `now`): folded into the second's mean and worst, published once a second. */
export function noteStep(ms: number, now: number): void {
  steps.count++;
  steps.sum += ms;
  steps.worst = Math.max(steps.worst, ms);
  if (now - steps.start < 1000) return;
  stats.stepMs = steps.sum / steps.count;
  stats.stepWorstMs = steps.worst;
  Object.assign(steps, { start: now, count: 0, sum: 0, worst: 0 });
}

/** `?perf` shows the numbers over the game. */
export function wantsPerf(search: string): boolean {
  return new URLSearchParams(search).has('perf');
}

/** The game canvas's scene, counted (rendering/perf/inventory.ts): set while the canvas is up. */
let readScene: ((detail?: string) => SceneInventory) | null = null;

export function noteSceneReader(read: ((detail?: string) => SceneInventory) | null): void {
  readScene = read;
}

/** What the game canvas draws now (`window.__game.scene(owner?)`: that part's objects listed), or null off the play screen. */
export function sceneInventory(detail?: string): SceneInventory | null {
  return readScene?.(detail) ?? null;
}
