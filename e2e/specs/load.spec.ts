// The first load on the reference phone (card M5.D2, docs/systems/performance.md#the-first-load): a production build
// (fixtures/build.ts, gzipped as a static host serves it), a fresh visit through Chrome's phone emulation with the CPU
// 4× slower and a 4G line. What the page fetches until the title's diorama has drawn stays under its budget, and the
// title answers (Begin can be pressed) and draws in time. The service worker's caching after it is not counted: the
// page's own requests are. Screenshot: `load-title`.
import { build, buildPort, preview } from '../fixtures/build';
import { deskLoad, expectFrames } from '../fixtures/desk';
import { expect, test } from '../fixtures/test';

/** The bytes over the wire until the title has drawn (gzipped): the shell, three, the diorama's models, the fonts. */
const FIRST_LOAD_BYTES = 800_000;
/** From navigation to Begin answering a press, on the reference phone's stand-in. */
const INTERACTIVE_MS = 3_500;
/** From navigation to the diorama's first frame: it starts once the page is idle (Title.tsx). */
const DRAWN_MS = 8_000;
/** The stand-in for a mid Android of 2023 (technical-design.md#platforms): its CPU, and a 4G line. */
const CPU_SLOWDOWN = 4;
const LINE = { latency: 60, downloadThroughput: (9_000_000 / 8) | 0, uploadThroughput: (1_500_000 / 8) | 0 };

let stop: (() => void) | null = null;

test.use({ baseURL: `http://localhost:${buildPort('load')}` });

test.beforeAll(async () => {
  test.setTimeout(300_000);
  await build('load');
  stop = await preview('load');
});

test.afterAll(() => {
  stop?.();
});

test('the first load: under its budget, the title answering and drawn in time', async ({
  page,
  shot,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'the reference phone only');
  test.setTimeout(120_000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, ...LINE });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const sizes = new Map<string, number>();
  const urls = new Map<string, string>();
  let counting = true;
  cdp.on('Network.requestWillBeSent', (e) => urls.set(e.requestId, e.request.url));
  cdp.on('Network.loadingFinished', (e) => {
    if (counting) sizes.set(e.requestId, e.encodedDataLength);
  });

  const desk = deskLoad();
  const from = Date.now();
  await page.goto('/play/');
  const begin = page.getByTestId('begin');
  await begin.waitFor({ state: 'visible', timeout: 30_000 });
  const shown = Date.now() - from;
  // Answering: a press reaches React (the handler runs) once the shell has hydrated: a no-op trial click.
  await begin.click({ trial: true, timeout: 30_000 });
  const interactive = Date.now() - from;
  await expect(page.locator('[data-renderer]')).not.toHaveAttribute('data-renderer', 'pending', {
    timeout: 60_000,
  });
  const drawn = Date.now() - from;
  // Let the frame's own fetches finish before counting stops.
  await page.waitForLoadState('networkidle');
  counting = false;
  await shot('load-title');

  const bytes = [...sizes.values()].reduce((a, b) => a + b, 0);
  const biggest = [...sizes]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(
      ([id, n]) => `${(urls.get(id) ?? '?').replace(/^https?:\/\/[^/]+/, '')} ${(n / 1000).toFixed(0)} kB`,
    );
  const description = `${sizes.size} requests, ${(bytes / 1000).toFixed(0)} kB until drawn; Begin shown at ${shown} ms, answers at ${interactive} ms, drawn at ${drawn} ms (CPU ${CPU_SLOWDOWN}×, 9 Mbps, 60 ms); biggest: ${biggest.join(', ')}`;
  console.log(`load: ${description}`);
  testInfo.annotations.push({ type: 'load', description });
  expect(bytes, 'the first load (bytes)').toBeLessThan(FIRST_LOAD_BYTES);
  // Timed on the wall clock: a miss on a loaded desk is noted, not failed (fixtures/desk.ts).
  const busy = desk();
  expectFrames(testInfo, 'Begin answering', interactive, busy, INTERACTIVE_MS);
  expectFrames(testInfo, 'the diorama drawn', drawn, busy, DRAWN_MS);
});
