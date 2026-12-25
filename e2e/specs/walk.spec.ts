// The GameDriver plays (card M0.D3): the Wayfarer walks beside the colossus on the sample causeway, by the
// project's real input (the floating stick by touch, the keys on the desktop), until the map ends; then the run's
// input log, replayed in Node on the same sample and seed, reaches the same hash as the browser's world.
import { expect, test } from '../fixtures/test';

/** The Wayfarer keeps within this many metres of the colossus's centre: under its belly, between its feet. */
const NEAR = 3;
/**
 * Farther than this behind it, the driver walks to it without a step budget: straight, then round by the way finder
 * after a stall, as a player goes round what pins it (M5.A4: a straight line held into a wall or a foot fell 14–38 m
 * behind at 1 m/s).
 */
const BEHIND = 6;

test('walks beside the colossus to the end, and the log replays in Node to the same hash', async ({
  game,
}) => {
  let now = await game.play('causeway', 'e2e-walk');
  // The walk takes the route's length at the colossus's pace (1.0 m/s), in real time: room for a slow machine.
  test.setTimeout(60_000 + (now.map.length / 1.0) * 2_000);
  expect(now.ended).toBe(false);

  let farthest = 0;
  while (!now.ended) {
    const { x, z } = now.colossus;
    const gap = Math.hypot(x - now.wayfarer.x, z - now.wayfarer.z);
    now = await game.moveTo(x, z, gap > BEHIND ? { within: NEAR } : { within: NEAR, steps: 30 });
    if (Math.hypot(now.colossus.x - now.wayfarer.x, now.colossus.z - now.wayfarer.z) <= NEAR)
      now = await game.steps(30);
    if (now.step > 600)
      farthest = Math.max(
        farthest,
        Math.hypot(now.colossus.x - now.wayfarer.x, now.colossus.z - now.wayfarer.z),
      );
  }
  await game.release();
  expect(now.colossus.arrived).toBe(true);
  // Beside it all the way, once caught up: never far enough for the colossus to wait.
  expect(farthest).toBeLessThan(12);

  const played = await game.log();
  expect(played.step).toBeGreaterThan(60 * (now.map.length / 1.0) * 0.9);
  const replayed = await game.replayInNode(played.text);
  expect(replayed.steps).toBe(played.step);
  expect(replayed.hash).toBe(played.hash);
});
