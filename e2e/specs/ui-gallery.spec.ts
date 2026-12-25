// The interface kit in a screen class: every piece on one page, for the agent to read.
import { readdirSync } from 'node:fs';
import { expect, test } from '../fixtures/test';

/** The sound recipes, one file each (packages/game-data/data/sounds). */
const SOUND_FILES = readdirSync(new URL('../../packages/game-data/data/sounds/', import.meta.url)).filter(
  (f) => f.endsWith('.json'),
);

const PIECES = ['buttons', 'chips', 'meters', 'panels', 'lessons', 'boons', 'toggles', 'icons', 'sounds'];

test('the gallery shows every kit piece within the window', async ({ page, game, shot }) => {
  await game.open({ query: 'gallery' });
  expect(await game.screen()).toBe('gallery');
  for (const piece of PIECES) await expect(page.locator(`[data-piece="${piece}"]`)).toBeVisible();

  // No piece is wider than the screen, and every button is a touch target (44 px).
  const measured = await page.evaluate(() => ({
    widest: Math.max(
      ...[...document.querySelectorAll('[data-piece] *')].map((e) => e.getBoundingClientRect().right),
    ),
    window: window.innerWidth,
    short: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 44)
      .length,
  }));
  expect(measured.widest).toBeLessThanOrEqual(measured.window);
  expect(measured.short).toBe(0);

  // Choosing a card marks it, and only it.
  const cards = page.locator('.ww-card');
  await cards.nth(1).click();
  await expect(cards.nth(1)).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('.ww-card[aria-pressed="true"]').count()).toBe(1);

  // The listening page: every recipe a button; a cue plays and a piece plays until stopped, with no page error.
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  expect(await page.locator('[data-sound]').count()).toBe(SOUND_FILES.length);
  await page.locator('[data-sound="menu_tap"]').click();
  const theme = page.locator('[data-sound="colossus_theme"]');
  await theme.click();
  await expect(theme).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('sounds-stop').click();
  await expect(theme).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);

  // One image of the whole kit: grow the viewport to the gallery's full length for the shot.
  const size = page.viewportSize();
  const length = await page.evaluate(() => {
    const scroll = document.querySelector('.ww-scroll');
    return scroll ? scroll.scrollHeight + scroll.getBoundingClientRect().top : window.innerHeight;
  });
  // A taller window may change the screen class; the width decides what this shot is about.
  if (size) await page.setViewportSize({ width: size.width, height: Math.ceil(length) + 16 });
  await shot('ui-gallery', page.locator('[data-screen="gallery"]'));
});
