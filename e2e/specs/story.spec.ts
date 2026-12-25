// The story's beats (card M4.C4, docs/systems/story.md): the first journey begun on a device opens on the awakening,
// which plays its beats and ends by itself on the first map, and never shows again (Again, a new visit); the expedition
// completed (its maps crossed by the dev panel's arrive, the Maw called and felled on the Black Gate) plays the ending
// before its result, skipped by Skip; the memory (card M4.C5) after the map whose shrine was woken (the dev panel sets the
// Wayfarer beside it, the channel held), before the rest, once, and again from the Archive. On every screen (`pnpm e2e story --all`). Screenshots: `story-awakening`,
// `story-ending`, `story-memory`.
import type { Page } from '@playwright/test';
import type { GameDriver } from '../fixtures/driver';
import { expect, test } from '../fixtures/test';

type Handle = {
  play(): { step: number; boss: unknown } | null;
  profile(): { awakening: boolean; archive: { memories: string[] } };
};

const screen = (page: Page) => page.locator('[data-screen]');

/** Waits for the session on screen to have run `n` steps from its start. */
async function stepped(page: Page, n: number): Promise<void> {
  await page.waitForFunction(
    (target) => ((window as unknown as { __game: Handle }).__game.play()?.step ?? 0) >= target,
    n,
    { timeout: 30_000 },
  );
}

const awakened = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: Handle }).__game.profile().awakening);

test('the awakening opens the first journey once, plays its beats and ends on the first map', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(90_000);
  await game.open();
  expect(await awakened(page)).toBe(false);
  await page.getByTestId('begin').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'awakening');
  const story = page.getByTestId('awakening');
  await expect(story).toHaveAttribute('data-beat', '0');
  await expect(page.getByTestId('story-skip')).toBeFocused();
  await expect(page.getByTestId('story-skip')).toBeInViewport();
  await expect(page.getByTestId('story-line')).toBeInViewport();
  // The Resonator lights the core: the scene drawn, its line shown.
  await expect(story).toHaveAttribute('data-beat', '1', { timeout: 10_000 });
  await game.renderer();
  await shot('story-awakening');
  // Left alone, it ends by itself (about 12 s): the first map begins, and the profile keeps it seen.
  await expect(screen(page)).toHaveAttribute('data-screen', 'play', { timeout: 30_000 });
  await stepped(page, 10);
  // Kept once the host has stored it (a loaded desk stores slowly).
  await expect.poll(() => awakened(page), { timeout: 20_000 }).toBe(true);

  // Again: straight to the map.
  await page.getByTestId('pause').click();
  await page.getByTestId('leave').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'result');
  await page.getByTestId('again').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');

  // A new visit: the journey hub now (card M4.D2), and no awakening before the map.
  await game.open();
  await page.getByTestId('begin').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'journeys');
  await page.getByTestId('journey-ashen_expedition').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
});

test('the expedition completed at the Black Gate plays the ending before its result; Skip ends it', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(240_000);
  await game.open();
  await page.getByTestId('begin').click();
  await page.getByTestId('story-skip').click();
  // The causeway and the ravine crossed by the dev panel's arrive, each to its rest.
  for (const next of ['hollow_ravine', 'the_black_gate']) {
    await expect(screen(page)).toHaveAttribute('data-screen', 'play');
    await stepped(page, 10);
    await game.cheat('arrive');
    await expect(screen(page)).toHaveAttribute('data-screen', 'rest', { timeout: 20_000 });
    await page.getByTestId('continue').click();
    await expect(page.locator('.ww-play')).toHaveAttribute('data-sample', next);
  }
  // The Black Gate: the Maw called (its phase), felled, and the colossus at the gate.
  await stepped(page, 10);
  await game.god();
  await game.phase(5);
  await page.waitForFunction(
    () => (window as unknown as { __game: Handle }).__game.play()?.boss != null,
    undefined,
    { timeout: 30_000 },
  );
  await game.cheat('slay');
  await game.cheat('arrive');
  await expect(screen(page)).toHaveAttribute('data-screen', 'ending', { timeout: 20_000 });
  const story = page.getByTestId('ending');
  // The gate has opened: the colossus walks through.
  await expect(story).toHaveAttribute('data-beat', '3', { timeout: 20_000 });
  await game.renderer();
  await shot('story-ending');
  await page.getByTestId('story-skip').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'result');
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'completed');
});

/** The first map begun, the Forgotten Shrine woken (the dev panel's Beside a site, the channel held), the map arrived. The
 * Resonator takes its first card at once (a boon offer would hold the step).
 */
async function wakeTheShrine(page: Page, game: GameDriver): Promise<void> {
  await expect(screen(page)).toHaveAttribute('data-screen', 'play');
  await stepped(page, 10);
  await game.god();
  await game.visit('forgotten_shrine');
  const found = await game.interact();
  expect(found.sites.find((s) => s.discovery === 'forgotten_shrine')?.found).toBe(true);
  await game.cheat('arrive');
}

test('the memory plays after the map whose shrine was woken, once, skippable; again from the Archive', async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(180_000);
  await game.open({ query: 'boons=first' });
  await page.getByTestId('begin').click();
  await page.getByTestId('story-skip').click();
  await wakeTheShrine(page, game);
  // The map's end: the memory before the rest, its lines one per beat.
  await expect(screen(page)).toHaveAttribute('data-screen', 'memory', { timeout: 20_000 });
  const memory = page.getByTestId('memory');
  await expect(page.getByTestId('story-skip')).toBeFocused();
  await expect(page.getByTestId('story-line')).toContainText('A city on the back of a giant');
  await expect(page.getByTestId('story-line')).toBeInViewport();
  await expect(memory).toHaveAttribute('data-beat', '1', { timeout: 10_000 });
  await game.renderer();
  await shot('story-memory');
  await page.getByTestId('story-skip').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'rest');
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __game: Handle }).__game.profile().archive.memories),
    )
    .toContain('the_keepers_hands');

  // The second time: the shrine woken again on a new journey, the map ends on its rest alone.
  await game.open({ query: 'boons=first' });
  await page.getByTestId('begin').click();
  await page.getByTestId('journey-ashen_expedition').click();
  await wakeTheShrine(page, game);
  await expect(screen(page)).toHaveAttribute('data-screen', 'rest', { timeout: 20_000 });
  await page.waitForTimeout(1500);
  await expect(screen(page)).toHaveAttribute('data-screen', 'rest');

  // Remembered from the Archive: the same scene, ending by itself back on the Archive.
  await game.open();
  await page.getByTestId('open-archive').click();
  await page.getByTestId('archive-tab-memories').click();
  await page.getByTestId('archive-entry-the_keepers_hands').click();
  await page.getByTestId('archive-replay').click();
  await expect(memory).toBeVisible();
  await expect(memory).toHaveCount(0, { timeout: 30_000 });
  await expect(screen(page)).toHaveAttribute('data-screen', 'archive');
});
