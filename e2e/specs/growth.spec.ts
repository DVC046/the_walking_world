// The colossus's growth in the run (card M4.C6): a development start holding both turret upgrades wears them on the
// walking body's back; each `structure_fired` flashes on its socket and a teal bolt flies to its body. The Wayfarer
// brought low by the dev panel inside the Wake: the Resonance Pulse's ring spreads and the heal shows; fallen, it is
// lifted and set down beside the colossus, not on it. Trail of Light held: a dash's line glows on the ground.
// Screenshots per project: `growth-turret`, `growth-pulse`, `growth-trail`.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

type Stats = Record<string, number>;
type Handle = { effects(): Stats; perf(): { drawCalls: number } };

const effects = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: Handle }).__game.effects());

/** Until a frame draws some of `key` (checked every frame: a bolt flies under a second, a flash a quarter of one). */
const drawnSome = (page: Page, key: string, timeout = 60_000) =>
  page.waitForFunction((k) => ((window as unknown as { __game: Handle }).__game.effects()[k] ?? 0) > 0, key, {
    timeout,
  });

/** The causeway on `seed`, the run holding `query`'s upgrades or boons (game/sample.ts), once it has stepped. */
async function start(
  page: Page,
  game: { open(o: { query: string }): Promise<void> },
  seed: string,
  query: string,
) {
  await game.open({ query: `play=causeway&seed=${seed}&layout=fixed&boons=first&${query}` });
  await page.waitForFunction(
    () =>
      ((window as unknown as { __game: { play(): { step: number } | null } }).__game.play()?.step ?? 0) >= 1,
    undefined,
    { timeout: 30_000 },
  );
}

test('the turrets held stand on the back, fire bolts and flash', async ({ page, game, shot }) => {
  test.setTimeout(120_000);
  await start(page, game, 'e2e-turret', 'upgrades=turret_mount,twin_turrets');
  await expect.poll(async () => (await effects(page)).worn, { timeout: 20_000 }).toBe(2);
  await expect
    .poll(async () => (await effects(page)).turrets, { message: 'a turret on each back socket' })
    .toBe(2);
  await game.god();
  await game.spawn('hollowling');
  await game.waitFor('structure_fired', 60 * 40);
  // Behind the colossus, the camera sees its back and the turrets on it.
  const now = await game.state();
  const h = now.colossus.heading;
  await game.moveTo(now.colossus.x - 7 * Math.sin(h), now.colossus.z - 7 * Math.cos(h), {
    within: 2.5,
    steps: 300,
  });
  await game.release();
  await drawnSome(page, 'bolts');
  await shot('growth-turret');
  await drawnSome(page, 'flashes');
  const e = await effects(page);
  expect(e.dimmed, 'no zone broken: the turrets are lit').toBe(0);
});

test('brought low, the colossus pulses and heals; fallen, it is set down beside the colossus', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(120_000);
  await start(page, game, 'e2e-pulse', '');
  await game.steps(30);
  await game.cheat('energy');
  await game.cheat('low');
  await drawnSome(page, 'pulses', 20_000);
  await drawnSome(page, 'heals', 10_000);
  await shot('growth-pulse');
  // The lift's wave is the pulse too; the Wayfarer lands beside the body, not on its back.
  await game.cheat('energy');
  await game.cheat('fall');
  const lifted = await game.waitFor('wayfarer_lifted', 600);
  const apart = Math.hypot(lifted.wayfarer.x - lifted.colossus.x, lifted.wayfarer.z - lifted.colossus.z);
  expect(apart, 'set down beside the colossus').toBeGreaterThan(1);
  await drawnSome(page, 'pulses', 10_000);
});

test('Trail of Light held: a dash leaves a glowing line', async ({ page, game, shot, hasTouch }) => {
  test.setTimeout(90_000);
  await start(page, game, 'e2e-trail', 'held=trail_of_light');
  await game.steps(20);
  const dash = page.getByTestId('skill-dash');
  await (hasTouch ? dash.tap() : dash.click());
  await drawnSome(page, 'lines', 10_000);
  await shot('growth-trail');
  const draws = await page.evaluate(() => (window as unknown as { __game: Handle }).__game.perf().drawCalls);
  expect(draws, 'the frame checks: a line is a batch').toBeLessThan(110);
});
