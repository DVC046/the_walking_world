// The session (card M0.C3): the sample causeway at `/?play`, walked from the start to the map's north edge by
// the keys (real key events, steered by what the dev handle reads), a stretch by the floating stick (real touch
// events; the mouse held where there is no touch), and left and entered again three times without anything left behind: one session at a time, the
// same draws at the start each time. Screenshots per project (`pnpm e2e play --all`: phone, sideways, desktop…).
import type { Page } from '@playwright/test';
import { expectFrames } from '../fixtures/desk';
import { wallFor } from '../fixtures/driver';
import { expect, test } from '../fixtures/test';

interface Point {
  x: number;
  z: number;
}

interface Projection {
  map: { id: string; width: number; height: number; start: Point; route: Point[]; length: number };
  step: number;
  wayfarer: Point & { facing: number };
  colossus: Point & { heading: number; distance: number; arrived: boolean };
  ended: boolean;
  paused: boolean;
  logged: number;
  dropped: number;
}

type Handle = {
  play(): Projection | null;
  sessions(): { live: number; opened: number };
  flow: { getState(): { go(screen: string): void } };
};

const play = (page: Page) => page.evaluate(() => (window as unknown as { __game: Handle }).__game.play());

/** Waits for the session to have run `n` more steps (counted in steps, so a slow machine walks as far). */
async function steps(page: Page, n: number): Promise<Projection> {
  const from = (await play(page))?.step ?? 0;
  await page.waitForFunction(
    (target) => ((window as unknown as { __game: Handle }).__game.play()?.step ?? 0) >= target,
    from + n,
    { timeout: wallFor(n, 20_000) },
  );
  return (await play(page)) as Projection;
}

/**
 * The keys that walk the map's direction (dx, dz) on screen: the camera's yaw is 225° (framing.ts), so screen
 * right is (cos, −sin) = (−½√2, ½√2) on the map and screen down (sin, cos) = (−½√2, −½√2): north is up-right.
 */
const YAW = (5 * Math.PI) / 4;
function keysFor(dx: number, dz: number): string[] {
  const right = dx * Math.cos(YAW) - dz * Math.sin(YAW);
  const down = dx * Math.sin(YAW) + dz * Math.cos(YAW);
  const len = Math.hypot(right, down) || 1;
  const keys: string[] = [];
  if (right / len > 0.38) keys.push('KeyD');
  if (right / len < -0.38) keys.push('KeyA');
  if (down / len > 0.38) keys.push('KeyS');
  if (down / len < -0.38) keys.push('KeyW');
  return keys;
}

/** Shots of the colossus walking beside a still Wayfarer, a third of a second apart (card M0.C4). */
const STRIDE_SHOTS = 4;

/** The route's point `ahead` m further north than `z` (the route runs south to north). */
function routeAhead(route: Point[], z: number, ahead: number): Point {
  const want = z + ahead;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1] as Point;
    const b = route[i] as Point;
    if (b.z >= want) {
      const t = (want - a.z) / (b.z - a.z || 1);
      return { x: a.x + (b.x - a.x) * Math.max(0, Math.min(1, t)), z: want };
    }
  }
  return route.at(-1) as Point;
}

test('the sample is walked end to end by keys and by touch; leaving and entering again leaks nothing', async ({
  page,
  game,
  shot,
}, testInfo) => {
  test.setTimeout(240_000);
  await game.open({ query: 'play' });
  expect(await game.screen()).toBe('play');
  const renderer = await game.renderer();
  expect(['webgpu', 'webgl2']).toContain(renderer.backend);
  const start = await steps(page, 30);
  expect(start.map.id).toBe('sample_causeway');
  expect(start.wayfarer.z).toBeCloseTo(start.map.start.z, 0);
  const first = await game.perf(60);
  expect(first.drawCalls).toBeLessThanOrEqual(first.budget);
  await shot('play-start');

  // Touch: the floating stick held toward the screen's top-right walks the Wayfarer north; the mouse held
  // there does the same where there is no touch.
  const box = await page.getByTestId('play-surface').boundingBox();
  if (!box) throw new Error('no surface');
  let touched: Projection;
  if (testInfo.project.use.hasTouch) {
    const from = { x: box.x + box.width * 0.22, y: box.y + box.height * 0.6 };
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let i = 1; i <= 8; i++)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: from.x + 5 * i, y: from.y - 5 * i }],
      });
    touched = await steps(page, 60);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.3);
    await page.mouse.down();
    touched = await steps(page, 60);
    await page.mouse.up();
  }
  expect(touched.wayfarer.z - start.wayfarer.z).toBeGreaterThan(2);

  // Keys: north along the route to the map's edge, steered four times a second.
  let held: string[] = [];
  let now = touched;
  const deadline = Date.now() + 150_000;
  while (now.wayfarer.z < now.map.height - 3 && Date.now() < deadline) {
    const to = routeAhead(now.map.route, now.wayfarer.z, 4);
    const keys = keysFor(to.x - now.wayfarer.x, to.z - now.wayfarer.z);
    for (const k of held) if (!keys.includes(k)) await page.keyboard.up(k);
    for (const k of keys) if (!held.includes(k)) await page.keyboard.down(k);
    held = keys;
    now = await steps(page, 15);
  }
  for (const k of held) await page.keyboard.up(k);
  expect(now.wayfarer.z).toBeGreaterThan(now.map.height - 3.5);
  expect(now.logged).toBe(now.step);
  await shot('play-end');

  // Leave and enter again, three times: one session at a time, the same draws at the start.
  for (let round = 0; round < 3; round++) {
    await page.getByTestId('pause').click();
    await page.getByTestId('leave').click();
    await page.getByTestId('to-title').click();
    await expect(page.locator('[data-screen]')).toHaveAttribute('data-screen', 'title');
    expect(
      (await page.evaluate(() => (window as unknown as { __game: Handle }).__game.sessions())).live,
    ).toBe(0);
    expect(await play(page)).toBeNull();
    await page.evaluate(() => (window as unknown as { __game: Handle }).__game.flow.getState().go('play'));
    await expect(page.locator('[data-screen]')).toHaveAttribute('data-screen', 'play');
    const again = await steps(page, 30);
    expect(again.step).toBeLessThan(600);
    expect(again.wayfarer.z).toBeCloseTo(start.map.start.z, 0);
  }
  expect((await page.evaluate(() => (window as unknown as { __game: Handle }).__game.sessions())).live).toBe(
    1,
  );
  expect(await page.locator('canvas').count()).toBe(1);
  const last = await game.perf(60);
  // The same draws, but for the footfalls' dust rings that come and go (a pool of 8, game/colossus/tuning.ts).
  expect(Math.abs(last.drawCalls - first.drawCalls)).toBeLessThanOrEqual(8);

  testInfo.annotations.push({
    type: 'frame',
    description: `${testInfo.project.name} ${renderer.backend}: ${last.frameMs.toFixed(1)} ms mean, ${last.worstMs.toFixed(1)} ms worst, ${last.drawCalls} draws, ${Math.round(last.triangles / 1000)}k triangles, ratio ${last.pixelRatio}`,
  });
  console.log(`[frame] ${testInfo.annotations.at(-1)?.description}`);
});

