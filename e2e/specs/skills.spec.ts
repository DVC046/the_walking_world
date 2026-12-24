// The skills and the giant's answer on screen (card M1.C2): the Mark pressed on its button (a tap on touch, a click
// then a click on the button by mouse) or by E shows its sigil and the colossus's wind-up on the ground, then the
// slam's impact; the button shows its rest. Screenshots per project (`pnpm e2e skills --all`): `skills-mark` during
// the wind-up, `skills-impact` just after the blow.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

interface Seen {
  step: number;
  warnings: number;
  telegraphs: number;
  marks: number;
  blows: number;
  fists: number;
}

const seen = (page: Page) =>
  page.evaluate(() => {
    const g = (
      window as unknown as {
        __game: {
          play(): { step: number; warnings: number } | null;
          effects(): { telegraphs: number; marks: number; blows: number; fists: number };
        };
      }
    ).__game;
    const p = g.play();
    const e = g.effects();
    return {
      step: p?.step ?? 0,
      warnings: p?.warnings ?? 0,
      telegraphs: e.telegraphs,
      marks: e.marks,
      blows: e.blows,
      fists: e.fists,
    } satisfies Seen;
  });

/** Polls until `test` holds of what is drawn, for at most `steps` steps; returns the last look. */
async function until(page: Page, test: (s: Seen) => boolean, steps: number): Promise<Seen> {
  const from = (await seen(page)).step;
  let s = await seen(page);
  while (!test(s) && s.step < from + steps) {
    await page.waitForTimeout(30);
    s = await seen(page);
  }
  return s;
}

test('marking a group: the sigil, the wind-up, the colossus crushes it', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  test.setTimeout(150_000);
  let now = await game.play('causeway', 'e2e-mark');
  // Stand at the colossus's feet until the first Hollow close in (they warn when they are near).
  const by = now.step + 60 * 60;
  while (now.step < by) {
    now = await game.moveTo(now.colossus.x, now.colossus.z - 2, { within: 2.5, steps: 20 });
    now = await game.steps(8);
    if ((await seen(page)).warnings > 0) break;
  }
  await game.release();

  const button = page.getByTestId('skill-mark');
  await expect(button).toHaveAttribute('data-look', 'ready');
  await expect(button).not.toHaveAttribute('data-blocked', '');
  if (hasTouch) await button.tap();
  else {
    // A mouse click arms the mark for a click on the place; a second click on the button marks the best group.
    await button.click();
    await expect(button).toHaveAttribute('data-look', 'armed');
    await button.click();
  }

  const marked = await until(page, (s) => s.marks > 0 && s.telegraphs > 0, 30);
  expect(marked.marks, 'the sigil shows').toBeGreaterThan(0);
  // Through the wind-up (45 steps): the fists high and glowing, the ring filling. Read before the screenshots, which
  // take more than a wind-up on a loaded machine while the game runs on.
  const rising = await until(page, (s) => s.fists > 0 || s.blows > 0, 45);
  expect(rising.fists, 'the fists glow').toBeGreaterThan(0);
  expect(rising.blows, 'nothing struck yet').toBe(0);
  await shot('skills-mark');
  await expect(button).toHaveAttribute('data-cooling', '');
  await shot('skills-windup');

  const struck = await until(page, (s) => s.blows > 0, 120);
  expect(struck.blows, 'the slam lands').toBeGreaterThan(0);
  await game.steps(4);
  await shot('skills-impact');
  // The sigil is gone once the colossus has answered.
  const after = await until(page, (s) => s.marks === 0, 30);
  expect(after.marks).toBe(0);
});

test('E marks: with no group in range, ahead of the Wayfarer, and the colossus answers', async ({
  page,
  game,
}) => {
  test.setTimeout(90_000);
  await game.play('causeway', 'e2e-mark-key');
  await game.steps(10);
  await page.keyboard.press('KeyE');
  const marked = await until(page, (s) => s.marks > 0, 30);
  expect(marked.marks, 'the sigil shows').toBeGreaterThan(0);
  await expect(page.getByTestId('skill-mark')).toHaveAttribute('data-cooling', '');
  const struck = await until(page, (s) => s.blows > 0, 120);
  expect(struck.blows, 'the slam lands').toBeGreaterThan(0);
});
