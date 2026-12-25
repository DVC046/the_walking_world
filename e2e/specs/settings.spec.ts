// The settings (card M5.C2, docs/game/13-ui-ux.md#settings): each one changed on the settings screen is kept in the
// profile, survives a reload and is seen: the mix's volumes and mute, the root's text size and motion, the stick's side
// on the play screen, the colossus's help filled with a grid; the profile exported to a file, imported back, reset
// behind a typed word; a quiet notice when the profile is not saved. `--all` runs it on every screen class.
import type { Page } from '@playwright/test';
import { profileOf } from '../fixtures/profile';
import { expect, test } from '../fixtures/test';

type Handle = {
  profile(): { settings: Record<string, unknown> };
  saves(): { saved: boolean };
  audio(): { volumes: { music: number; effects: number; colossus: number; muted: boolean } };
  effects(): { gridded: number };
};
const settingsOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: Handle }).__game.profile().settings);
const saved = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: Handle }).__game.saves().saved);
const volumes = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: Handle }).__game.audio().volumes);
const gridded = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: Handle }).__game.effects().gridded);
const root = (page: Page) =>
  page.evaluate(() => ({
    text: document.documentElement.dataset.text,
    motion: document.documentElement.dataset.motion,
    size: getComputedStyle(document.documentElement).fontSize,
  }));

const CHANGED = {
  volumes: { music: 0.4, effects: 0.5, colossus: 0.25 },
  muted: true,
  stick: 'right',
  mark: 'tap',
  aim: 'strong',
  shake: false,
  reducedMotion: true,
  patterns: true,
  text: 'larger',
  metrics: true,
};

test('each setting is kept, survives a reload and is seen', async ({ page, game, shot, hasTouch }) => {
  test.setTimeout(150_000);
  await game.open();
  await page.getByTestId('open-settings').click();
  const radio = (group: string, name: string) =>
    page.getByTestId(`settings-${group}`).getByRole('radio', { name });
  const toggle = (name: string) => page.getByRole('switch', { name });

  await page.getByLabel('Music').fill('40');
  await page.getByLabel('Effects').fill('50');
  await page.getByLabel('The colossus').fill('25');
  await toggle('Mute all sound').click();
  await radio('stick', 'Right').click();
  await radio('mark', 'Tap only').click();
  await radio('aim', 'Strong').click();
  await toggle('Screen shake').click();
  await toggle('Reduced motion').click();
  await toggle('Colour-blind safe warnings').click();
  await radio('text', 'Larger').click();
  // The playtest numbers (M5.D3): what they send is listed; this build names no address, so nothing leaves.
  await expect(page.getByTestId('settings-metrics')).toContainText('A lost map also sends its replay');
  await expect(page.getByTestId('settings-metrics')).toContainText('nothing leaves the device');
  await toggle('Share playtest numbers').click();
  await expect.poll(() => settingsOf(page)).toMatchObject(CHANGED);
  await expect.poll(() => saved(page)).toBe(true);
  await shot('settings-changed');

  // A reload: the profile's settings taken over before the first render, and their effects.
  await game.open();
  expect(await settingsOf(page)).toMatchObject(CHANGED);
  expect(await root(page)).toEqual({ text: 'larger', motion: 'reduce', size: '20px' });
  expect(await volumes(page)).toEqual({ ...CHANGED.volumes, muted: true });
  await page.getByTestId('open-settings').click();
  for (const [group, name] of [
    ['stick', 'Right'],
    ['mark', 'Tap only'],
    ['aim', 'Strong'],
    ['text', 'Larger'],
  ] as const)
    await expect(radio(group, name)).toHaveAttribute('aria-checked', 'true');
  await expect(toggle('Screen shake')).toHaveAttribute('aria-checked', 'false');
  await expect(toggle('Colour-blind safe warnings')).toHaveAttribute('aria-checked', 'true');
  await expect(toggle('Share playtest numbers')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('Music')).toHaveValue('40');

  // In play: the skill buttons on the left (the stick right); a mark's Groundbreaker winds up filled with a grid.
  let now = await game.play('causeway', 'e2e-mark');
  await expect(page.locator('.ww-controls')).toHaveAttribute('data-side', 'left');
  now = await game.moveTo(now.colossus.x, now.colossus.z - 2, { within: 2.5, steps: 20 });
  await game.release();
  const mark = page.getByTestId('skill-mark');
  if (hasTouch) await mark.tap();
  else {
    // A mouse click arms the mark; a second click on the button marks the best group.
    await mark.click();
    await mark.click();
  }
  await expect.poll(() => gridded(page), { timeout: 20_000 }).toBeGreaterThan(0);
  await shot('settings-grid-warning');
});

test('the profile exported to a file, imported back, and reset behind a typed word', async ({
  page,
  game,
}) => {
  await game.open();
  await page.getByTestId('open-settings').click();

  const downloading = page.waitForEvent('download');
  await page.getByTestId('export-profile').click();
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('the-walking-world-profile.json');
  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  const exported = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  expect(exported.profile.settings.text).toBe('normal');

  // A file of this game, with materials and a larger text: in the profile's place at once, and after a reload.
  exported.profile.materials = { ash_stone: 7 };
  exported.profile.settings.text = 'large';
  const input = page.getByTestId('import-file');
  await input.setInputFiles({
    name: 'profile.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await expect(page.getByTestId('data-said')).toHaveText('The profile was imported.');
  expect((await root(page)).text).toBe('large');
  await game.open();
  expect((await profileOf(page)).materials).toEqual({ ash_stone: 7 });
  expect((await root(page)).size).toBe('18px');

  // A file that is not a profile changes nothing.
  await page.getByTestId('open-settings').click();
  await input.setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"x":1}'),
  });
  await expect(page.getByTestId('data-said')).toHaveText('That file is not a profile of this game.');
  expect((await profileOf(page)).materials).toEqual({ ash_stone: 7 });

  // The reset waits on its word; then the progress is gone and the settings stay.
  const reset = page.getByTestId('reset-profile');
  await expect(reset).toBeDisabled();
  await page.getByTestId('reset-word').fill('RESET');
  await expect(reset).toBeEnabled();
  await reset.click();
  await expect(page.getByTestId('data-said')).toHaveText('Progress reset. A new journey awaits.');
  await game.open();
  expect((await profileOf(page)).materials).toEqual({});
  expect((await settingsOf(page)).text).toBe('large');
});

test('a profile that is not saved says so, quietly', async ({ page, game }) => {
  await game.open();
  await expect(page.locator('[data-saves]')).toHaveAttribute('data-saves', 'device');
  await page.getByTestId('open-settings').click();
  await expect(page.getByTestId('save-notice')).toHaveCount(0);

  await game.open({ query: 'fresh' });
  await expect(page.locator('[data-saves]')).toHaveAttribute('data-saves', 'unsaved');
  await page.getByTestId('open-settings').click();
  await expect(page.getByTestId('save-notice')).toHaveAttribute('data-problem', 'unsaved');
});