test('the colossus walks: a sequence of its stride beside the Wayfarer', async ({ page, game, shot }) => {
  test.setTimeout(120_000);
  await game.open({ query: 'play' });
  const start = await steps(page, 30);
  // It walks while the Wayfarer is near: a few strides, then a shot every 20 steps.
  let now = await steps(page, 240);
  expect(now.colossus.distance).toBeGreaterThan(start.colossus.distance + 2);
  for (let i = 1; i <= STRIDE_SHOTS; i++) {
    await shot(`play-colossus-${i}`);
    now = await steps(page, 20);
  }
  expect(now.colossus.distance).toBeGreaterThan(start.colossus.distance + 3);
});

/**
 * The maps' starts under their skies, the landmark on its anchor beside the start (card M3.C4). The Black
 * Gate cannot be played until its modules are made: the ravine stands in under its sky (`&sky=`, development).
 */
const STARTS = [
  { name: 'broken_causeway', query: 'play=broken_causeway', sky: 'amber' },
  { name: 'hollow_ravine', query: 'play=hollow_ravine', sky: 'dusk' },
  { name: 'the_black_gate', query: 'play=hollow_ravine&sky=gate', sky: 'gate' },
  { name: 'pale_drifts', query: 'play=pale_drifts', sky: 'ashfall' },
  { name: 'cinder_wood', query: 'play=cinder_wood', sky: 'night' },
  { name: 'sunken_court', query: 'play=sunken_court', sky: 'dawn' },
] as const;

test("the maps' starts: each under its sky, the landmark in view, within the frame budget", async ({
  page,
  game,
  shot,
}, testInfo) => {
  test.setTimeout(120_000);
  for (const s of STARTS) {
    await game.open({ query: `${s.query}&seed=e2e-sky` });
    // The play chunk (three, the models) can take more than the default 5 s to arrive on a loaded machine.
    await expect(page.locator('.ww-play')).toHaveAttribute('data-sky', s.sky, { timeout: 30_000 });
    // Past the first frames (shaders, the models arriving, the governor settling).
    await steps(page, 180);
    const perf = await game.perf(120);
    expect(perf.drawCalls).toBeLessThanOrEqual(perf.budget);
    expectFrames(testInfo, `${s.name}'s mean frame`, perf.frameMs, perf.desk ?? 0);
    await shot(`play-sky-${s.name}`);
    testInfo.annotations.push({
      type: 'frame',
      description: `${testInfo.project.name} ${s.name}: ${perf.frameMs.toFixed(1)} ms mean, ${perf.drawCalls} draws, ${Math.round(perf.triangles / 1000)}k triangles, ratio ${perf.pixelRatio}`,
    });
    console.log(`[frame] ${testInfo.annotations.at(-1)?.description}`);
  }
});

test("the Ravine's Screamers are drawn: spawned, closing in, spitting (card M3.B1)", async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(120_000);
  await game.play('hollow_ravine', 'e2e-screamer');
  await game.god();
  await game.spawn('screamer');
  // They come within reach, hold off 10 to 14 m and wind up a spit: the fixture fails on a model not loaded.
  await game.waitFor('warned', 1200);
  await steps(page, 25);
  await shot('play-screamers');
  // Their spits land on the Wayfarer; on the upright phone they stand off the screen, its edge marking them.
  await steps(page, 330);
  await shot('play-screamers-spat');
});
