// The first journey's lessons on screen (card M5.C5, docs/systems/lessons.md#on-screen): a fresh profile's first journey
// shows its lines in order, each once, under the HUD and clear of the controls, with an arrow; each lesson over is kept
// in the profile, so after a reload the journey teaches none of them again; Skip all records every lesson; the settings'
// Show the lessons again brings them back. Every screen: `pnpm e2e lessons --all`. Screenshots:
// `screenshots/e2e-lessons-*.png`. A touch screen's line names the stick, a mouse and keyboard's the keys (card M5.C6); the dash's
// arrow stands above its button on every screen. Played here: the move, the blade and the dash; the later lessons (the mark, the answer,
// the Resonator, leaving the Wake, a site, the recall) are played by the scripted first journey
// (packages/game-core/src/lessons/first-journey.slow.test.ts).
import type { Page } from '@playwright/test';
import type { GameDriver } from '../fixtures/driver';
import { expect, test } from '../fixtures/test';

type Handle = {
  play(): { step: number; colossus: { x: number; z: number } } | null;
  profile(): { lessons: string[] };
  lessons(): {
    list: string[];
    called: string[];
    over: string[];
    current: string | null;
    shown: boolean;
  } | null;
};

const screen = (page: Page) => page.locator('[data-screen]');
const profileLessons = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: Handle }).__game.profile().lessons);

/**
 * Every lesson line shown on this page, in order (a line held back by a warning and shown again counts once): kept by
 * the page itself every frame, so a short line is never missed between two looks.
 */
