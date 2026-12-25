// Exploration end to end (card M2.D2): on the Hollow Ravine's fixed layout the Wayfarer leaves the Wake, walks round
// the ravine's walls to the hidden workshop (`moveTo(site)`), channels it (`interact()`), takes the Crystal Lens and
// carries it home by the recall (`recall()`), and the relic is delivered in the Wake; and the workshop's guard, the
// Hollow Stalker, comes out only beyond the Wake, gives up when the recall takes the Wayfarer into it, and guards its
// post again. God mode (the dev panel) keeps the walks to the far site free of falls; every run replays in Node with its
// cheats to the browser's hash. Screenshots per project (`pnpm e2e explore --all`): `explore-site`, `explore-relic`,
// `explore-home`, `explore-guard`.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

const MAP = 'hollow_ravine';
const SEED = 'e2e-explore';
const SITE = 'hidden_workshop';
/** A crowd of Hollowlings in place of the Ravine's script, whose Screamers have no model yet (debt: M3.B1). */
const CROWD = 6;

/** How many of `event` the session has emitted (the dev panel's count). */
const seen = (page: Page, event: string): Promise<number> =>
  page.evaluate(
    (type) =>
      (
        window as unknown as { __game: { dev: { seen(): Record<string, number> | null } } }
      ).__game.dev.seen()?.[type] ?? 0,
    event,
  );

test('out and back: the Wake left, the hidden workshop found, its relic carried home by one recall', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(300_000);
  await game.play(MAP, SEED, 'fixed', CROWD);
  await game.god();
  const hud = page.getByTestId('hud');

  // Out of the Wake and up the ravine, round its walls, to the hidden workshop deep off the road.
  const there = await game.moveTo(SITE);
  expect(await seen(page, 'wake_left')).toBeGreaterThanOrEqual(1);
  expect(['far', 'lost']).toContain(there.band);
  await expect(hud).not.toHaveAttribute('data-band', 'wake');
  await expect(page.getByTestId('hud-interact')).toBeVisible();
  await shot('explore-site');

  // Channelled to the find: the lens and the relic parts dropped at it.
  const found = await game.interact('site_found');
  expect(found.discovery?.id).toBe(SITE);
  expect(found.sites.find((s) => s.discovery === SITE)?.found).toBe(true);

  // The lens is held for (the parts drift in by themselves): the Interact button offers it, held it is carried.
  let carried = found;
  for (let tries = 0; tries < 3 && !carried.carrying; tries++) {
    await expect.poll(async () => (await game.state()).interact.offered, { timeout: 10_000 }).toBe('relic');
    await game.interact('pickup', 300);
    carried = await game.steps(2);
  }
  expect(carried.carrying).toBe('crystal_lens');
  await shot('explore-relic');

  // Home by the recall (beyond the lost band it never rests): landed in the Wake, the lens delivered on landing.
  const delivered = await seen(page, 'relic_delivered');
  const home = await game.recall();
  expect(home.band).toBe('wake');
  expect(home.recall.count).toBe(1);
  await expect.poll(async () => (await game.state()).carrying).toBeNull();
  expect(await seen(page, 'relic_delivered')).toBe(delivered + 1);
  await expect(hud).toHaveAttribute('data-band', 'wake');
  await shot('explore-home');

  // The run, god mode and all, replays in Node to the same hash.
  const played = await game.log();
  const again = await game.replayInNode(played.text, played.cheats);
  expect(again.hash).toBe(played.hash);
});

test('the guard outside: the Hollow Stalker comes out beyond the Wake, gives up in it, and guards again', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(300_000);
  await game.play(MAP, SEED, 'fixed', CROWD);
  await game.god();

  // To the workshop: its guard came out and was roused on the way, far beyond the Wake (the post stands 3 m off it).
  const out = await game.moveTo(SITE);
  expect(['far', 'lost']).toContain(out.band);
  await expect.poll(() => seen(page, 'hollow_roused')).toBe(1);
  expect(out.hollow).toBeGreaterThanOrEqual(1);
  // It hunts: its blows warn (the god mode refuses them).
  await expect
    .poll(async () => (await game.state()).warnings, { timeout: 15_000, intervals: [50] })
    .toBeGreaterThan(0);
  await shot('explore-guard');

  // The recall into the Wake: it gives up and goes back to its post (within 3 s, hollow.md#guards), roused no more.
  const home = await game.recall();
  expect(home.band).toBe('wake');
  await game.steps(180);
  expect(await seen(page, 'hollow_roused')).toBe(1);

  // Out again: it guarded its post and comes out once more. (Wounded by the blade, it rouses whenever the Wayfarer
  // leaves the Wake: at least once more.)
  await game.moveTo(SITE);
  await expect.poll(() => seen(page, 'hollow_roused')).toBeGreaterThanOrEqual(2);

  const played = await game.log();
  const replayed = await game.replayInNode(played.text, played.cheats);
  expect(replayed.hash).toBe(played.hash);
});
