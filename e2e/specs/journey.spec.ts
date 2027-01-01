// The journey's round trip (card M1.C4): the title's Begin the journey → the causeway → the pause (its settings, back)
// → Leave → the result → the title, on every screen (`pnpm e2e journey --all`); the fall on screen (the dev panel's
// cheats: a fall the core lifts, then an empty core and a fall that loses the map) → the fallen result → Again; and
// ten round trips that leave nothing behind; between maps (card M3.C1): the expedition's first map completed (the dev
// panel's arrive) → the rest → Continue → the next map, and Leave from the rest, on every screen; the save between
// maps (card M3.D1): the page closed at the rest and mid-map, Continue in the journey hub resumes at the next map's
// start, a save that cannot be read is set aside; the hub (card M4.D2): a quick journey and the expedition begun from
// it, Again the same one, a quick journey locked until its map is reached. Screenshots: `screenshots/e2e-journey-*.png`.
import type { Page } from '@playwright/test';
import { withProfile } from '../fixtures/profile';
import { expect, test } from '../fixtures/test';

type Handle = {
  play(): { step: number; wayfarer: { health: number } } | null;
  sessions(): { live: number; opened: number };
  dev: { seen(): Record<string, number> | null };
  saves(): { saved: boolean; problem: string | null; journey: { journey: string; next: number } | null };
};

const saves = (page: Page) => page.evaluate(() => (window as unknown as { __game: Handle }).__game.saves());

const sessions = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: Handle }).__game.sessions());

/** Waits for the session on screen to have run `n` steps from its start. */
async function stepped(page: Page, n: number): Promise<void> {
  await page.waitForFunction(
    (target) => ((window as unknown as { __game: Handle }).__game.play()?.step ?? 0) >= target,
    n,
    { timeout: 30_000 },
  );
}

const screen = (page: Page) => page.locator('[data-screen]');

/**
 * Begin a journey from the title, once the session has stepped. The first one begun on a device is the expedition and
 * opens on the awakening (card M4.C4): skipped here, played in story.spec.ts; later ones are chosen in the journey hub.
 */
async function begin(page: Page, journey = 'ashen_expedition'): Promise<void> {
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');
  await page.getByTestId('begin').click();
  await expect(screen(page)).not.toHaveAttribute('data-screen', 'title');
  if ((await screen(page).getAttribute('data-screen')) === 'awakening')
    await page.getByTestId('story-skip').click();
  else if ((await screen(page).getAttribute('data-screen')) === 'journeys')
    await page.getByTestId(`journey-${journey}`).click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
  await stepped(page, 10);
}

/** Pause and Leave: the result of a journey left. */
async function leave(page: Page): Promise<void> {
  await page.getByTestId('pause').click();
  await page.getByTestId('leave').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'result');
}

test('title → journey → pause → result → title', async ({ page, game, shot }) => {
  await game.open();
  await begin(page);
  await stepped(page, 60);

  // The pause: its settings over the field, back to the pause (Esc too), then Leave.
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('pause-panel')).toBeVisible();
  await page.getByTestId('pause-settings').click();
  await expect(page.getByTestId('settings')).toBeVisible();
  await expect(page.getByTestId('back')).toBeInViewport();
  await shot('journey-pause-settings');
  await page.getByTestId('back').click();
  await expect(page.getByTestId('resume')).toBeFocused();
  await page.getByTestId('pause-settings').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('resume')).toBeVisible();
  expect(
    (await page.evaluate(() => (window as unknown as { __game: Handle }).__game.play()))?.step,
  ).toBeGreaterThan(0);
  await page.getByTestId('leave').click();

  // The result: left, its counts, Again focused, all of it on screen.
  await expect(screen(page)).toHaveAttribute('data-screen', 'result');
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'left');
  await expect(page.getByTestId('result-heading')).toHaveText('You left the journey');
  await expect(page.getByTestId('again')).toBeFocused();
  await page.getByTestId('to-title').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('to-title')).toBeInViewport();
  expect((await sessions(page)).live).toBe(0);
  await shot('journey-result-left');

  await page.getByTestId('to-title').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');
});

