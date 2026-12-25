// A fight set up by the dev panel (card M1.D2): a group of Hollowlings sent by the panel, the Wayfarer at the
// colossus's feet until they close in, the Mark pressed on them, the colossus's support fires; the run, cheat
// included, replays in Node to the same hash. Then the shapes drawn over the scene (`fight-shapes` per project).
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

const warnings = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __game: { play(): { warnings: number } | null } }).__game.play()?.warnings ?? 0,
  );

test('the panel sends a group, the Mark falls on it, the colossus answers; the run replays in Node', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(150_000);
  let now = await game.play('causeway', 'e2e-fight');
  const alive = (await page.evaluate(
    () => (window as unknown as { __game: { play(): { hollow: number } } }).__game.play().hollow,
  )) as number;
  now = await game.spawn('hollowling');
  expect(
    await page.evaluate(
      () => (window as unknown as { __game: { play(): { hollow: number } } }).__game.play().hollow,
    ),
    'the group is in the world',
  ).toBeGreaterThan(alive);

  // Stand at the colossus's feet until the group closes in (the Hollow warn when they are near).
  // A warning lasts its wind-up only: it is noted when seen, not read again after the release (a slow page strikes it).
  const by = now.step + 60 * 40;
  let upon = false;
  while (now.step < by && !upon) {
    now = await game.moveTo(now.colossus.x, now.colossus.z - 2, { within: 2.5, steps: 20 });
    now = await game.steps(8);
    upon = (await warnings(page)) > 0;
  }
  await game.release();
  expect(upon, 'the group is upon us').toBe(true);

  // Counted from before the press: on a loaded machine the 45-step wind-up can end before `mark()` returns.
  const fired = game.waitFor('support_fired', 300);
  await game.mark();
  await fired;

  const played = await game.log();
  expect(played.cheats).toMatch(/^c1 \d+:spawn:\d+:\d+$/);
  const node = await game.replayInNode(played.text, played.cheats);
  expect(node.steps).toBe(played.step);
  expect(node.hash, 'the browser and Node agree, cheat and all').toBe(played.hash);

  // The shapes the simulation tests against, over the scene.
  await page.getByTestId('dev-open').click();
  await page.getByTestId('dev-panel').getByRole('switch').nth(1).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { __game: { dev: { shapes(): boolean } } }).__game.dev.shapes(),
      ),
    )
    .toBe(true);
  await page.getByTestId('dev-open').click();
  await game.steps(10);
  await shot('fight-shapes');
});
