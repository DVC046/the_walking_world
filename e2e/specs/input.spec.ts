// The input (card M0.C2): on the input pad (`/?input`) a test marker walks by the frames the input makes, one
// per step, by the keys, the mouse held toward a place and the floating stick; the skill buttons reach the
// frames; losing focus lets everything go. Real key, mouse and touch events, never a call into the input.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

async function where(marker: Locator): Promise<{ x: number; z: number; device: string; buttons: number }> {
  const [x, z, device, buttons] = await Promise.all([
    marker.getAttribute('data-x'),
    marker.getAttribute('data-z'),
    marker.getAttribute('data-device'),
    marker.getAttribute('data-buttons'),
  ]);
  return { x: Number(x), z: Number(z), device: device ?? '', buttons: Number(buttons) };
}

/** Waits while the pad takes `n` more steps: holds are counted in steps, so a slow machine walks as far. */
async function steps(marker: Locator, n: number): Promise<void> {
  const from = Number(await marker.getAttribute('data-steps'));
  await expect
    .poll(async () => Number(await marker.getAttribute('data-steps')), { timeout: 15_000 })
    .toBeGreaterThanOrEqual(from + n);
}

/**
 * Waits until the marker has walked as `walked` asks, or the pad has taken `n` more steps (card M4.D4: a mouse hold of
 * a fixed 24 steps once walked 0 m on `small` under load; a hold waits on the walk, its steps only bound it).
 */
async function walks(
  marker: Locator,
  n: number,
  walked: (at: Awaited<ReturnType<typeof where>>) => boolean,
): Promise<void> {
  const from = Number(await marker.getAttribute('data-steps'));
  await expect
    .poll(
      async () => walked(await where(marker)) || Number(await marker.getAttribute('data-steps')) >= from + n,
      { timeout: 15_000 },
    )
    .toBe(true);
}

/** A real touch drag (Chromium's touch events, so the page sees `pointerType: touch`), held `ms` at the end. */
async function touchDrag(
  page: Page,
  marker: Locator,
  from: { x: number; y: number },
  by: { x: number; y: number },
  n: number,
) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let i = 1; i <= 8; i++) {
    const p = { x: from.x + (by.x * i) / 8, y: from.y + (by.y * i) / 8 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
  }
  await steps(marker, n);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test('a marker moves by keys, mouse and touch; skills reach the frames; lost focus lets go', async ({
  page,
  game,
  shot,
}, testInfo) => {
  await game.open({ query: 'input' });
  expect(await game.screen()).toBe('input');
  const marker = page.getByTestId('marker');
  await expect(marker).toHaveAttribute('data-steps', /[1-9]/);
  const box = await page.getByTestId('input-surface').boundingBox();
  if (!box) throw new Error('no surface');

  // Keys, by code: D walks east.
  const k0 = await where(marker);
  await page.keyboard.down('KeyD');
  await steps(marker, 24);
  await page.keyboard.up('KeyD');
  const k1 = await where(marker);
  expect(k1.x - k0.x).toBeGreaterThan(0.5);
  expect(Math.abs(k1.z - k0.z)).toBeLessThan(0.05);
  expect(k1.device).toBe('keyboard');

  // The mouse held above the marker walks it north, toward the cursor.
  const at = { x: box.x + box.width / 2 + k1.x * 40, y: box.y + box.height / 2 - k1.z * 40 };
  await page.mouse.move(at.x, at.y - 100);
  await page.mouse.down();
  await walks(marker, 120, (m) => m.z - k1.z > 0.5);
  await page.mouse.up();
  const m1 = await where(marker);
  expect(m1.z - k1.z, JSON.stringify({ k1, m1, cursor: { x: at.x, y: at.y - 100 } })).toBeGreaterThan(0.5);
  expect(m1.device).toBe('mouse');

  // The floating stick: a thumb down on the left, dragged down, walks it south.
  if (testInfo.project.use.hasTouch) {
    await touchDrag(
      page,
      marker,
      { x: box.x + box.width * 0.2, y: box.y + box.height * 0.55 },
      { x: 0, y: 80 },
      24,
    );
    const t1 = await where(marker);
    expect(m1.z - t1.z).toBeGreaterThan(0.5);
    expect(Math.abs(t1.x - m1.x)).toBeLessThan(0.1);
    expect(t1.device).toBe('touch');
  }

  // A skill button reaches the frames (a tap lasts 6 steps); the Mark by a tap, or by click-then-click.
  const dash = page.getByTestId('skill-dash');
  const mark = page.getByTestId('skill-mark');
  if (testInfo.project.use.hasTouch) {
    await dash.tap();
    await mark.tap();
  } else {
    await dash.click();
    await mark.click();
    await expect(mark).toHaveAttribute('data-look', 'armed');
    await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.4);
  }
  await expect.poll(async () => (await where(marker)).buttons & 5).toBe(5);
  await shot('input');

  // Lost focus lets go: a key held through a blur walks no further.
  await page.keyboard.down('ArrowLeft');
  await steps(marker, 12);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const b0 = await where(marker);
  await steps(marker, 18);
  const b1 = await where(marker);
  await page.keyboard.up('ArrowLeft');
  expect(Math.abs(b1.x - b0.x)).toBeLessThan(0.1);
});
