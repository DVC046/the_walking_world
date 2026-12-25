// The smoke: the shell loads in every screen class, names its renderer and fits its window.
import { expect, test } from '../fixtures/test';

const LAYOUTS: Record<string, string> = {
  phone: 'phone/column',
  small: 'phone/column',
  sideways: 'phone/sideways',
  tablet: 'tablet/wide',
  desktop: 'desktop/docked',
  webgl2: 'phone/column',
  firefox: 'phone/column',
  webkit: 'phone/column',
};

test('the title fits its screen class and names its renderer', async ({ page, game, shot, gl }, testInfo) => {
  await game.open();
  expect(await game.screen()).toBe('title');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Walking World');

  const app = page.locator('[data-layout]');
  const seen = `${await app.getAttribute('data-class')}/${await app.getAttribute('data-layout')}`;
  expect(seen).toBe(LAYOUTS[testInfo.project.name]);

  const renderer = await game.renderer();
  expect(gl === 'webgl2' ? ['webgl2'] : ['webgpu', 'webgl2']).toContain(renderer.backend);
  await expect(page.locator('[data-renderer]')).toHaveAttribute('data-renderer', renderer.backend);

  // Nothing scrolls, and every word and button of the title is inside the window.
  const outside = await page.evaluate(() => {
    const { scrollWidth, scrollHeight } = document.documentElement;
    const parts = [...document.querySelectorAll('.ww-title-brand > *, .ww-title-actions > *')];
    return {
      scrolls: scrollWidth > innerWidth || scrollHeight > innerHeight,
      parts: parts.filter((p) => {
        const r = p.getBoundingClientRect();
        return r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight;
      }).length,
    };
  });
  expect(outside).toEqual({ scrolls: false, parts: 0 });
  await shot('smoke-title');
});

test('the layout follows the window when a phone is turned', async ({ page, game }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await game.open();
  const app = page.locator('[data-layout]');
  await expect(app).toHaveAttribute('data-layout', 'column');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(app).toHaveAttribute('data-layout', 'sideways');
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(app).toHaveAttribute('data-layout', 'docked');
});

test('with reduced motion the colossus is drawn and then holds still', async ({ page, game }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await game.open();
  const first = await game.renderer();
  expect(['webgpu', 'webgl2']).toContain(first.backend);
  // Render on demand: once settled, an idle title asks for no more frames (a loop would draw thirty).
  await page.waitForTimeout(500);
  const settled = (await game.renderer()).frames;
  await page.waitForTimeout(500);
  expect((await game.renderer()).frames - settled).toBeLessThanOrEqual(1);
});

test('settings open and close, and the pseudo-locale shows long text', async ({ page, game, shot }) => {
  await game.open({ query: 'lang=qps' });
  await page.getByTestId('open-settings').click();
  expect(await game.screen()).toBe('settings');
  await shot('smoke-settings-qps');
  await page.getByTestId('back').click();
  expect(await game.screen()).toBe('title');
});

test('the settings survive a reload, and `?fresh` starts a new profile in memory', async ({ page, game }) => {
  const chosen = (name: string) => page.getByRole('radio', { name });
  const saved = () =>
    page.evaluate(
      () => (window as unknown as { __game: { saves(): { saved: boolean } } }).__game.saves().saved,
    );

  await game.open();
  await page.getByTestId('open-settings').click();
  await chosen('[Ƥşéûδô]').click();
  await expect(chosen('[Ƥşéûδô]')).toHaveAttribute('aria-checked', 'true');
  await expect.poll(saved).toBe(true);

  await game.open();
  await page.getByTestId('open-settings').click();
  await expect(chosen('[Ƥşéûδô]')).toHaveAttribute('aria-checked', 'true');

  await game.open({ query: 'fresh' });
  await page.getByTestId('open-settings').click();
  await expect(chosen('[Ƥşéûδô]')).toHaveAttribute('aria-checked', 'false');
  expect(await saved()).toBe(false);
});
