// What the game canvas measures each frame, for `?perf`, the dev handle (`window.__game.perf()`) and the
// e2e budget check. No three here: the shell reads it without loading the 3D chunk.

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
  budget: DRAW_CALL_BUDGET,
};

export function perfStats(): PerfStats {
  return { ...stats };
}

export function notePerf(patch: Partial<PerfStats>): void {
  Object.assign(stats, patch);
}

/** `?perf` shows the numbers over the game. */
export function wantsPerf(search: string): boolean {
  return new URLSearchParams(search).has('perf');
}
