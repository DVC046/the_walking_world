// Combat on screen (card M1.C1): the Hollow drawn by instances with their clips, every warning on the ground before
// its hit, the blade's arcs, the ash of the fallen; a crowd of 60 Hollowlings and 6 Ravagers within the frame budget,
// under 110 draws on the phone (one draw a material slot of a kind, card M3.C5); the crowd's first contact with no
// frame over 50 ms (card M3.D3); a Ravager's charge clip over its run (card M5.C4). Screenshots per project
// (`pnpm e2e combat --all`): `combat-warning` mid-fight, `combat-crowd` with the crowd, `combat-charge` mid-run. The frame checks read the desk's load (fixtures/desk.ts).
import type { Page } from '@playwright/test';
import { deskLoad, expectFrames, HITCH_MS } from '../fixtures/desk';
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
  // Bounded by steps, not by looks: a loaded desk looks fewer times in as many steps (card M3.D3).
  const until = now.step + 60 * 120;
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

test("a Ravager's charge: its run played over the simulation's run, not after the strike", async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(180_000);
  let now = await game.play('causeway', 'e2e-charge');
  await game.god();
  const runs = () =>
    page.evaluate(
      () => (window as unknown as { __game: { effects(): { runs: number } } }).__game.effects().runs,
    );
  // Ravagers go for the colossus's legs and charge them from their line: sent beside it until one runs, the camera
  // pulled back (its boss frame's hook) to hold the legs and the ground round them.
  await page.evaluate(() =>
    (window as unknown as { __game: { camera: { boss(on: boolean): void } } }).__game.camera.boss(true),
  );
  let ran = false;
  const until = now.step + 60 * 90;
  for (let k = 0; !ran && now.step < until; k++) {
    if (k % 20 === 0) await game.spawn('ravager');
    now = await game.moveTo(now.colossus.x - 5, now.colossus.z + 5, { within: 3, steps: 10 });
    for (let j = 0; j < 20 && !ran; j++) ran = (await runs()) > 0;
    if (ran) await shot('combat-charge');
    now = await game.state();
  }
  await game.release();
  await page.evaluate(() =>
    (window as unknown as { __game: { camera: { boss(on: boolean): void } } }).__game.camera.boss(false),
  );
  expect(ran, 'a Ravager ran its charge').toBe(true);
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
  // Measured as they close in; the first contact's frames: the next test.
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
  expectFrames(testInfo, 'the mean frame', perf.frameMs, perf.desk ?? 0);
});

/** The crowd's first contact (`?play&crowd=60`): the colossus reached at step ≈ 260, the Wayfarer hurt at ≈ 276. */
const CONTACT = { from: 200, to: 420 };

test("the crowd's first contact: no frame over 50 ms (the pipelines built ahead)", async ({
  page,
  game,
}, testInfo) => {
  test.setTimeout(120_000);
  // (A full Resonator's offer would hold the steps: its first card is taken at once.)
  await game.open({ query: 'play=causeway&seed=e2e-crowd&crowd=60&boons=first' });
  // Each frame's time and step, recorded in the page from the first step (no look between frames can miss one).
  await page.waitForFunction(
    () => {
      const w = window as unknown as {
        __game: { play(): { step: number } | null };
        __frames?: { dt: number; step: number }[];
      };
      if ((w.__game.play()?.step ?? 0) < 1) return false;
      const frames: { dt: number; step: number }[] = [];
      w.__frames = frames;
      let last = performance.now();
      const look = (t: number) => {
        frames.push({ dt: t - last, step: w.__game.play()?.step ?? 0 });
        last = t;
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
      return true;
    },
    undefined,
    { timeout: 30_000 },
  );
  await game.steps(CONTACT.from - (await game.state()).step);
  const desk = deskLoad();
  await game.steps(CONTACT.to - (await game.state()).step);
  const busy = desk();
  const hurt = await page.evaluate(
    () =>
      (window as unknown as { __game: { dev: { seen(): Record<string, number> | null } } }).__game.dev.seen()
        ?.wayfarer_hurt ?? 0,
  );
  const frames = (
    await page.evaluate(() => (window as unknown as { __frames: { dt: number; step: number }[] }).__frames)
  ).filter((f) => f.step > CONTACT.from && f.step <= CONTACT.to);
  const worst = frames.reduce((w, f) => (f.dt > w.dt ? f : w), { dt: 0, step: 0 });
  const description = `${testInfo.project.name}: ${frames.length} frames over steps ${CONTACT.from}–${CONTACT.to}, the slowest ${worst.dt.toFixed(0)} ms at step ${worst.step}, the desk ${Math.round(busy * 100)} % busy`;
  testInfo.annotations.push({ type: 'frame', description });
  console.log(`[frame] ${description}`);
  expect(hurt, 'the crowd reached the Wayfarer').toBeGreaterThan(0);
  expectFrames(testInfo, 'the slowest frame through the first contact', worst.dt, busy, HITCH_MS);
});