test('the fall: the core lifts the Wayfarer, then an empty core loses the map; Again plays on', async ({
  page,
  game,
  shot,
}) => {
  // Slow on a software renderer with every project at once.
  test.setTimeout(150_000);
  await game.play('causeway', 'e2e-fall');
  await game.steps(30);

  // A fall the core pays for: the Wayfarer kneels under the core's light, and is lifted 3 s later.
  await game.cheat('energy');
  const fell = await game.cheat('fall');
  expect(fell.wayfarer).toBeDefined();
  await game.steps(90);
  await shot('journey-fall');
  // The first lift of the run (the screenshot may outlast the rest of the 3 s).
  await page.waitForFunction(
    () => ((window as unknown as { __game: Handle }).__game.dev.seen()?.wayfarer_lifted ?? 0) >= 1,
    undefined,
    { timeout: 30_000 },
  );
  expect((await game.state()).wayfarer).toBeDefined();
  await game.steps(20);
  await shot('journey-lifted');

  // No energy left: the next fall ends the map, and after a beat the result says so.
  // Both from the open panel (the result may replace the play screen before it could be closed).
  await page.getByTestId('dev-open').click();
  await page.getByTestId('dev-drain').click();
  await page.getByTestId('dev-fall').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'result', { timeout: 15_000 });
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'fallen');
  await expect(page.getByTestId('result-heading')).toHaveText('Your light went out');
  await shot('journey-result-fallen');

  // Again: a fresh session (the first journey begun on this device: past its awakening).
  await page.getByTestId('again').click();
  if ((await screen(page).getAttribute('data-screen')) === 'awakening')
    await page.getByTestId('story-skip').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
  await stepped(page, 10);
  expect((await sessions(page)).live).toBe(1);
});

test('between maps: the causeway crossed, the rest, Continue to the ravine, then Leave from the rest', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(150_000);
  await game.open();
  await begin(page);
  const play = page.locator('.ww-play');
  await expect(play).toHaveAttribute('data-sample', 'broken_causeway');

  // The map completed: the field fades, and the rest opens on the colossus resting.
  await game.cheat('arrive');
  await expect(play).toHaveAttribute('data-fading', '');
  await expect(screen(page)).toHaveAttribute('data-screen', 'rest', { timeout: 15_000 });
  const stones = page.getByTestId('rest-stones').locator('li');
  await expect(stones).toHaveCount(3);
  await expect(stones.nth(0)).toHaveAttribute('data-stone', 'done');
  await expect(stones.nth(1)).toHaveAttribute('data-stone', 'next');
  await expect(stones.nth(2)).toHaveAttribute('data-stone', 'ahead');
  await expect(page.getByTestId('rest-next')).toHaveText('Hollow Ravine');
  await expect(page.getByTestId('continue')).toBeFocused();
  await page.getByTestId('rest-leave').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('rest-leave')).toBeInViewport();
  expect((await sessions(page)).live).toBe(0);
  // The fade in (1.4 s) and the models loaded.
  await page.waitForTimeout(2000);
  await shot('journey-rest');

  // Continue: the next map, on its own seed, with what the first carried.
  await page.getByTestId('continue').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
  await expect(play).toHaveAttribute('data-sample', 'hollow_ravine');
  await stepped(page, 10);
  expect((await sessions(page)).live).toBe(1);
  await shot('journey-next-map');

  // The ravine crossed too, then Leave from the rest: the journey's result, two maps of three walked.
  await game.cheat('arrive');
  await expect(screen(page)).toHaveAttribute('data-screen', 'rest', { timeout: 15_000 });
  await expect(stones.nth(1)).toHaveAttribute('data-stone', 'done');
  await expect(page.getByTestId('rest-next')).toHaveText('The Black Gate');
  await page.getByTestId('rest-leave').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'result');
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'left');
  expect((await sessions(page)).live).toBe(0);
});

test('the journey saved between maps: closed at the rest or mid-map, Continue resumes at the next map', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(150_000);
  await game.open();
  await expect(page.getByTestId('begin')).toHaveAttribute('data-saved', 'false');
  await begin(page);
  await game.cheat('arrive');
  await expect(screen(page)).toHaveAttribute('data-screen', 'rest', { timeout: 15_000 });
  await expect.poll(async () => (await saves(page)).journey?.next).toBe(1);
  expect((await saves(page)).saved).toBe(true);

  // The page closed at the rest: the title's Continue opens the hub, which offers the journey first, at its second map.
  await game.open();
  await expect(page.getByTestId('begin')).toHaveAttribute('data-saved', 'true');
  await page.getByTestId('begin').click();
  await expect(page.getByTestId('resume')).toBeFocused();
  await expect(page.getByTestId('resume-at')).toContainText('Map 2 of 3');
  await shot('journey-resume');
  await page.getByTestId('resume').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
  const play = page.locator('.ww-play');
  await expect(play).toHaveAttribute('data-sample', 'hollow_ravine');
  await stepped(page, 10);

  // Closed mid-map: the same map again from its start; then Leave ends the journey and clears the save.
  await game.open();
  await page.getByTestId('begin').click();
  await page.getByTestId('resume').click();
  await expect(play).toHaveAttribute('data-sample', 'hollow_ravine');
  await stepped(page, 10);
  await leave(page);
  await expect.poll(async () => (await saves(page)).journey).toBeNull();
  await game.open();
  await expect(page.getByTestId('begin')).toHaveAttribute('data-saved', 'false');
  await page.getByTestId('begin').click();
  await expect(page.getByTestId('journeys')).toBeVisible();
  await expect(page.getByTestId('resume')).toHaveCount(0);
});

