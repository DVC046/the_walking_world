// The sanctuary (card M4.C2): from the title, a profile with materials picks the arms on the body, builds Stone Knuckles
// and sees them on the model at once; a locked zone says "later in the journey"; the hotspots stand on the body, not
// under the panel; on every screen (`pnpm e2e sanctuary --all`). From the rest between maps: an upgrade bought there
// rides the journey under way to the next map. Screenshots: `screenshots/e2e-sanctuary*.png`.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

type Handle = {
  profile(): { materials: Record<string, number>; upgrades: string[] };
  flow: { getState(): { journey: { carry: { upgrades: string[] } } | null } };
  play(): { step: number } | null;
};

const profile = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: Handle }).__game.profile());

/** The upgrades the journey under way carries (the flow store's), or null without one. */
const carried = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __game: Handle }).__game.flow.getState().journey?.carry.upgrades ?? null,
  );

const screen = (page: Page) => page.locator('[data-screen]');

/** The profile on this device with `materials` (both stores, as the host keeps it), the page opened afresh on it. */
async function withMaterials(
  page: Page,
  open: () => Promise<void>,
  materials: Record<string, number>,
): Promise<void> {
  await open();
  const text = JSON.stringify({ save: 'e2e', rev: 1, profile: { ...(await profile(page)), materials } });
  await page.evaluate(
    (text) =>
      new Promise<void>((resolve, reject) => {
        localStorage.setItem('ww.profile', text);
        const db = indexedDB.open('the_walking_world', 1);
        db.onerror = () => reject(db.error);
        db.onsuccess = () => {
          const tx = db.result.transaction('texts', 'readwrite');
          tx.objectStore('texts').put(text, 'ww.profile');
          tx.oncomplete = () => {
            db.result.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    text,
  );
  await open();
  expect((await profile(page)).materials).toEqual(materials);
}

/** The hotspot of `zone` on screen and not under anything (the panel): what is at its centre is itself. */
async function onTop(page: Page, zone: string): Promise<boolean> {
  const spot = page.getByTestId(`spot-${zone}`);
  await expect(spot).toBeInViewport();
  const box = await spot.boundingBox();
  if (!box) return false;
  return page.evaluate(
    ([x, y, id]) => document.elementFromPoint(x, y)?.closest(`[data-testid="${id}"]`) !== null,
    [box.x + box.width / 2, box.y + box.height / 2, `spot-${zone}`] as const,
  );
}

test('from the title: the arms on the body, Stone Knuckles built and worn at once; a locked zone', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(90_000);
  await withMaterials(page, () => game.open(), { ashstone: 40, relic_parts: 10 });
  await page.getByTestId('open-sanctuary').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'sanctuary');
  const sanctuary = page.getByTestId('sanctuary');
  const stage = page.getByTestId('sanctuary-stage');

  // The hotspots stand on the body once it has loaded, in view above the panel.
  await expect(page.getByTestId('spot-arms')).toBeVisible({ timeout: 20_000 });
  for (const zone of ['arms', 'back']) expect(await onTop(page, zone), `the ${zone} hotspot`).toBe(true);

  // A locked zone, by its hotspot or its tab: later in the journey.
  await page.getByTestId('zone-legs').click();
  await expect(sanctuary).toHaveAttribute('data-zone', 'legs');
  await expect(page.getByTestId('zone-locked')).toBeVisible();
  await expect(page.getByTestId('spot-legs')).toHaveAttribute('data-locked', '');

  // The arms, from the body: Stone Knuckles can be built, the Quake Fists need them first.
  await page.getByTestId('spot-arms').click();
  await expect(sanctuary).toHaveAttribute('data-zone', 'arms');
  await expect(page.getByTestId('upgrade-quake_fists')).toContainText('Needs Stone Knuckles first');
  const build = page.getByTestId('buy-stone_knuckles');
  await build.scrollIntoViewIfNeeded();
  await expect(build).toBeInViewport();
  await page.waitForTimeout(1000);
  await shot('sanctuary');

  await build.click();
  await expect(page.getByTestId('upgrade-stone_knuckles')).toHaveAttribute('data-owned', 'true');
  await expect(page.getByTestId('sanctuary-said')).toContainText('Stone Knuckles now shows on the colossus');
  // On the model at once.
  await expect(stage).toHaveAttribute('data-worn', /\bstone_knuckles\b/, { timeout: 10_000 });
  const after = await profile(page);
  expect(after.upgrades).toEqual(['stone_knuckles']);
  expect(after.materials).toEqual({ ashstone: 25, relic_parts: 7 });
  // The next rank now asks only for materials (25 ashstone of 30).
  await expect(page.getByTestId('upgrade-quake_fists')).toContainText('Not enough materials');
  await page.waitForTimeout(500);
  await shot('sanctuary-bought');

  // The back: the Crystal Turret waits for the lens carried home.
  await page.getByTestId('zone-back').click();
  await expect(page.getByTestId('upgrade-turret_mount')).toContainText('Bring the Crystal Lens home first');

  // Back to the title; the knuckles stay on the body the next time.
  await page.getByTestId('sanctuary-back').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');
  await page.getByTestId('open-sanctuary').click();
  await expect(page.getByTestId('sanctuary-stage')).toHaveAttribute('data-worn', /\bstone_knuckles\b/, {
    timeout: 20_000,
  });
  await page.keyboard.press('Escape');
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');
});

test('from the rest: an upgrade bought between maps rides the journey to the next map', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(150_000);
  await withMaterials(page, () => game.open(), { ashstone: 15, relic_parts: 3 });
  await page.getByTestId('begin').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
  await page.waitForFunction(
    () => ((window as unknown as { __game: Handle }).__game.play()?.step ?? 0) >= 10,
    undefined,
    { timeout: 30_000 },
  );
  await game.cheat('arrive');
  await expect(screen(page)).toHaveAttribute('data-screen', 'rest', { timeout: 15_000 });

  await page.getByTestId('open-sanctuary').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'sanctuary');
  await page.getByTestId('buy-stone_knuckles').click();
  await expect(page.getByTestId('sanctuary-stage')).toHaveAttribute('data-worn', /\bstone_knuckles\b/, {
    timeout: 20_000,
  });
  expect(await carried(page)).toEqual(['stone_knuckles']);
  await page.waitForTimeout(500);
  await shot('sanctuary-rest');

  // Back to the rest, and on: the next map starts with the knuckles held.
  await page.getByTestId('sanctuary-back').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'rest');
  await page.getByTestId('open-sanctuary').click();
  await page.getByTestId('sanctuary-continue').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
  await expect(page.locator('.ww-play')).toHaveAttribute('data-sample', 'hollow_ravine');
  expect(await carried(page)).toEqual(['stone_knuckles']);
});
