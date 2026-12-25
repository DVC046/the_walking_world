// The desk's load and the frame checks (card M3.D3, docs/systems/testing.md#e2e-by-area). A frame check measures the
// wall clock, so on a desk loaded by other work (a build, another session's e2e) it measures the desk, not the game:
// each window's share of the machine's CPU busy is read with it, and a check that fails on a loaded desk is noted
// (an annotation and a line) and skipped. A check that passes counts at any load.
import { cpus } from 'node:os';
import type { TestInfo } from '@playwright/test';
import { expect } from '@playwright/test';

/** The frame budget (apps/client/src/rendering/perf/governor.ts `SLOW_MS`): slower than this, the pixel ratio falls. */
export const SLOW_MS = 20;
/** The slowest single frame allowed through a fight's first moments: a hitch past it is seen (card M3.D3). */
export const HITCH_MS = 50;
/**
 * The desk counts as loaded from this share of its CPU busy: one spec file at rest reads 20–45 % (its own browser
 * included), `--all`'s three workers 75–100 %, where single frames of 60–70 ms come from the desk alone.
 */
export const LOADED = 0.6;

function times(): { busy: number; total: number } {
  let busy = 0;
  let total = 0;
  for (const { times: t } of cpus()) {
    const all = t.user + t.nice + t.sys + t.irq + t.idle;
    total += all;
    busy += all - t.idle;
  }
  return { busy, total };
}

/** Starts reading the desk: the function gives the share of the CPU busy since (0–1, all cores). */
export function deskLoad(): () => number {
  const from = times();
  return () => {
    const now = times();
    const total = now.total - from.total;
    return total > 0 ? (now.busy - from.busy) / total : 0;
  };
}

/**
 * Expects `ms` under `budget` unless the desk was `desk` busy (≥ `LOADED`) through the window, or the engine is not
 * Chrome: the budgets are set on Chrome with its GPU, and Playwright's Firefox and WebKit builds draw far slower here (card
 * M5.D8). Then the miss is noted on the test (`load`) and in its output, and not failed.
 */
export function expectFrames(
  testInfo: TestInfo,
  what: string,
  ms: number,
  desk: number,
  budget = SLOW_MS,
): void {
  const busy = `${Math.round(desk * 100)} %`;
  const engine = testInfo.project.use.browserName ?? 'chromium';
  if (ms >= budget && (desk >= LOADED || engine !== 'chromium')) {
    const why =
      engine === 'chromium' ? `the desk ${busy} busy` : `${engine}, whose frames the budgets do not measure`;
    const note = `${what}: ${ms.toFixed(1)} ms, over ${budget} ms with ${why}: not counted`;
    testInfo.annotations.push({ type: 'load', description: note });
    console.log(`[load] ${note}`);
    return;
  }
  expect(ms, `${what} (the desk ${busy} busy)`).toBeLessThan(budget);
}
