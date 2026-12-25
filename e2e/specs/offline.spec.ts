// Offline (card M5.D1): a production build (built here to `.build/offline-client`, served by `vite preview` on
// 5537 + 10 × DEV_SLOT), since the dev server has no service worker. Loaded once online, the worker keeps the build;
// offline the page loads again and plays a quick journey with no request lost; the browser finds it installable. A new
// version waits through a map and takes over at the title. Screenshots: `screenshots/e2e-offline-*.png`.
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const client = join(root, 'apps', 'client');
const out = join(root, '.build', 'offline-client');
const vite = join(client, 'node_modules', 'vite', 'bin', 'vite.js');
const port = 5537 + 10 * (Number(process.env.DEV_SLOT ?? 0) || 0);
let preview: ChildProcess | null = null;

test.use({ baseURL: `http://localhost:${port}` });
test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(300_000);
  const built = spawnSync(process.execPath, [vite, 'build', '--outDir', out, '--emptyOutDir'], {
    cwd: client,
    encoding: 'utf8',
  });
  if (built.status !== 0) throw new Error(`the build failed:\n${built.stdout}\n${built.stderr}`);
  preview = spawn(
    process.execPath,
    [vite, 'preview', '--outDir', out, '--port', String(port), '--strictPort'],
    {
      cwd: client,
      stdio: 'ignore',
    },
  );
  await expect
    .poll(
      () =>
        fetch(`http://localhost:${port}/`).then(
          (r) => r.ok,
          () => false,
        ),
      { timeout: 30_000 },
    )
    .toBe(true);
});

test.afterAll(() => {
  preview?.kill();
});

const screen = (page: Page) => page.locator('[data-screen]');

/** Opens the build and waits for its worker to control the page: every file of the build is cached by then. */
async function load(page: Page): Promise<void> {
  await page.goto('/');
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 60_000 });
}

/** Begin from the title: the first time the awakening (skipped: the expedition), later a journey from the hub. */
async function begin(page: Page, journey: string): Promise<void> {
  await page.getByTestId('begin').click();
  await expect(screen(page)).not.toHaveAttribute('data-screen', 'title');
  if ((await screen(page).getAttribute('data-screen')) === 'awakening')
    await page.getByTestId('story-skip').click();
  else await page.getByTestId(`journey-${journey}`).click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
}

async function leave(page: Page): Promise<void> {
  await page.getByTestId('pause').click();
  await page.getByTestId('leave').click();
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'left');
}

test('loaded once, it loads offline and plays a quick journey; installable', async ({
  page,
  context,
  shot,
}) => {
  test.setTimeout(120_000);
  await load(page);
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // Playwright's contexts are incognito, where nothing installs: every other reason is the build's.
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
  const cached = await page.evaluate(async () => {
    const keys = (await caches.keys()).filter((k) => k.startsWith('ww-'));
    return { caches: keys.length, files: (await (await caches.open(keys[0] ?? '')).keys()).length };
  });
  expect(cached.caches).toBe(1);
  expect(cached.files).toBeGreaterThan(50);

  await context.setOffline(true);
  const lost: string[] = [];
  page.on('requestfailed', (r) => lost.push(r.url()));
  await page.reload();
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');
  await shot('offline-title');

  // The first Begin is the expedition's awakening; left, the title's Begin opens the hub: the causeway's quick journey.
  await begin(page, 'ashen_expedition');
  await leave(page);
  await page.getByTestId('to-title').click();
  await begin(page, 'quick_causeway');
  await page.waitForTimeout(3000);
  await shot('offline-play');
  await leave(page);
  expect(lost, 'requests lost offline').toEqual([]);
});

test('a new version waits through a map and takes over at the title', async ({ page }) => {
  test.setTimeout(120_000);
  await load(page);
  const sw = join(out, 'sw.js');
  const before = readFileSync(sw, 'utf8');
  const version = /const VERSION = '([0-9a-f]+)';/.exec(before)?.[1] ?? '';
  expect(version).not.toBe('');
  await page.evaluate(() => {
    (window as unknown as { kept: boolean }).kept = true;
  });
  await begin(page, 'ashen_expedition');

  try {
    // The next build: another version beside the one running, found while a map plays.
    writeFileSync(sw, before.replace(`'${version}'`, `'${version}next'`));
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.update()));
    await page.waitForFunction(
      () => navigator.serviceWorker.getRegistration().then((r) => !!r?.waiting),
      null,
      {
        timeout: 60_000,
      },
    );
    await page.waitForTimeout(1000);
    await expect(screen(page)).toHaveAttribute('data-screen', 'play');
    expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBe(true);

    // Left, through the result, to the title: the new version takes over and the page loads on it.
    await leave(page);
    expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBe(true);
    const reloaded = page.waitForEvent('load');
    await page.getByTestId('to-title').click();
    await reloaded;
    await expect(screen(page)).toHaveAttribute('data-screen', 'title');
    expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBeUndefined();
    await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([`ww-${version}next`]);
  } finally {
    writeFileSync(sw, before);
  }
});
