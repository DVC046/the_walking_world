// The skills and the giant's answer on screen (card M1.C2): the Mark pressed on its button (a tap on touch, a click
// then a click on the button by mouse) or by E shows its sigil and the colossus's wind-up on the ground, then the
// slam's impact; the button shows its rest. Screenshots per project (`pnpm e2e skills --all`): `skills-mark` during
// the wind-up, `skills-impact` just after the blow.
import type { Page } from '@playwright/test';
import { deskLoad, expectFrames } from '../fixtures/desk';
import { expect, test } from '../fixtures/test';

interface Seen {
  step: number;
  warnings: number;
  telegraphs: number;
  marks: number;
  blows: number;
  fists: number;
}

/** What is drawn now (also run in the page each frame by `until`). */
const look = () => {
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
};
const lookSource = look.toString();
const seen = (page: Page) => page.evaluate(look);

/**
 * Every frame's look, recorded in the page from the first call (card M3.D3): a look from Node every 30 ms misses a
 * short state on a loaded desk (the Mark's wind-up between two looks); the frames' looks miss none.
 */
const looks = (page: Page, after: number) =>
  page.evaluate((i) => {
    const w = window as unknown as { __looks?: Seen[]; __look(): Seen };
    if (!w.__looks) {
      const all: Seen[] = [];
      w.__looks = all;
      const frame = () => {
        all.push(w.__look());
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
    return w.__looks.slice(i);
  }, after);

/** Until `test` holds of a frame's look, for at most `steps` steps; returns that look, or the last. */
async function until(page: Page, test: (s: Seen) => boolean, steps: number): Promise<Seen> {
  await page.evaluate(`window.__look = () => (${lookSource})()`);
  let last = await seen(page);
  const end = last.step + steps;
  if (test(last)) return last;
  let read = (await looks(page, 0)).length;
  while (last.step < end) {
    await page.waitForTimeout(30);
    const fresh = await looks(page, read);
    read += fresh.length;
    for (const s of fresh) if (test(s)) return s;
    last = fresh.at(-1) ?? last;
  }
  return last;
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

// Card M3.C6: a paint first drawn mid-run (the HUD's recall ring, its compass) made the browser's raster build its GPU
// pipeline then, stalling a frame 160–420 ms on WebGPU; the HUD warms them as the screen opens (hud.css, `data-warm`).
// Time a frame with one worker (`--workers=1`): three on one GPU add 27–53 ms frames.
test('the first dash, the first leaving of the Wake and the first Hollow stall no frame', async ({
  page,
  game,
  hasTouch,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'timed on the phone project');
  test.setTimeout(90_000);
  await game.play('causeway', 'e2e-first-draws');
  // The dev panel's own first paint is not the game's: open it once before the timing (a full core changes no band).
  await game.cheat('energy');
  await game.steps(60);
  const worst: Record<string, number> = {};
  const desk = deskLoad();
  const timed = async (what: string, act: () => Promise<unknown>) => {
    await frames.start(page);
    await act();
    await game.steps(40);
    worst[what] = Math.round(Math.max(...(await frames.stop(page))));
  };
  // The dash takes the Wayfarer out of the Wake: its streak, its ghost, the recall and the compass. The Wayfarer starts
  // 12 m ahead of the colossus, which closes 1.2 m a second: under load the dash fell short (card M4.D4), so it first
  // walks on to 13 m ahead, inside the Wake (14 m), facing away from the giant; the dash's 5 m then leave it.
  const near = await game.state();
  await game.moveTo(near.wayfarer.x, near.colossus.z + 13, { within: 0.5 });
  expect((await game.state()).band, 'still in the Wake before the dash').toBe('wake');
  const dash = page.getByTestId('skill-dash');
  await timed('dash', () => (hasTouch ? dash.tap() : dash.click()));
  expect((await game.state()).band, 'the dash left the Wake').not.toBe('wake');
  await timed('far', () => game.away(50));
  expect((await game.state()).hollow, 'no Hollow yet').toBe(0);
  await timed('hollow', () => game.spawn('hollowling'));
  testInfo.annotations.push({ type: 'frames', description: JSON.stringify(worst) });
  // A frame over 33 ms fails with one worker; with more, three on one GPU stall 27–53 ms on their own, so
  // only a pipeline's stall (160 ms and up) fails.
  const limit = testInfo.config.workers === 1 ? 33 : 100;
  // A desk loaded by other work stalls frames on its own: such a miss is noted, not failed (card M3.D3).
  const busy = desk();
  for (const [what, ms] of Object.entries(worst)) {
    expectFrames(testInfo, `the longest frame around the first ${what}`, ms, busy, limit + 1);
  }
});
