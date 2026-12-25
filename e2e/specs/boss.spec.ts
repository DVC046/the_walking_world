// The boss on screen (card M3.C2, docs/systems/boss-screen.md): the Ashen Maw sent onto the Black Gate's map, its bar
// with the phase marks under the HUD's top, its own model posed by its state, the camera's `boss` frame holding it and
// the colossus beside the Wayfarer, its warnings read, the gate placed at the map's end, within the frame budget.
// Screenshots: `boss-bar`, `boss-warning`.
import type { Page } from '@playwright/test';
import { expectFrames } from '../fixtures/desk';
import { expect, test } from '../fixtures/test';

interface BossStats {
  shown: boolean;
  clip: string;
  sink: number;
  weak: number[];
  gate: { placed: boolean; slabs: number; open: number };
  roars: number;
}

/** What the boss actor and the gate drew in the last frame (game/boss/roar.ts `bossStats`). */
const boss = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: { boss(): BossStats } }).__game.boss());
const frame = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __game: { camera: { stats(): { frame: string } } } }).__game.camera.stats()
        .frame,
  );

test('the Maw: its bar and phase marks, its model, the boss frame, its warnings, the gate; within the frame budget', async ({
  page,
  game,
  shot,
}, testInfo) => {
  test.setTimeout(300_000);
  let now = await game.play('the_black_gate', 'e2e-boss');
  await game.god();
  await expect.poll(async () => (await boss(page)).gate.placed, { timeout: 30_000 }).toBe(true);
  expect((await boss(page)).gate.open).toBe(0);
  // Sent as the dev panel sends a group: on an edge it fits, tried again a little later where none is found yet.
  const sent = () =>
    page.evaluate(
      () =>
        (window as unknown as { __game: { play(): { boss: unknown } | null } }).__game.play()?.boss != null,
    );
  for (let k = 0; k < 10 && !(await sent()); k++) {
    await game.spawn('ashen_maw');
    if (!(await sent())) now = await game.steps(30);
  }
  expect(await sent()).toBe(true);
  // The bar: its name and the two phases' marks; no weak points while shut.
  const bar = page.getByTestId('hud-boss');
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute('data-rank', 'boss');
  await expect(page.getByTestId('hud-boss-mark')).toHaveCount(2);
  await expect(page.getByTestId('hud-boss-weak')).toHaveCount(0);
  // Beside the colossus, where the Maw goes for its legs: its model shown, the frame held on it.
  for (let k = 0; k < 40 && !(await boss(page)).shown; k++) {
    now = await game.moveTo(now.colossus.x, now.colossus.z - 3, { within: 3, steps: 60 });
  }
  expect((await boss(page)).shown).toBe(true);
  expect(await frame(page)).toBe('boss');
  await shot('boss-bar');
  // A warning: the maul's or the ring's wind read on its body (`…_wind`) over the warning on the ground.
  let drawn = await boss(page);
  for (let k = 0; k < 300 && !drawn.clip.endsWith('_wind'); k++) {
    now = await game.steps(4);
    if (k % 30 === 29) now = await game.moveTo(now.colossus.x, now.colossus.z - 3, { within: 4, steps: 30 });
    drawn = await boss(page);
  }
  expect(drawn.clip).toMatch(/_wind$/);
  expect(drawn.weak.length).toBe(2);
  await shot('boss-warning');
  // The Wayfarer kept clear of the stick at the frame's bottom while the boss and the colossus are held (card M5.C4):
  // no lower than a fifth of the window below its centre (rendering/camera/rig.ts `KEEP_LOW`; NDC −0.4), a little slack.
  const seen = await page.evaluate(
    () =>
      (
        window as unknown as { __game: { camera: { stats(): { wayfarer: { x: number; y: number } } } } }
      ).__game.camera.stats().wayfarer,
  );
  expect(seen.y, JSON.stringify(seen)).toBeGreaterThan(-0.5);
  expect(Math.abs(seen.x), JSON.stringify(seen)).toBeLessThan(0.7);
  const perf = await game.perf(60);
  testInfo.annotations.push({
    type: 'frame',
    description: `${testInfo.project.name} boss: ${perf.frameMs.toFixed(1)} ms mean, ${perf.drawCalls} draws, ${Math.round(perf.triangles / 1000)}k triangles, ratio ${perf.pixelRatio}`,
  });
  console.log(`[frame] ${testInfo.annotations.at(-1)?.description}`);
  expect(perf.drawCalls).toBeLessThanOrEqual(perf.budget);
  // Read by the desk's load, as the other frame checks are (fixtures/desk.ts; card M5.D2).
  expectFrames(testInfo, 'the boss frame', perf.frameMs, perf.desk ?? 0);
});
