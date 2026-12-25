// The cost of a full fight in the browser (cards M3.D2, M5.D2, docs/systems/performance.md), on the reference
// phone's stand-in: a `profile` build (React and three as released, the dev handle kept; fixtures/build.ts) with the
// CPU 4× slower. The Black Gate's boss phase started by the dev panel, the Ashen Maw with the Hollowlings it brings and
// a group each of Ravagers and Hollowlings for its adds, god mode on, the boss frame held: each second's frame time and
// simulation step are recorded through the fight (an annotation; the numbers go to the docs), its worst frame under
// 33 ms. And the causeway at 60 fps. Screenshots: `perf-boss`, `perf-causeway`.
import type { Page } from '@playwright/test';
import { build, buildPort, preview } from '../fixtures/build';
import { deskLoad, expectFrames } from '../fixtures/desk';
import { expect, test } from '../fixtures/test';

/** The stand-in for a mid Android of 2023 (technical-design.md#platforms): its CPU. */
const CPU_SLOWDOWN = 4;
/** The boss's worst frame on the reference phone (the card's "done when"). */
const BOSS_WORST_MS = 33;
/** 60 fps at the causeway. */
const CAUSEWAY_MS = 1000 / 60;

let stop: (() => void) | null = null;

test.use({ baseURL: `http://localhost:${buildPort('profile')}` });
// The reference phone's CPU is slowed through Chrome's own protocol, and the budgets are Chrome's (card M5.D8).
test.skip(({ browserName }) => browserName !== 'chromium', "Chrome's CPU throttling and Chrome's budgets");

test.beforeAll(async () => {
  test.setTimeout(300_000);
  await build('profile');
  stop = await preview('profile');
});

test.afterAll(() => {
  stop?.();
});

/** The CPU of the reference phone's stand-in, from now on. */
async function slow(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
}

/** The simulation's aim on a mid phone (docs/systems/simulation.md#the-cost): the desk is held to it too. */
const STEP_AIM_MS = 0.5;
/** The Black Gate's boss phase (encounters/the_black_gate.json: quiet, wave, quiet, wave, quiet, boss). */
const BOSS_PHASE = 5;
/** Seconds recorded through the fight, a second (60 frames) each. */
const SECONDS = 20;

interface Second {
  frameMs: number;
  worstMs: number;
  stepMs: number;
  stepWorstMs: number;
  draws: number;
  hollow: number;
  /** The frame governor's rung: the pixel ratio and how often the shadow is drawn (governor.ts). */
  rung: string;
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1] ?? Number.NaN;

test('the Ashen Maw with its adds: frame times and the step through the fight', async ({
  page,
  game,
  shot,
}, testInfo) => {
  test.setTimeout(240_000);
  // Slow from the first page on, as a phone is: the governor has settled on its rung by the fight (debt [M5.D6]).
  await slow(page);
  await game.play('the_black_gate', 'e2e-boss');
  await game.god();
  // Counted from before the cheat: on a loaded desk the Maw can enter before the cheat's wait returns (card M3.D3).
  const entered = game.waitFor('elite_entered', 600);
  await game.phase(BOSS_PHASE);
  await entered;
  await page.evaluate(() =>
    (window as unknown as { __game: { camera: { boss(on: boolean): void } } }).__game.camera.boss(true),
  );
  await game.spawn('ravager');
  await game.spawn('hollowling');
  const seconds: Second[] = [];
  const desk = deskLoad();
  for (let k = 0; k < SECONDS; k++) {
    const perf = await game.perf(60);
    const now = await game.state();
    seconds.push({
      frameMs: perf.frameMs,
      worstMs: perf.worstMs,
      stepMs: perf.stepMs,
      stepWorstMs: perf.stepWorstMs,
      draws: perf.drawCalls,
      hollow: now.hollow,
      rung: `${perf.pixelRatio}/${perf.shadowEvery}`,
    });
    if (k === SECONDS >> 1) await shot('perf-boss');
  }
  const busy = desk();
  const renderer = await game.renderer();
  const frame = median(seconds.map((s) => s.frameMs));
  const worst = Math.max(...seconds.map((s) => s.worstMs));
  const step = median(seconds.map((s) => s.stepMs));
  // The step's aim is the warm code's: a player meets the Maw after a whole map of the same systems, while a fresh page
  // still compiles them through the fight's first seconds (this run replayed in Node, M5.D6: 166 µs a step over its
  // first 1,200 steps, 102 µs over their second half, 45 µs warm). Held over the fight's second half, the warmer.
  const stepWarm = median(seconds.slice(SECONDS >> 1).map((s) => s.stepMs));
  const stepWorst = Math.max(...seconds.map((s) => s.stepWorstMs));
  const most = Math.max(...seconds.map((s) => s.hollow));
  const draws = Math.max(...seconds.map((s) => s.draws));
  const description = `${testInfo.project.name} ${renderer.backend}, CPU ${CPU_SLOWDOWN}×: the Maw and up to ${most} Hollow over ${SECONDS} s, frame ${frame.toFixed(1)} ms median of the seconds' means, ${worst.toFixed(1)} ms worst; step ${(step * 1000).toFixed(0)} µs median (${(stepWarm * 1000).toFixed(0)} µs over the second half),${stepWorst.toFixed(2)} ms worst; ${draws} draws at most; the governor's rungs (ratio/shadow) ${[...new Set(seconds.map((s) => s.rung))].join(' → ')}`;
  // The list reporter prints a test's output, not its annotations.
  console.log(`perf: ${description}`);
  testInfo.annotations.push({ type: 'perf', description });
  expect(most).toBeGreaterThan(10);
  expect(draws).toBeLessThanOrEqual((await game.perf(1)).budget);
  expectFrames(testInfo, "the step's median, warm", stepWarm, busy, STEP_AIM_MS);
  expectFrames(testInfo, 'the median frame', frame, busy);
  expectFrames(testInfo, 'the worst frame', worst, busy, BOSS_WORST_MS);
});

test('the causeway at 60 fps beside the walking colossus', async ({ page, game, shot }, testInfo) => {
  test.setTimeout(120_000);
  await slow(page);
  await game.play('causeway', 'e2e-causeway');
  const desk = deskLoad();
  const frames: number[] = [];
  let worst = 0;
  for (let k = 0; k < 10; k++) {
    const perf = await game.perf(60);
    frames.push(perf.frameMs);
    worst = Math.max(worst, perf.worstMs);
  }
  await shot('perf-causeway');
  const busy = desk();
  const frame = median(frames);
  const description = `${testInfo.project.name}, CPU ${CPU_SLOWDOWN}×: the causeway over 10 s, frame ${frame.toFixed(1)} ms median of the seconds' means, ${worst.toFixed(1)} ms worst`;
  console.log(`perf: ${description}`);
  testInfo.annotations.push({ type: 'perf', description });
  expectFrames(testInfo, 'the median frame', frame, busy, CAUSEWAY_MS + 0.5);
});
