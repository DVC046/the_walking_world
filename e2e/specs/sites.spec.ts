// The sites on screen (card M2.C3): on a fixed seed of the Broken Causeway the Wayfarer walks up the road and off it to
// the Forgotten Shrine, its gold column drawn from afar; in reach the Interact button shows, held (a thumb on touch
// projects, F on the desktop) its ring fills over the channel until the shrine is found: the gold burst, the discovery's
// card with the shrine's name, what it gave and its line, the column sinking out. The run replays in Node to the same
// hash. Screenshots per project (`pnpm e2e sites --all`): `sites-column`, `sites-reach`, `sites-channel`, `sites-found`.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

interface Drawn {
  columns: number;
  burst: number;
  sites: number;
}

const drawn = (page: Page): Promise<Drawn> =>
  page.evaluate(() => {
    const e = (window as unknown as { __game: { effects(): Drawn } }).__game.effects();
    return { columns: e.columns, burst: e.burst, sites: e.sites };
  });

async function centre(locator: Locator): Promise<{ x: number; y: number }> {
  const b = await locator.boundingBox();
  if (!b) throw new Error('not drawn');
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** Holds Interact (a finger on its button on touch, else F) while `until` runs, then lets go. */
async function holdInteract<T>(
  page: Page,
  button: Locator,
  touch: boolean,
  until: () => Promise<T>,
): Promise<T> {
  if (touch) {
    const at = await centre(button);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    try {
      return await until();
    } finally {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
    }
  }
  await page.keyboard.down('KeyF');
  try {
    return await until();
  } finally {
    await page.keyboard.up('KeyF');
  }
}

const overlaps = (
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test('the shrine: its column from afar, Interact in reach, the channel held to the find and its reward', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  test.setTimeout(180_000);
  const start = await game.play('broken_causeway', 'e2e-sites');
  const shrine = start.sites.find((s) => s.discovery === 'forgotten_shrine');
  if (!shrine) throw new Error(`no shrine on the map: ${JSON.stringify(start.sites)}`);
  const interact = page.getByTestId('hud-interact');
  const card = page.getByTestId('hud-discovery');

  // The models load and every site's column stands; nothing to interact with at the start.
  await expect.poll(async () => (await drawn(page)).sites, { timeout: 20_000 }).toBe(start.sites.length);
  expect((await drawn(page)).columns).toBe(start.sites.length);
  await expect(interact).toBeHidden();

  // Up the road to the shrine's opening, then off it toward the shrine.
  await game.moveTo(start.map.route[0]?.x ?? 12, shrine.z - 14, { within: 1.5 });
  await game.moveTo(14.5, shrine.z, { within: 1.2 });
  // South-west of it in its clearing, so the camera sees it ahead with its column rising.
  await game.moveTo(26, shrine.z - 0.5, { within: 1 });
  await game.moveTo(shrine.x - 6.5, shrine.z - 4, { within: 1 });
  await expect(interact).toBeHidden();
  await shot('sites-column');
  // To its foot (its front turned to the road): its model blocks 1.5 m round, its reach is 2.5 m.
  // (A Hollow's shove can carry it off: it steps back in.)
  for (let tries = 0; tries < 3; tries++) {
    const here = await game.moveTo(shrine.x, shrine.z, { within: 2 });
    if (here.interact.offered === 'site' || (await game.state()).interact.offered === 'site') break;
  }

  // In reach: the button shows above the skill buttons, the channel not begun.
  const reached = await game.state();
  expect(reached.interact.offered, JSON.stringify({ wayfarer: reached.wayfarer, shrine })).toBe('site');
  await expect(interact).toBeVisible();
  await expect(interact).toHaveAttribute('data-offered', 'site');
  const view = page.viewportSize();
  const box = await interact.boundingBox();
  if (!view || !box) throw new Error('no viewport or button');
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width + 0.5);
  for (const id of ['skill-dash', 'skill-burst', 'skill-mark', 'hud-recall']) {
    const other = page.getByTestId(id);
    if (!(await other.isVisible())) continue;
    const b = await other.boundingBox();
    if (b) expect(overlaps(box, b), `Interact over ${id}`).toBe(false);
  }
  expect((await game.state()).interact).toEqual({ offered: 'site', hold: 0 });
  await shot('sites-reach');

  // Held: the ring fills over the channel (a hit would restart it), then the find.
  const found = await holdInteract(page, interact, hasTouch, async () => {
    // Counted from before the hold: a slow screenshot may span the find.
    const finding = game.waitFor('site_found', 1200);
    await expect
      .poll(
        async () => {
          const now = await game.state();
          return (
            now.interact.hold > 0.3 || now.sites.some((s) => s.discovery === shrine.discovery && s.found)
          );
        },
        { timeout: 10_000, intervals: [50] },
      )
      .toBe(true);
    await shot('sites-channel');
    return finding;
  });
  expect(found.sites.find((s) => s.discovery === 'forgotten_shrine')?.found).toBe(true);

  // The card at once (it shows for five seconds): the shrine's name, what it gave (its memory, a boon offer, health).
  const shown = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="hud-discovery"]');
    return el ? { text: el.textContent ?? '', items: el.querySelectorAll('li').length } : null;
  });
  expect(shown?.text).toContain('Forgotten Shrine');
  expect(shown?.items).toBe(3);
  expect(found.discovery?.rewards.map((r) => r.key)).toEqual([
    'ui.discovery.memory',
    'ui.discovery.boon',
    'ui.discovery.heal',
  ]);
  await shot('sites-found');
  await expect(interact).toBeHidden();

  // The column sinks out; the other site's stays.
  await expect
    .poll(async () => (await drawn(page)).columns, { timeout: 10_000 })
    .toBe(start.sites.length - 1);
  await expect(card).toBeHidden({ timeout: 10_000 });

  // The run replays in Node to the same hash.
  const played = await game.log();
  const again = await game.replayInNode(played.text, played.cheats);
  expect(again.hash).toBe(played.hash);
});

