// The website at `/` (docs/systems/site.md): the hero over its living key art, every section with its painting,
// Play into the game at `/play/` and Back to the site, the keyboard's way in, long text without overflow, and a
// map opening behind its loading screen. `pnpm e2e site`; screenshots `e2e-site-*`, `e2e-loading*`.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

const SECTIONS = ['loop', 'powers', 'hollow', 'maps', 'memory', 'archive', 'pillars', 'road', 'faq'] as const;

/** Scrolls the site's box through every section, and waits until every painting, lazy ones too, has arrived. */
async function visitAll(page: Page): Promise<void> {
  for (const id of SECTIONS) {
    await page.locator(`#site-${id}`).scrollIntoViewIfNeeded();
    await expect(page.locator(`#site-${id} .site-title`).first()).toBeVisible();
  }
  await page.locator('.site-footer').scrollIntoViewIfNeeded();
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            [...document.querySelectorAll<HTMLImageElement>('.site-art__img')].filter(
              (i) => !(i.complete && i.naturalWidth > 0),
            ).length,
        ),
      { timeout: 30_000 },
    )
    .toBe(0);
}

test('the website opens at / with its key art, and Play leads into the game and Back out of it', async ({
  page,
  shot,
}) => {
  await page.goto('/');
  await expect(page.locator('[data-screen="site"]')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Walking World');
  const hero = page.locator('.site-hero .site-art__img');
  await expect
    .poll(() => hero.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0))
    .toBe(true);
  // Alive where WebGL 2 is (the canvas fades in on its first frame); the painting alone elsewhere.
  await page
    .locator('.site-hero .site-art[data-alive]')
    .waitFor({ timeout: 8_000 })
    .catch(() => undefined);
  await shot('site-hero');

  await visitAll(page);
  await page.locator('#site-powers').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('site-power')).toHaveCount(6);
  await shot('site-powers');
  await page.locator('#site-hollow').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('site-foe')).toHaveCount(5);
  await shot('site-hollow');
  await page.locator('#site-maps').scrollIntoViewIfNeeded();
  await shot('site-maps');
  await page.locator('#site-memory').scrollIntoViewIfNeeded();
  await shot('site-memory');

  await page.getByTestId('site-finale-play').click();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/play/');
  await page.goBack();
  await expect(page.locator('[data-screen="site"]')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
  await page.goForward();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
});

test('the keyboard enters by the skip link and reaches the calls', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'a keyboard test');
  await page.goto('/');
  // The site's chunk is in: the first Tab goes from the shell to its first link.
  await expect(page.locator('.site-skip')).toBeAttached();
  await page.keyboard.press('Tab');
  await expect(page.locator('.site-skip')).toBeFocused();
  await page.getByTestId('site-play').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
});

test('long text stays inside the page', async ({ page }) => {
  await page.goto('/?lang=qps');
  await expect(page.locator('[data-screen="site"]')).toBeVisible();
  const wide = await page.evaluate(() => {
    const site = document.querySelector<HTMLElement>('.site');
    return site ? site.scrollWidth - site.clientWidth : -1;
  });
  expect(wide).toBeLessThanOrEqual(0);
});

test('a map opens behind its loading screen, which follows the load and leaves', async ({
  page,
  game,
  shot,
}) => {
  await game.open({ query: 'play' });
  const loading = page.getByTestId('loading');
  await expect(loading).toBeVisible();
  await expect(loading.getByRole('progressbar')).toBeVisible();
  // The painting arrives with the map's name (or a moment after).
  await expect(loading).toHaveAttribute('data-art', /^load_/, { timeout: 10_000 });
  await shot('loading');
  await expect(loading).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('[data-screen="play"]')).toBeVisible();
  await expect(page.getByTestId('play-surface')).toBeVisible();
});
