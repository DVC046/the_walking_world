// The Wake and the way back on screen (card M2.C1): the band is the simulation's (the HUD's `data-band`, the compass's
// colour), the Wake's ring on the ground, the route ahead after leaving it, the recall button outside the Wake held by
// a thumb (touch projects) or the mouse until it pulls the Wayfarer back, its rest after, and R on the keyboard beyond
// the lost band (no rest there), drawn as a short flight (card M5.C4); the music's cue by the band; the run replays in
// Node with the dev panel's cheats. Screenshots per project (`pnpm e2e wake --all`): `wake-in`, `wake-exploring`,
// `wake-recalled`, `wake-far`, `wake-lost`, `wake-flight`.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

interface Drawn {
  ring: number;
  route: number;
  tether: number;
  music: { band: string; thin: number } | null;
}

const drawn = (page: Page): Promise<Drawn> =>
  page.evaluate(() => {
    const g = (
      window as unknown as {
        __game: {
          effects(): { ring: number; route: number; tether: number };
          music(): { band: string; thin: number } | null;
        };
      }
    ).__game;
    const e = g.effects();
    return { ring: e.ring, route: e.route, tether: e.tether, music: g.music() };
  });

/** The follow camera: gliding behind a recall's flight, and where the Wayfarer falls on the screen. */
const glide = (page: Page) => () =>
  page.evaluate(() => {
    const s = (
      window as unknown as {
        __game: { camera: { stats(): { glide: boolean; wayfarer: { x: number; y: number } } } };
      }
    ).__game.camera.stats();
    return { glide: s.glide, wayfarer: s.wayfarer };
  });

async function centre(locator: Locator): Promise<{ x: number; y: number }> {
  const b = await locator.boundingBox();
  if (!b) throw new Error('not drawn');
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** Holds `button` down (a finger on touch, else the mouse) until `until` settles, then lets go. */
async function holdOn<T>(page: Page, button: Locator, touch: boolean, until: () => Promise<T>): Promise<T> {
  const at = await centre(button);
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    try {
      await expect(button).toHaveAttribute('data-holding', '');
      return await until();
    } finally {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
    }
  }
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  try {
    await expect(button).toHaveAttribute('data-holding', '');
    return await until();
  } finally {
    await page.mouse.up();
  }
}

const overlaps = (
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The recall button and the compass, drawn, are inside the screen and off the skill buttons. */
async function clear(page: Page): Promise<void> {
  const view = page.viewportSize();
  if (!view) throw new Error('no viewport');
  const skills = await Promise.all(
    ['skill-dash', 'skill-burst', 'skill-mark'].map(async (id) => page.getByTestId(id).boundingBox()),
  );
  for (const id of ['hud-recall', 'hud-compass']) {
    const el = page.getByTestId(id);
    if (!(await el.isVisible())) continue;
    const b = await el.boundingBox();
    if (!b) continue;
    for (const s of skills) if (s) expect(overlaps(b, s), `${id} over a skill button`).toBe(false);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(view.width + 0.5);
    expect(b.y + b.height).toBeLessThanOrEqual(view.height + 0.5);
  }
}

test('the Wake and the way back: the bands, the ring, the route, the recall by hold, mouse and key', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  test.setTimeout(150_000);
  const start = await game.play('broken_causeway', 'e2e-wake');
  const hud = page.getByTestId('hud');
  const recall = page.getByTestId('hud-recall');
  const compass = page.getByTestId('hud-compass');

  // In the Wake (the colossus walks off from the start: keep beside it): the ring rests faint, no recall, the whole theme.
  const near = await game.state();
  await game.moveTo(near.colossus.x + 3, near.colossus.z + 7, { within: 1.5 });
  await expect(hud).toHaveAttribute('data-band', 'wake');
  await expect(recall).toBeHidden();
  // A crossing at the start fades, and so does the route after it.
  await expect.poll(async () => (await drawn(page)).route, { timeout: 15_000 }).toBe(0);
  const inside = await drawn(page);
  expect(inside.ring, 'the Wake drawn').toBeGreaterThan(0);
  expect(inside.music).toMatchObject({ band: 'wake', thin: 0 });
  await shot('wake-in');

  // Out ahead of the colossus along its road: the recall offered, the compass exploring, the route ahead drawn.
  const here = await game.state();
  // The route shows for a few seconds from the crossing: watched while walking.
  const route = (async () => {
    await expect
      .poll(async () => (await drawn(page)).route, { timeout: 30_000, intervals: [100] })
      .toBeGreaterThan(0);
  })();
  await Promise.all([game.moveTo(start.colossus.x, here.colossus.z + 40, { within: 1.5 }), route]);
  const there = await game.state();
  expect(there.band, JSON.stringify({ wayfarer: there.wayfarer, colossus: there.colossus })).toBe(
    'exploring',
  );
  await expect(hud).toHaveAttribute('data-band', 'exploring');
  await expect(recall).toBeVisible();
  await expect(compass).toHaveAttribute('data-band', 'exploring');
  expect((await drawn(page)).music?.band).toBe('exploring');
  await clear(page);

  // Held on its button (a thumb on touch, the mouse on the desktop) for a second: the ring fills, the tether shows (the
  // screenshot), then the pull into the Wake.
  await holdOn(page, recall, hasTouch, async () => {
    const pulled = game.waitFor('recalled', 240);
    await shot('wake-exploring');
    return pulled;
  });
  await expect(hud).toHaveAttribute('data-band', 'wake');
  await expect(recall).toBeHidden();
  await shot('wake-recalled');

  // Far (50 m, set down by the dev panel): the compass pulses ember, the recall rests after the pull.
  await game.away(50);
  await expect(hud).toHaveAttribute('data-band', 'far');
  await expect(compass).toBeVisible();
  await expect(compass).toHaveAttribute('data-band', 'far');
  await expect(recall).toBeVisible();
  await expect(recall).toHaveAttribute('data-cooling', '');
  await clear(page);
  await shot('wake-far');

  // Lost (75 m): no rest, the recall calls; R held a second pulls the Wayfarer back.
  await game.away(75);
  await expect(hud).toHaveAttribute('data-band', 'lost');
  await expect(compass).toHaveAttribute('data-band', 'lost');
  await expect(recall).toHaveAttribute('data-lost', '');
  await expect(recall).not.toHaveAttribute('data-cooling', '');
  expect((await drawn(page)).music).toMatchObject({ band: 'lost', thin: 1 });
  await clear(page);
  await shot('wake-lost');
  await page.keyboard.down('KeyR');
  try {
    const pulled = game.waitFor('recalled', 150);
    // The pull drawn as a short flight along its streak, the camera gliding behind it (card M5.C4): caught mid-air.
    await expect.poll(glide(page), { timeout: 10_000, intervals: [16] }).toMatchObject({ glide: true });
    await shot('wake-flight');
    await pulled;
  } finally {
    await page.keyboard.up('KeyR');
  }
  await expect(hud).toHaveAttribute('data-band', 'wake');
  expect((await game.state()).recall.count).toBe(2);

  // The run, cheats and all, replays in Node to the same hash.
  const played = await game.log();
  const again = await game.replayInNode(played.text, played.cheats);
  expect(again.hash).toBe(played.hash);
});
