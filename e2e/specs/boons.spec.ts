// The boon choice (card M4.C1): the dev panel fills the Resonator on the causeway; the session stands while three cards
// rise over the field, the HUD's Resonator bar glowing full. A first offer is taken by the project's pointer (a tap to
// select and a second to confirm on touch, a click then Choose with the mouse), a second by the keys (3, then Enter);
// nothing is taken by a single tap. The chosen card flies to its target's side of the HUD and the steps run on; the run
// replays in Node to the same hash. The pseudo-locale fits; on the phone the opening and the flight stall no frame (time
// them with `--workers=1`). Screenshots per project (`pnpm e2e boons --all`): `boons`, `boons-selected`, `boons-fly`,
// `boons-qps`.
import type { Locator, Page } from '@playwright/test';
import { deskLoad, expectFrames } from '../fixtures/desk';
import type { PlayState } from '../fixtures/driver';
import { expect, test } from '../fixtures/test';

const choice = (page: Page) => page.getByTestId('boon-choice');
const card = (page: Page, i: number) => page.getByTestId(`boon-card-${i}`).locator('.ww-card');

/** The cards and the Choose button inside the screen, none over another. */
async function inside(page: Page): Promise<void> {
  const view = page.viewportSize();
  if (!view) throw new Error('no viewport');
  for (const el of [card(page, 0), card(page, 1), card(page, 2), page.getByTestId('boon-choose')]) {
    await el.scrollIntoViewIfNeeded();
    const b = await el.boundingBox();
    if (!b) throw new Error('not drawn');
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(view.width + 0.5);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(view.height + 0.5);
    expect(Math.min(b.width, b.height), 'a target a thumb can take').toBeGreaterThanOrEqual(44);
  }
}

/** No piece of the choice cuts its text. */
async function fits(page: Page): Promise<void> {
  const cut = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '.ww-boon-panel, .ww-boon-panel .ww-card, .ww-boon-panel .ww-button',
      ),
    ]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.className),
  );
  expect(cut, 'boon pieces whose text overflows').toEqual([]);
}

/** The Resonator filled by the dev panel, once the offer stands and its cards are up. */
async function offer(
  page: Page,
  game: { cheat(k: 'resonate'): Promise<PlayState>; state(): Promise<PlayState> },
) {
  const was = (await game.state()).resonator.made;
  await game.cheat('resonate');
  await expect
    .poll(async () => (await game.state()).resonator.offer?.length ?? 0, { timeout: 10_000 })
    .toBe(3);
  await expect(choice(page)).toBeVisible();
  const now = await game.state();
  expect(now.resonator.made).toBe(was + 1);
  return now;
}

/** Steps stand while the offer does. */
async function standing(page: Page, game: { state(): Promise<PlayState> }): Promise<void> {
  const at = (await game.state()).step;
  await page.waitForTimeout(400);
  expect((await game.state()).step, 'the session waits on the choice').toBe(at);
}

async function press(locator: Locator, touch: boolean): Promise<void> {
  if (touch) await locator.tap();
  else await locator.click();
}

