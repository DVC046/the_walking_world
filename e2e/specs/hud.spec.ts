// The HUD (card M1.C3): the meters, the zones, the route's progress and the encounter's line on the Broken Causeway;
// the compass once the Wayfarer has left the Wake; pause by its button (and Esc with a keyboard), holding the steps;
// nothing over the skill buttons, everything inside the screen, and the pseudo-locale fitting. Screenshots per project
// (`pnpm e2e hud --all`): `hud` (the line up), `hud-compass`, `hud-pause`, `hud-qps`.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function box(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox();
  if (!b) throw new Error('not drawn');
  return b;
}

/** The HUD's pieces drawn now, each kept off the skill buttons and inside the screen. */
async function clearOfControls(page: Page): Promise<void> {
  const view = page.viewportSize();
  if (!view) throw new Error('no viewport');
  const controls = await Promise.all(
    ['skill-dash', 'skill-burst', 'skill-mark'].map((id) => box(page.getByTestId(id))),
  );
  const pieces = ['hud-wayfarer', 'hud-colossus', 'pause', 'hud-progress', 'hud-line', 'hud-compass'];
  for (const id of pieces) {
    const el = page.getByTestId(id);
    // The compass may hide between the two reads (it follows the camera every frame): what is not drawn is clear.
    const b = (await el.isVisible()) ? await el.boundingBox() : null;
    if (!b) continue;
    for (const c of controls) expect(overlaps(b, c), `${id} over a skill button`).toBe(false);
    expect(b.x, `${id} inside the screen`).toBeGreaterThanOrEqual(0);
    expect(b.y, `${id} inside the screen`).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, `${id} inside the screen`).toBeLessThanOrEqual(view.width + 0.5);
    expect(b.y + b.height, `${id} inside the screen`).toBeLessThanOrEqual(view.height + 0.5);
  }
}

/** No piece of the top cuts its text: what it holds fits its box. */
async function fits(page: Page): Promise<void> {
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.ww-hud-side, .ww-hud-line, .ww-hud-pause-panel')]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.className),
  );
  expect(cut, 'HUD pieces whose text overflows').toEqual([]);
}

test('the HUD: meters, zones, progress, the line, the compass and pause, clear of the controls', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  test.setTimeout(150_000);
  await game.play('broken_causeway', 'e2e-hud');
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect(page.getByTestId('hud-health')).toHaveAttribute('aria-valuenow', '100');
  await expect(page.getByTestId('hud-zones').getByRole('img')).toHaveCount(3);
  await expect(page.getByTestId('hud-line')).toBeVisible();
  await game.steps(30);
  await clearOfControls(page);
  await fits(page);
  await shot('hud');

  // Standing still while the giant walks on north: past the Wake the compass shows the way back with the distance.
  // By steps, not by time: Firefox's and WebKit's software WebGL step the session slower.
  await expect
    .poll(
      async () => {
        await game.steps(30);
        return page.getByTestId('hud-compass').isVisible();
      },
      { timeout: 90_000 },
    )
    .toBe(true);
  await expect(page.getByTestId('hud-compass')).toHaveAttribute('aria-label', /\d/);
  expect(Number(await page.getByTestId('hud-progress').getAttribute('aria-valuenow'))).toBeGreaterThan(0);
  await clearOfControls(page);
  await shot('hud-compass');

  // Pause holds the steps; Resume (or Esc on a keyboard) lets them run again.
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('pause-panel')).toBeVisible();
  const held = (await game.state()).step;
  await page.waitForTimeout(400);
  const still = await game.state();
  expect(still.step).toBe(held);
  expect(still.paused).toBe(true);
  await fits(page);
  await shot('hud-pause');
  if (hasTouch) await page.getByTestId('resume').click();
  else await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-panel')).toBeHidden();
  expect((await game.steps(10)).paused).toBe(false);
  if (!hasTouch) {
    await page.keyboard.press('KeyP');
    await expect(page.getByTestId('pause-panel')).toBeVisible();
    await page.getByTestId('resume').click();
  }

  // Leave from the pause panel: the result (left), then the title, nothing left running.
  await page.getByTestId('pause').click();
  await page.getByTestId('leave').click();
  await expect(page.locator('[data-screen]')).toHaveAttribute('data-screen', 'result');
  await page.getByTestId('to-title').click();
  expect(await game.screen()).toBe('title');
});

test('the HUD fits the pseudo-locale', async ({ page, game, shot }) => {
  await game.open({ query: 'play=broken_causeway&seed=e2e-hud&layout=fixed&lang=qps' });
  expect(await game.screen()).toBe('play');
  await expect(page.getByTestId('hud-line')).toBeVisible({ timeout: 30_000 });
  await clearOfControls(page);
  await fits(page);
  await shot('hud-qps');
  await page.getByTestId('pause').click();
  await fits(page);
});
