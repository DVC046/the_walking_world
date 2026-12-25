// Projectiles and areas on screen (card M3.C3, docs/systems/effects.md#projectiles): every spit's landing ring shows
// before its ball lands; a crowd of Screamers with 30 spits under way within the frame budget; the siege's bar, rocks
// and the arms' blow at the rocks. Screenshots: `spits-landing`, `spits-many`, `siege-working`.
import type { Page } from '@playwright/test';
import { expectFrames } from '../fixtures/desk';
import { expect, test } from '../fixtures/test';

interface Spits {
  /** Spits not yet landed (in a mouth or flying) and those flying; balls and landing rings drawn. */
  underWay: number;
  flying: number;
  projectiles: number;
  landings: number;
}

/** What the spits' effects drew in the last frame (rendering/effects/SpitEffects.tsx). */
const spits = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: { effects(): Spits } }).__game.effects());

test('each spit shows its landing ring before it lands; 30 under way within the frame budget', async ({
  page,
  game,
  shot,
}, testInfo) => {
  test.setTimeout(240_000);
  await game.play('hollow_ravine', 'e2e-spits');
  await game.god();
  await game.spawn('screamer');
  await game.waitFor('warned', 1200);
  // A spit in flight: its ring on its landing circle, drawn for every one under way.
  let s = await spits(page);
  for (let k = 0; k < 120 && s.flying === 0; k++) {
    await game.steps(4);
    s = await spits(page);
  }
  expect(s.flying).toBeGreaterThan(0);
  expect(s.projectiles).toBeGreaterThan(0);
  expect(s.landings).toBeGreaterThanOrEqual(s.underWay);
  await shot('spits-landing');

  // A crowd: 30 spits under way at once, measured while they fly.
  for (let k = 0; k < 12; k++) await game.spawn('screamer');
  let most = s.underWay;
  // The fallen replaced (the blade and the colossus take some) every 120 steps: counted in steps, not in looks, so a
  // loaded desk keeps the same crowd (card M3.D3).
  let topUp = (await game.state()).step + 120;
  for (let k = 0; k < 900 && most < 30; k++) {
    const now = await game.steps(2);
    if (now.step >= topUp) {
      await game.spawn('screamer');
      topUp = now.step + 120;
    }
    s = await spits(page);
    most = Math.max(most, s.underWay);
  }
  expect(most).toBeGreaterThanOrEqual(30);
  const perf = await game.perf(60);
  s = await spits(page);
  const alive = await page.evaluate(
    () => (window as unknown as { __game: { play(): { hollow: number } | null } }).__game.play()?.hollow ?? 0,
  );
  await shot('spits-many');
  testInfo.annotations.push({
    type: 'frame',
    description: `${testInfo.project.name} spits: ${s.underWay} under way (most ${most}), ${alive} Hollow, ${perf.frameMs.toFixed(1)} ms mean, ${perf.drawCalls} draws, ${Math.round(perf.triangles / 1000)}k triangles, ratio ${perf.pixelRatio}`,
  });
  console.log(`[frame] ${testInfo.annotations.at(-1)?.description}`);
  expect(s.landings).toBeGreaterThanOrEqual(Math.min(s.underWay, 96));
  expect(perf.drawCalls).toBeLessThanOrEqual(perf.budget);
  expectFrames(testInfo, 'the mean frame', perf.frameMs, perf.desk ?? 0);
});

test('the siege: the colossus at the rocks, the bar filling, a boulder falling at each blow', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(420_000);
  let now = await game.play('hollow_ravine', 'e2e-siege');
  await game.god();
  // Keep beside the colossus (it walks while the Wayfarer is in its Wake) until it stands at the rocks.
  const working = () =>
    page.evaluate(
      () =>
        (
          window as unknown as { __game: { play(): { siege: { working: boolean } | null } | null } }
        ).__game.play()?.siege?.working ?? false,
    );
  for (let k = 0; k < 400 && !(await working()); k++) {
    now = await game.moveTo(now.colossus.x, now.colossus.z - 3, { within: 3, steps: 60 });
    now = await game.steps(30);
  }
  expect(await working()).toBe(true);
  await expect(page.getByTestId('hud-siege')).toBeVisible();
  await game.waitFor('obstacle_struck', 400);
  await game.steps(20);
  // The rocks held in the frame beside the Wayfarer (the boss frame), the colossus faded before them (card M5.C4).
  const camera = await page.evaluate(() =>
    (
      window as unknown as { __game: { camera: { stats(): { frame: string; showing: boolean } } } }
    ).__game.camera.stats(),
  );
  expect(camera).toMatchObject({ frame: 'boss', showing: true });
  await shot('siege-working');
  const struck = await page.evaluate(
    () => (window as unknown as { __game: { effects(): { blows: number } } }).__game.effects().blows,
  );
  expect(struck).toBeGreaterThan(0);
});