test('a boon chosen by the pointer and by the keys: select, confirm, it flies, the steps run on', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  test.setTimeout(120_000);
  await game.play('causeway', 'e2e-boons', 'fixed', undefined, 'shown');
  await game.steps(30);
  const resonator = page.getByTestId('hud-resonator');
  await expect(resonator).not.toHaveAttribute('data-full', '');

  // The first offer: the field dimmed, three cards up, the Resonator's bar full and glowing, the session waiting.
  const first = await offer(page, game);
  await expect(resonator).toHaveAttribute('data-full', '');
  await expect(page.getByTestId('boon-choose')).toBeDisabled();
  await standing(page, game);
  await inside(page);
  await fits(page);
  await shot('boons');

  // One tap or click selects and takes nothing.
  await press(card(page, 1), hasTouch);
  await expect(card(page, 1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('boon-choose')).toBeEnabled();
  await standing(page, game);
  expect((await game.state()).resonator.offer).toEqual(first.resonator.offer);
  await shot('boons-selected');

  // Confirmed: a second tap on touch, Choose with the mouse. The card flies, the steps run on.
  if (hasTouch) await card(page, 1).tap();
  else await page.getByTestId('boon-choose').click();
  // (A slow screenshot may outlast the flight: what it shows is checked first.)
  await expect(choice(page)).toHaveAttribute('data-leaving', '');
  await expect(page.getByTestId('boon-card-1')).toHaveAttribute('data-chosen', '');
  await shot('boons-fly');
  await expect(choice(page)).toBeHidden();
  const after = await game.state();
  expect(after.resonator.offer).toBeNull();
  await expect(resonator).not.toHaveAttribute('data-full', '');
  await game.steps(20);

  // The second offer by the keys: 3 selects, Enter takes it.
  await offer(page, game);
  await page.keyboard.press('Digit3');
  await expect(card(page, 2)).toHaveAttribute('aria-pressed', 'true');
  await standing(page, game);
  await page.keyboard.press('Enter');
  await expect(choice(page)).toBeHidden();
  expect((await game.state()).resonator.offer).toBeNull();
  await game.steps(20);

  // The choices are in the log: the run replays in Node, with the panel's cheats, to the same hash.
  const played = await game.log();
  const again = await game.replayInNode(played.text, played.cheats);
  expect(again.hash).toBe(played.hash);
});

test('the boon choice fits the pseudo-locale', async ({ page, game, shot }) => {
  await game.open({ query: 'play=causeway&seed=e2e-boons&layout=fixed&lang=qps' });
  expect(await game.screen()).toBe('play');
  await page.waitForFunction(
    () =>
      ((window as unknown as { __game: { play(): { step: number } | null } }).__game.play()?.step ?? 0) >= 10,
  );
  await offer(page, game);
  await inside(page);
  await fits(page);
  await shot('boons-qps');
});

/** Starts timing every animation frame; `stop` returns the times between them (ms) since the start. */
const frames = {
  start: (page: Page) =>
    page.evaluate(() => {
      const rec = { times: [] as number[], on: true };
      (window as unknown as { __frames: typeof rec }).__frames = rec;
      let last = performance.now();
      const tick = (t: number) => {
        if (!rec.on) return;
        rec.times.push(t - last);
        last = t;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }),
  stop: (page: Page) =>
    page.evaluate(() => {
      const rec = (window as unknown as { __frames: { times: number[]; on: boolean } }).__frames;
      rec.on = false;
      return rec.times.slice(1);
    }),
};

// The cards first drawn mid-run (the dimmed field, the glow, the rise, the flight) are warmed as the screen opens
// (Hud.tsx `Warm`, card M3.C6). Time a frame with one worker (`--workers=1`).
test('the first boon choice and its flight stall no frame', async ({ page, game, hasTouch }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'timed on the phone project');
  test.setTimeout(90_000);
  await game.play('causeway', 'e2e-boons-frames', 'fixed', undefined, 'shown');
  // The dev panel's own first paint is not the game's: open it once before the timing.
  await game.cheat('energy');
  await game.steps(60);
  const worst: Record<string, number> = {};
  const desk = deskLoad();
  await frames.start(page);
  await offer(page, game);
  await page.waitForTimeout(500);
  worst.open = Math.round(Math.max(...(await frames.stop(page))));
  await press(card(page, 0), hasTouch);
  await frames.start(page);
  await press(card(page, 0), hasTouch);
  await expect(choice(page)).toBeHidden();
  await game.steps(20);
  worst.flight = Math.round(Math.max(...(await frames.stop(page))));
  testInfo.annotations.push({ type: 'frames', description: JSON.stringify(worst) });
  const limit = testInfo.config.workers === 1 ? 33 : 100;
  const busy = desk();
  for (const [what, ms] of Object.entries(worst))
    expectFrames(testInfo, `the longest frame around the boon choice's ${what}`, ms, busy, limit + 1);
});