async function watchLessons(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const shown: string[] = [];
    Object.assign(window, { __lessons: shown });
    const look = () => {
      const id = document.querySelector('[data-lesson]')?.getAttribute('data-lesson') ?? null;
      if (id && id !== shown.at(-1)) shown.push(id);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}
const shownSoFar = (page: Page) =>
  page.evaluate(() => (window as unknown as { __lessons: string[] }).__lessons.slice());

/**
 * Waits for the session on screen to have run `n` more steps; a boon offer on the way (the Resonator filled by the
 * Hollow slain) is answered with its first card.
 */
async function stepsOn(page: Page, n: number): Promise<void> {
  const step = () => page.evaluate(() => (window as unknown as { __game: Handle }).__game.play()?.step ?? 0);
  const target = (await step()) + n;
  while ((await step()) < target) {
    await page.waitForFunction(
      (t) =>
        ((window as unknown as { __game: Handle }).__game.play()?.step ?? 0) >= t ||
        document.querySelector('[data-testid="boon-choice"]') !== null,
      target,
      { timeout: 60_000 },
    );
    if (await page.getByTestId('boon-choice').isVisible()) await chooseBoon(page);
  }
}

/** Where the Wayfarer keeps round the colossus's middle (m; its heading +z): ahead and at its sides. */
const AROUND = [
  [3, 6],
  [-3, 6],
  [5, 1],
  [-5, 1],
] as const;

/** Keeps beside the colossus, where the group sent goes, until the lesson `id` is under way (shown or held back). */
async function besideUntil(page: Page, game: GameDriver, id: string): Promise<void> {
  const current = async () =>
    (await page.evaluate(() => (window as unknown as { __game: Handle }).__game.lessons()))?.current;
  for (let i = 0; i < 24 && (await current()) !== id; i++) {
    const now = await game.state();
    const [dx, dz] = AROUND[i % AROUND.length] ?? [0, 0];
    await game.moveTo(now.colossus.x + dx, now.colossus.z + dz, { within: 1.5, steps: 120 });
    await game.release();
  }
  expect(
    await current(),
    JSON.stringify(await page.evaluate(() => (window as unknown as { __game: Handle }).__game.lessons())),
  ).toBe(id);
}

/** The boon offer answered with its first card. */
async function chooseBoon(page: Page): Promise<void> {
  await page.getByTestId('boon-card-0').click();
  await page.getByTestId('boon-choose').click();
  await expect(page.getByTestId('boon-choice')).toHaveCount(0);
}

/** Begin from the title: the awakening skipped, or the expedition chosen in the hub; the play screen stepping. */
async function begin(page: Page): Promise<void> {
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');
  await page.getByTestId('begin').click();
  await expect(screen(page)).not.toHaveAttribute('data-screen', 'title');
  if ((await screen(page).getAttribute('data-screen')) === 'awakening')
    await page.getByTestId('story-skip').click();
  else if ((await screen(page).getAttribute('data-screen')) === 'journeys')
    await page.getByTestId('journey-ashen_expedition').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
  await stepsOn(page, 10);
}

/**
 * The line on screen is `id`, under the HUD's top, inside the window, clear of the controls, with its arrow (at a calm
 * moment: a warning near may hold a line back at any step).
 */
async function lineShows(page: Page, id: string): Promise<void> {
  const line = page.locator('[data-lesson]');
  const state = () => page.evaluate(() => (window as unknown as { __game: Handle }).__game.lessons());
  await expect.poll(async () => (await state())?.current, { timeout: 30_000 }).toBe(id);
  await expect(line, JSON.stringify(await state())).toHaveAttribute('data-lesson', id, { timeout: 30_000 });
  await expect(page.getByTestId('lesson-arrow')).toBeVisible();
  const box = await line.boundingBox();
  const top = await page.locator('.ww-hud-top').boundingBox();
  const view = page.viewportSize();
  if (!box || !top || !view) throw new Error('no line, HUD or window');
  expect(box.y, 'under the HUD').toBeGreaterThanOrEqual(top.y + top.height);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  for (const control of ['skill-dash', 'skill-burst', 'skill-mark']) {
    const c = await page.getByTestId(control).boundingBox();
    if (c) expect(box.y + box.height, `clear of ${control}`).toBeLessThanOrEqual(c.y);
  }
  expect((await page.getByTestId('lesson-skip').boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
}

/** The lesson's arrow stands above the control `testid`, pointing down at it, inside the window. */
async function arrowAbove(page: Page, testid: string): Promise<void> {
  const arrow = page.getByTestId('lesson-arrow');
  await expect(arrow).toBeVisible();
  const a = await arrow.boundingBox();
  const c = await page.getByTestId(testid).boundingBox();
  if (!a || !c) throw new Error(`no arrow or no ${testid}`);
  const mid = a.x + a.width / 2;
  expect(mid, `the arrow over ${testid}`).toBeGreaterThanOrEqual(c.x);
  expect(mid, `the arrow over ${testid}`).toBeLessThanOrEqual(c.x + c.width);
  expect(a.y + a.height, `the arrow above ${testid}`).toBeLessThanOrEqual(c.y);
  expect(a.y, 'the arrow inside the window').toBeGreaterThanOrEqual(0);
}

/** The line names the stick or the button on a touch screen, the keys by mouse and keyboard. */
async function saysFor(page: Page, hasTouch: boolean, touch: RegExp, keys: RegExp): Promise<void> {
  const line = page.locator('[data-lesson]');
  await expect(line).toHaveAttribute('data-device', hasTouch ? 'touch' : /^(mouse|keyboard)$/);
  await expect(line).toContainText(hasTouch ? touch : keys);
  await expect(line).not.toContainText(hasTouch ? keys : touch);
}

test('a fresh profile’s first journey teaches each lesson once, and none again after a reload', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  test.setTimeout(180_000);
  await watchLessons(page);
  // A full Resonator (the Hollow slain fill it) takes its first card at once (development's `&boons=first`).
  await game.open({ query: 'boons=first' });
  await begin(page);

  // Move: the arrow to the colossus; walking ends it.
  await lineShows(page, 'move');
  await saysFor(page, hasTouch, /the stick/, /WASD/);
  await shot('lessons-move');
  const at = await game.state();
  await game.moveTo(at.colossus.x + 3, at.colossus.z, { within: 2, steps: 240 });
  await game.release();

  // A group near calls the next lesson once the one before is over; its attacks hold a line back while they warn near
  // the Wayfarer, so the dev panel slays the group after each lesson's act and the line shows on to its end (done, or
  // over at its time). The blade: the Wayfarer walks among them by the colossus.
  await game.god();
  await game.spawn('hollowling');
  await besideUntil(page, game, 'blade');
  for (let i = 0; i < 8 && !(await profileLessons(page)).includes('blade'); i++) {
    const now = await game.state();
    const [dx, dz] = AROUND[i % AROUND.length] ?? [0, 0];
    await game.moveTo(now.colossus.x + dx, now.colossus.z + dz, { within: 1.5, steps: 150 });
    await game.release();
    await game.cheat('slay');
    await stepsOn(page, 240);
  }
  // The dash at its button.
  await game.spawn('hollowling');
  await besideUntil(page, game, 'dash');
  await lineShows(page, 'dash');
  await arrowAbove(page, 'skill-dash');
  await saysFor(page, hasTouch, /Dash out/, /Space/);
  await shot('lessons-dash');
  const dash = page.getByTestId('skill-dash');
  if (hasTouch) await dash.tap();
  else await dash.click();
  await game.cheat('slay');
  await expect.poll(() => profileLessons(page), { timeout: 30_000 }).toContain('dash');

  const taught = ['move', 'blade', 'dash'];
  expect((await shownSoFar(page)).filter((id) => taught.includes(id))).toEqual(taught);
  expect((await profileLessons(page)).slice(0, taught.length)).toEqual(taught);

  // A reload: a new journey teaches none of them again.
  await game.open({ query: 'boons=first' });
  await begin(page);
  await stepsOn(page, 600);
  expect((await shownSoFar(page)).filter((id) => taught.includes(id))).toEqual([]);
});

test('Skip all records every lesson; Show the lessons again brings them back', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(120_000);
  await watchLessons(page);
  await game.open();
  await begin(page);
  await lineShows(page, 'move');

  await page.getByTestId('lesson-skip').click();
  await expect(page.locator('[data-lesson]')).toHaveCount(0);
  await expect(page.getByTestId('lessons')).toHaveCount(0);
  await expect.poll(() => profileLessons(page)).toHaveLength(9);

  // Skipped: a new visit's journey shows no line.
  await game.open();
  await begin(page);
  await stepsOn(page, 300);
  expect(await shownSoFar(page)).toEqual([]);

  // The settings' data: Show the lessons again, and the next journey teaches from the first.
  await game.open();
  await page.getByTestId('open-settings').click();
  await page.getByTestId('lessons-again').scrollIntoViewIfNeeded();
  await page.getByTestId('lessons-again').click();
  await expect(page.getByTestId('data-said')).toBeVisible();
  await shot('lessons-settings', page.getByTestId('settings-data'));
  expect(await profileLessons(page)).toEqual([]);
  await game.open();
  await begin(page);
  await lineShows(page, 'move');
});
