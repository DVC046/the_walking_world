// Combat on screen (card M1.C1): the Hollow drawn by instances with their clips, every warning on the ground before
// its hit, the blade's arcs, the ash of the fallen; a crowd of 60 Hollowlings and 6 Ravagers within the frame budget,
// under 110 draws on the phone (one draw a material slot of a kind, card M3.C5). Screenshots per project
// (`pnpm e2e combat --all`): `combat-warning` mid-fight, `combat-crowd` with the crowd.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

interface Seen {
  step: number;
  hollow: number;
  warnings: number;
  telegraphs: number;
  trails: number;
  particles: number;
}

/** The session and what the effects drew, read in one go. */
const seen = (page: Page) =>
  page.evaluate(() => {
    const g = (
      window as unknown as {
        __game: {
          play(): { step: number; hollow: number; warnings: number } | null;
          effects(): { telegraphs: number; trails: number; particles: number };
        };
      }
    ).__game;
    const p = g.play();
    const e = g.effects();
    return {
      step: p?.step ?? 0,
      hollow: p?.hollow ?? 0,
      warnings: p?.warnings ?? 0,
      telegraphs: e.telegraphs,
      trails: e.trails,
      particles: e.particles,
    } satisfies Seen;
  });

/** The frame budget (rendering/perf/governor.ts `SLOW_MS`): slower than this, the pixel ratio falls. */
const SLOW_MS = 20;
/** A full fight's draws on the upright phone (card M3.C5): room left in the budget for the siege and the Maw. */
const CROWD_DRAWS = 110;

test('a fight beside the colossus: every warning shows on the ground before its hit', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(180_000);
  let now = await game.play('causeway', 'e2e-fight');
  // The first wave comes from behind once the colossus has walked a little; stand at its feet and wait for it.
  let warned = 0;
  let drawn = 0;
  let shotTaken = false;
  let swung = false;
  let fallen = false;
  const until = now.step + 60 * 75;
  while (now.step < until && !(shotTaken && swung && fallen && warned > 12)) {
    now = await game.moveTo(now.colossus.x, now.colossus.z - 2, { within: 2.5, steps: 20 });
    now = await game.steps(8);
    const s = await seen(page);
    if (s.warnings > 0) {
      warned++;
      if (s.telegraphs > 0) drawn++;
      if (!shotTaken && s.telegraphs >= 2) {
        await shot('combat-warning');
        shotTaken = true;
      }
    }
    swung ||= s.trails > 0;
    fallen ||= s.particles > 0;
  }
  await game.release();
  expect(warned, 'the Hollow attacked').toBeGreaterThan(12);
  // Read a frame apart from the world, a warning in its last step can be gone from the ground: nearly every look.
  expect(drawn / warned).toBeGreaterThan(0.85);
  expect(shotTaken).toBe(true);
  expect(swung, 'the blade swung').toBe(true);
  expect(fallen, 'a Hollow fell to ash').toBe(true);
});

test('a crowd of 60 Hollowlings and 6 Ravagers stays within the frame budget', async ({
  page,
  game,
  shot,
}, testInfo) => {
  test.setTimeout(120_000);
  await game.open({ query: 'play=causeway&seed=e2e-crowd&crowd=60&pursuers=6' });
  await page.waitForFunction(
    () =>
      ((window as unknown as { __game: { play(): { hollow: number } | null } }).__game.play()?.hollow ?? 0) >=
      60,
    undefined,
    { timeout: 30_000 },
  );
  // Measured as they close in, before the fight's first blows (whose hitch, the game's own, docs/project/debt.md).
  await game.steps(20);
  const perf = await game.perf(90);
  const s = await seen(page);
  await shot('combat-crowd');
  const renderer = await game.renderer();
  testInfo.annotations.push({
    type: 'perf',
    description: `${testInfo.project.name} ${renderer.backend}: ${s.hollow} Hollow, ${perf.frameMs.toFixed(1)} ms mean, ${perf.worstMs.toFixed(1)} ms worst, ${perf.drawCalls} draws, ${Math.round(perf.triangles / 1000)}k triangles, ratio ${perf.pixelRatio}`,
  });
  expect(s.hollow).toBeGreaterThan(40);
  expect(perf.drawCalls).toBeLessThanOrEqual(perf.budget);
  if (testInfo.project.name === 'phone') expect(perf.drawCalls).toBeLessThan(CROWD_DRAWS);
  expect(perf.frameMs).toBeLessThan(SLOW_MS);
});
