// The follow camera's frames (card M2.C2): the Wake's frame inside it, closer out of it, by the simulation's band; a
// walk from beside the colossus to 40 m ahead along its road and back never loses the Wayfarer off the screen (the
// colossus fades its parts in the way, the Wayfarer and the Hollow behind anything are outlined); the boss frame by
// its test hook; the Mark's slam held in view, its strike and the colossus's fists on the screen.
// Screenshots per project (`pnpm e2e camera --all`): `camera-wake`, `camera-explore`, `camera-behind`, `camera-boss`,
// `camera-slam`.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

interface Screen {
  x: number;
  y: number;
}
interface Stats {
  frame: string;
  moment: boolean;
  showing: boolean;
  wayfarer: Screen;
  slamScreen: { strike: Screen; fists: Screen } | null;
}

const stats = (page: Page): Promise<Stats> =>
  page.evaluate(() =>
    (window as unknown as { __game: { camera: { stats(): Stats } } }).__game.camera.stats(),
  );

/** On the canvas (normalised device coordinates within ±1, with a margin). */
const onScreen = (p: Screen, margin = 0.02) => Math.abs(p.x) <= 1 - margin && Math.abs(p.y) <= 1 - margin;

/** Reads the camera every 100 ms until `done` settles, and returns every Wayfarer place seen off the screen. */
async function watch(page: Page, done: Promise<unknown>): Promise<Screen[]> {
  const off: Screen[] = [];
  let over = false;
  const finished = done.finally(() => {
    over = true;
  });
  while (!over) {
    const s = await stats(page);
    if (!onScreen(s.wayfarer)) off.push(s.wayfarer);
    await page.waitForTimeout(100);
  }
  await finished;
  return off;
}

test('the frame by the band; the Wayfarer kept on screen from the Wake to 40 m and back; the boss hook', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(150_000);
  const start = await game.play('broken_causeway', 'e2e-camera');
  const near = await game.state();
  await game.moveTo(near.colossus.x + 3, near.colossus.z + 7, { within: 1.5 });
  await expect.poll(async () => (await stats(page)).frame).toBe('wake');
  await shot('camera-wake');

  // Out along its road to 40 m ahead of it, and back to its side: the frame closes in out there, the Wayfarer never leaves the screen.
  const here = await game.state();
  const out = await watch(page, game.moveTo(start.colossus.x, here.colossus.z + 40, { within: 1.5 }));
  expect(out, 'the Wayfarer off the screen on the way out').toEqual([]);
  expect((await game.state()).band).not.toBe('wake');
  await expect.poll(async () => (await stats(page)).frame).toBe('explore');
  await shot('camera-explore');
  const back = await game.state();
  const home = await watch(page, game.moveTo(back.colossus.x + 4, back.colossus.z + 4, { within: 1.5 }));
  expect(home, 'the Wayfarer off the screen on the way back').toEqual([]);
  await expect.poll(async () => (await stats(page)).frame).toBe('wake');
  // Beyond the colossus from the camera (it stands south-west): the giant between them, the Wayfarer outlined.
  await game.release();
  await shot('camera-behind');
  expect(onScreen((await stats(page)).wayfarer)).toBe(true);

  await page.evaluate(() =>
    (window as unknown as { __game: { camera: { boss(on: boolean): void } } }).__game.camera.boss(true),
  );
  await expect.poll(async () => (await stats(page)).frame).toBe('boss');
  await page.waitForTimeout(1500);
  await shot('camera-boss');
  await page.evaluate(() =>
    (window as unknown as { __game: { camera: { boss(on: boolean): void } } }).__game.camera.boss(false),
  );
  await expect.poll(async () => (await stats(page)).frame).toBe('wake');
});

test("the Mark's slam in view: its strike and the colossus's fists on the screen", async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(150_000);
  let now = await game.play('causeway', 'e2e-camera-slam');
  now = await game.spawn('hollowling');
  // Behind the colossus (the camera follows from behind), until the group closes in.
  const by = now.step + 60 * 40;
  let upon = false;
  while (now.step < by && !upon) {
    now = await game.moveTo(now.colossus.x, now.colossus.z - 4, { within: 2.5, steps: 20 });
    now = await game.steps(8);
    upon = await page.evaluate(
      () =>
        ((window as unknown as { __game: { play(): { warnings: number } | null } }).__game.play()?.warnings ??
          0) > 0,
    );
  }
  await game.release();
  expect(upon, 'the group is upon us').toBe(true);

  // Counted from before the press: the blow may land while the view is read.
  const fired = game.waitFor('support_fired', 300);
  await game.mark();
  // The wind-up is short (0.75 s): the view widens and turns to the slam at once, and holds it through the blow.
  await expect.poll(async () => (await stats(page)).showing, { intervals: [50] }).toBe(true);
  await fired;
  await page.waitForTimeout(150);
  const s = await stats(page);
  expect(s.frame).toBe('boss');
  expect(s.slamScreen, 'a slam seen').not.toBeNull();
  if (s.slamScreen) {
    expect(onScreen(s.slamScreen.strike), `the strike on screen ${JSON.stringify(s.slamScreen)}`).toBe(true);
    expect(onScreen(s.slamScreen.fists), `the fists on screen ${JSON.stringify(s.slamScreen)}`).toBe(true);
  }
  expect(onScreen(s.wayfarer), 'the Wayfarer on screen').toBe(true);
  await shot('camera-slam');
});

/** The share of the picture that is no colour at all: nothing in a map is, its darkest shade is a dark brown. */
async function blackness(page: Page): Promise<number> {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const c = canvas.getContext('2d') as CanvasRenderingContext2D;
    c.drawImage(image, 0, 0);
    const p = c.getImageData(0, 0, image.width, image.height).data;
    let black = 0;
    for (let i = 0; i < p.length; i += 4)
      if (Math.max(p[i] as number, p[i + 1] as number, p[i + 2] as number) < 3) black++;
    return black / (p.length / 4);
  }, png);
}

test("the giant's stone is lit whether or not a window is open through it", async ({ game, page, shot }) => {
  let now = await game.play('causeway', 'e2e-camera-lit');
  await game.steps(30);
  expect(await blackness(page), 'black beside the giant').toBeLessThan(0.01);
  // Behind it: the window opens.
  now = await game.moveTo(now.colossus.x, now.colossus.z - 4, { within: 2.5, steps: 600 });
  await game.release();
  await game.steps(60);
  expect(await blackness(page), 'black behind the giant').toBeLessThan(0.01);
  await shot('camera-lit');
});
