// The Living Archive (card M4.C3): from the title, every section opens; what the profile holds shows by name and
// words, the rest as silhouettes with the section's hint; the chosen entry's words in view; a memory known replays
// its lines; Escape and Back go home. A fresh profile knows only the colossus. On every screen (`pnpm e2e archive
// --all`). Screenshots: `screenshots/e2e-archive*.png`.
import type { Page } from '@playwright/test';
import { withProfile } from '../fixtures/profile';
import { expect, test } from '../fixtures/test';

const SECTIONS = ['colossus', 'creatures', 'bosses', 'sites', 'resources', 'memories'] as const;

/** What the profile has met: one of most sections, no boss. */
const MET = {
  colossus: ['stone_knuckles'],
  creatures: ['hollowling'],
  bosses: [],
  sites: ['forgotten_shrine'],
  resources: ['ashstone'],
  memories: ['the_keepers_hands'],
};

const screen = (page: Page) => page.locator('[data-screen]');

async function openArchive(page: Page): Promise<void> {
  await page.getByTestId('open-archive').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'archive');
}

test('every section opens: the known by name, the unknown as silhouettes; a memory replays', async ({
  page,
  game,
  shot,
}) => {
  await withProfile(page, () => game.open(), { archive: MET, upgrades: ['stone_knuckles'] });
  await openArchive(page);
  const archive = page.getByTestId('archive');
  const detail = page.getByTestId('archive-detail');
  const text = page.getByTestId('archive-detail-text');

  for (const section of SECTIONS) {
    await page.getByTestId(`archive-tab-${section}`).click();
    await expect(archive).toHaveAttribute('data-section', section);
    const tiles = page.getByTestId('archive-entries').locator('[data-known]');
    expect(await tiles.count(), section).toBeGreaterThan(0);
    // Known: as the profile holds it (the colossus itself always).
    const known = await page.getByTestId('archive-entries').locator('[data-known="true"]').count();
    expect(known, section).toBe(MET[section].length + (section === 'colossus' ? 1 : 0));
    for (const id of MET[section]) {
      const tile = page.getByTestId(`archive-entry-${id}`);
      await expect(tile).toHaveAttribute('data-known', 'true');
      await tile.click();
      await expect(detail).toHaveAttribute('data-entry', id);
      await expect(detail).toHaveAttribute('data-known', 'true');
      await expect(text).toBeInViewport();
    }
    // An unknown one: a silhouette, its section's hint.
    const unknown = page.getByTestId('archive-entries').locator('[data-known="false"]').first();
    if ((await unknown.count()) > 0) {
      await unknown.click();
      await expect(detail).toHaveAttribute('data-known', 'false');
      await expect(page.getByTestId('archive-detail')).toContainText('Not yet recorded');
      await expect(text).toBeInViewport();
    }
  }

  // The creatures: the Hollowling known, the rest unknown.
  await page.getByTestId('archive-tab-creatures').click();
  await page.getByTestId('archive-entry-hollowling').click();
  await expect(text).toContainText('never alone');
  await page.waitForTimeout(300);
  await shot('archive');

  // The bosses: none met; the Maw a silhouette, its hint how to learn of it.
  await page.getByTestId('archive-tab-bosses').click();
  await expect(page.getByTestId('archive-entry-ashen_maw')).toHaveAttribute('data-known', 'false');
  await expect(text).toContainText('Defeat it');
  await shot('archive-unknown');

  // The colossus: what it has become.
  await page.getByTestId('archive-tab-colossus').click();
  await expect(page.getByTestId('archive-built')).toContainText('1 of');

  // A memory plays again (card M4.C5: its scene over the Archive), its lines one per beat; Skip, and Escape, end it
  // first, then Escape leaves.
  await page.getByTestId('archive-tab-memories').click();
  await page.getByTestId('archive-replay').click();
  const memory = page.getByTestId('memory');
  const line = page.getByTestId('story-line');
  await expect(line).toContainText('A city on the back of a giant');
  await expect(page.getByTestId('story-skip')).toBeFocused();
  await expect(memory).toHaveAttribute('data-beat', '1', { timeout: 10_000 });
  await expect(line).toContainText('A keeper stands at its brow');
  await shot('archive-memory');
  await page.getByTestId('story-skip').click();
  await expect(memory).toHaveCount(0);
  await page.getByTestId('archive-replay').click();
  await expect(memory).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(memory).toHaveCount(0);
  await expect(screen(page)).toHaveAttribute('data-screen', 'archive');
  await page.keyboard.press('Escape');
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');

  // Back by the header too.
  await openArchive(page);
  await page.getByTestId('archive-back').click();
  await expect(screen(page)).toHaveAttribute('data-screen', 'title');
});

test('a fresh profile knows only the colossus', async ({ page, game }) => {
  await game.open({ query: 'fresh' });
  await openArchive(page);
  await expect(page.getByTestId('archive-count')).toContainText(/^1 of \d+ recorded$/);
  for (const section of SECTIONS.slice(1)) {
    await page.getByTestId(`archive-tab-${section}`).click();
    await expect(page.getByTestId('archive-entries').locator('[data-known="true"]')).toHaveCount(0);
  }
  await expect(page.getByTestId('archive-replay')).toHaveCount(0);
});