test('the workshop: found by F or a thumb, its rewards drop as pickups that drift to the Wayfarer', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  test.setTimeout(240_000);
  const start = await game.play('broken_causeway', 'e2e-sites');
  const workshop = start.sites.find((s) => s.discovery === 'ancient_workshop');
  if (!workshop) throw new Error(`no workshop on the map: ${JSON.stringify(start.sites)}`);
  const interact = page.getByTestId('hud-interact');

  // Up the road and through the modules' joint to the east, by the way round the map's walls (card M4.D4: by eye, the
  // keys' straight walk east along the joint's row slid on a ruin and stalled 45 m short on the desktop).
  await game.moveTo(workshop);
  await expect(interact).toBeVisible();

  // The most pickups drawn in any frame from here on (they drift in within a few frames of the find).
  await page.evaluate(() => {
    const w = window as unknown as { __game: { effects(): { pickups: number } }; __pickupsSeen: number };
    w.__pickupsSeen = 0;
    const watch = () => {
      w.__pickupsSeen = Math.max(w.__pickupsSeen, w.__game.effects().pickups);
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  const found = await holdInteract(page, interact, hasTouch, () => game.waitFor('site_found', 1200));
  expect(found.discovery?.id).toBe('ancient_workshop');
  expect(found.discovery?.rewards.map((r) => r.key)).toEqual([
    'ui.discovery.resource',
    'ui.discovery.resource',
  ]);
  await shot('sites-workshop');
  // Drawn on the ground and drifting in, then taken (`pickup` events: the dev panel's count).
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __pickupsSeen: number }).__pickupsSeen))
    .toBeGreaterThan(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as unknown as { __game: { dev: { seen(): Record<string, number> | null } } }
          ).__game.dev.seen()?.pickup ?? 0,
      ),
    )
    .toBeGreaterThanOrEqual(2);
});

/** The objects the play screen draws now, each `name/material` (rendering/perf/inventory.ts). */
const drawnObjects = (page: Page) =>
  page.evaluate(() =>
    (
      window as unknown as { __game: { scene(owner: string): { groups: { list?: string[] }[] } | null } }
    ).__game
      .scene('*')
      ?.groups.flatMap((g) => g.list ?? []),
  );

test('the imported reworks drawn on their textures: the broken pillar, the ashstone dropped (card M5.C10)', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  test.setTimeout(240_000);
  await game.play('broken_causeway', 'e2e-sites');
  // The ground draws the pillars as a batch of their own, on their texture (the textured kit, `ground_kit#`).
  await game.walkToPiece('pillar');
  await expect
    .poll(() => drawnObjects(page))
    .toContainEqual(expect.stringMatching(/^broken_pillar\/ground_kit#\*?$/));
  await shot('sites-rework-pillar');

  // The workshop's rewards drop as ashstone, drawn on its texture as they drift in.
  await game.visit('ancient_workshop');
  const interact = page.getByTestId('hud-interact');
  await expect(interact).toBeVisible();
  // Watched in the page: they drift in within a few frames of the find, gone before a poll from here would look.
  await page.evaluate(() => {
    const w = window as unknown as {
      __game: {
        effects(): { pickups: number };
        scene(owner: string): { groups: { list?: string[] }[] } | null;
      };
      __drawnWithPickups: string[];
    };
    w.__drawnWithPickups = [];
    const watch = () => {
      if (w.__game.effects().pickups > 0)
        w.__drawnWithPickups = w.__game.scene('*')?.groups.flatMap((g) => g.list ?? []) ?? [];
      if (!w.__drawnWithPickups.some((o) => o.startsWith('ashstone/'))) requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  await holdInteract(page, interact, hasTouch, () => game.waitFor('site_found', 1200));
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __drawnWithPickups: string[] }).__drawnWithPickups),
    )
    .toContainEqual(expect.stringMatching(/^ashstone\/stone_dark\/stone_dark#/));
  await shot('sites-rework-ashstone');
});

// The reworks of card M5.B4 in the game (docs/systems/reworks.md): each map's start, a tree and a wall where it has
// them, and the shrine and the workshop on the causeway, to judge the imported props, pickups and sites (and any trial of the ground)
// among the rest. Screenshots: `rework-<map>`, `rework-<map>-tree`, `rework-<map>-wall`, `rework-shrine`, `rework-workshop`.
const REWORK_MAPS = ['broken_causeway', 'hollow_ravine', 'the_black_gate'] as const;
for (const map of REWORK_MAPS)
  test(`the reworks on ${map} (card M5.B4)`, async ({ page, game, shot }) => {
    test.setTimeout(240_000);
    await game.play(map, 'e2e-sites');
    await game.steps(30);
    await shot(`rework-${map}`);
    for (const role of ['tree', 'wall'] as const) {
      const reached = await game.walkToPiece(role).catch(() => null);
      if (reached) await shot(`rework-${map}-${role}`);
    }
    if (map === 'broken_causeway') {
      await game.visit('forgotten_shrine');
      await game.steps(30);
      await shot('rework-shrine');
      // The imported workshop (card M5.B9): its two teal lamps by the door, the column over them.
      await game.visit('ancient_workshop');
      await game.steps(30);
      const drawn = await drawnObjects(page);
      expect(drawn).toContainEqual(expect.stringMatching(/^ancient_workshop[^/]*\/ruin#/));
      expect(drawn).toContainEqual(expect.stringMatching(/lamp[^/]*\/glow_ancient#/));
      await shot('rework-workshop');
    }
  });