test('the journey hub: a quick journey and the expedition begun, Again the same, one locked until its map is reached', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(120_000);
  await withProfile(page, () => game.open(), { awakening: true, maps: ['broken_causeway', 'hollow_ravine'] });
  await page.getByTestId('begin').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'journeys');
  // Nothing waits: the expedition takes the focus; the ravine reached opens its quick journey, the gate's waits.
  await expect(page.getByTestId('resume')).toHaveCount(0);
  await expect(page.getByTestId('journey-ashen_expedition')).toBeFocused();
  await expect(page.getByTestId('journey-quick_causeway')).toBeEnabled();
  await expect(page.getByTestId('journey-quick_ravine')).toBeEnabled();
  const gate = page.getByTestId('journey-quick_gate');
  await expect(gate).toBeDisabled();
  await expect(gate).toContainText('The Black Gate');
  await gate.scrollIntoViewIfNeeded();
  await expect(gate).toBeInViewport();
  await shot('journey-hub');

  // Back and Escape return to the title.
  await page.getByTestId('journeys-back').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');
  await page.getByTestId('begin').click();
  await page.keyboard.press('Escape');
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');

  // A quick journey: one map, the ravine; Again plays it anew.
  await begin(page, 'quick_ravine');
  const play = page.locator('.ww-play');
  await expect(play).toHaveAttribute('data-sample', 'hollow_ravine');
  await leave(page);
  await page.getByTestId('again').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
  await expect(play).toHaveAttribute('data-sample', 'hollow_ravine');
  await stepped(page, 10);
  await leave(page);
  await page.getByTestId('to-title').click();

  // The expedition: its first map, the causeway.
  await begin(page, 'ashen_expedition');
  await expect(play).toHaveAttribute('data-sample', 'broken_causeway');
});

test('a saved journey that cannot be read is reported and set aside; the profile is kept', async ({
  page,
  game,
}) => {
  await game.open();
  const text = JSON.stringify({
    save: 'e2e',
    rev: 1,
    profile: {
      version: 2,
      settings: { language: null },
      materials: {},
      archive: { discovered: [] },
      journey: { map: 2 },
    },
  });
  /** A text in the game's IndexedDB (platform/storage.ts), or the one there with `text` null. */
  const database = (key: string, put: string | null) =>
    page.evaluate(
      ([key, put]) =>
        new Promise<unknown>((resolve, reject) => {
          const open = indexedDB.open('the_walking_world', 1);
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const tx = open.result.transaction('texts', put === null ? 'readonly' : 'readwrite');
            const table = tx.objectStore('texts');
            const request = put === null ? table.get(key) : table.put(put, key);
            tx.oncomplete = () => {
              open.result.close();
              resolve(put === null ? request.result : null);
            };
            tx.onabort = () => reject(tx.error);
          };
        }),
      [key, put] as const,
    );
  await database('ww.profile', text);
  await page.evaluate((t) => localStorage.setItem('ww.profile', t), text);

  await game.open();
  const now = await saves(page);
  expect(now).toMatchObject({ saved: true, problem: 'journey_set_aside', journey: null });
  await expect(page.getByTestId('begin')).toHaveAttribute('data-saved', 'false');
  expect(await database('ww.profile.aside.1', null)).toBe(text);
  await game.open();
  expect((await saves(page)).problem).toBeNull();
});

test('ten round trips leave nothing behind', async ({ page, game }, testInfo) => {
  // Once per renderer is enough: the upright phone (WebGPU where there is one) and WebGL 2.
  test.skip(!['phone', 'webgl2'].includes(testInfo.project.name), 'the leak is checked on phone and webgl2');
  // Each journey starts the game canvas afresh: a few seconds each on a software renderer.
  test.setTimeout(300_000);
  await game.open();
  const canvases = () => page.locator('canvas').count();
  await game.renderer();
  const titleCanvases = await canvases();
  let first = { draws: 0, shadow: 0 };
  // Entered per journey (development's strict mode enters twice): the same each round.
  let perRound = 0;
  for (let round = 1; round <= 10; round++) {
    await begin(page);
    if (round === 1 || round === 10) {
      const perf = await game.perf(30);
      // On a busy desk the frame governor may hold the sun's shadow (some ten draws) in one of the two: no leak.
      if (round === 1) first = { draws: perf.drawCalls, shadow: perf.shadowEvery };
      else
        expect(Math.abs(perf.drawCalls - first.draws)).toBeLessThanOrEqual(
          perf.shadowEvery === first.shadow ? 8 : 20,
        );
    }
    await leave(page);
    await page.getByTestId('to-title').click();
    await expect(screen(page)).toHaveAttribute('data-screen', 'title');
    const now = await sessions(page);
    if (round === 1) perRound = now.opened;
    expect(now).toEqual({ live: 0, opened: round * perRound });
  }
  // The title mounts its diorama when the page is next idle (Title.tsx): wait for it, then count.
  await expect.poll(canvases).toBe(titleCanvases);
});
