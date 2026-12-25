// Sound in the game (card M5.C1, docs/systems/audio.md#in-the-game): nothing made before the first touch; after it the
// core hums, the map's music plays and the session's events are heard; a hidden tab suspends the context and a shown one
// resumes it; the frame time with the sound running stays within half a millisecond of the frames before it. Read
// through the dev handle's `audio()`.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

interface Heard {
  touched: boolean;
  state: string;
  volumes: { music: number; effects: number; colossus: number; muted: boolean };
  music: { moment: string | null; wanted: string | null };
  heard: { cues: number; last: string; byId: Record<string, number>; loops: string[]; moment: string };
}

const heard = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: { audio(): Heard } }).__game.audio());

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1] as number;

/** Pretends the tab was hidden or shown again (the browser's own event, its state overridden). */
const visibility = (page: Page, state: 'hidden' | 'visible') =>
  page.evaluate((s) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);

test('silent before a touch, heard after it, suspended in a hidden tab, the frame no slower', async ({
  page,
  game,
}, testInfo) => {
  test.setTimeout(120_000);
  await game.play();
  // Opened straight into play: nothing touched yet, nothing made; the map's music and the core's hum are asked for.
  const before = await heard(page);
  expect(before.touched).toBe(false);
  expect(before.state).toBe('none');
  expect(before.music.wanted).toBe('exploration');
  expect(before.heard.loops).toEqual(['core_hum']);
  // Playwright's WebKit on Windows is built without Web Audio (Safari has it): the game plays on silent there.
  const webAudio = await page.evaluate(() => typeof AudioContext === 'function');
  test.skip(
    !webAudio,
    'no Web Audio in this build of the engine (Playwright WebKit on Windows): nothing to hear',
  );
  const quiet: number[] = [];
  for (let k = 0; k < 3; k++) quiet.push((await game.perf(60)).frameMs);

  // A key is a touch: the context comes, the music starts, the hum is made, the footfalls are heard.
  await page.keyboard.press('Shift');
  await game.steps(240);
  const after = await heard(page);
  expect(after.touched).toBe(true);
  expect(after.state).toBe('running');
  expect(after.music.moment).toBe(after.heard.moment);
  expect(after.heard.loops).toContain('core_hum');
  expect((after.heard.byId.footfall_near ?? 0) + (after.heard.byId.footfall_far ?? 0)).toBeGreaterThan(0);
  const sounding: number[] = [];
  for (let k = 0; k < 3; k++) sounding.push((await game.perf(60)).frameMs);
  const description = `frame ${median(quiet).toFixed(2)} ms silent, ${median(sounding).toFixed(2)} ms sounding`;
  console.log(`sound: ${description}`);
  testInfo.annotations.push({ type: 'perf', description });
  expect(median(sounding) - median(quiet)).toBeLessThan(0.5);

  await visibility(page, 'hidden');
  await expect.poll(async () => (await heard(page)).state).toBe('suspended');
  await visibility(page, 'visible');
  await expect.poll(async () => (await heard(page)).state).toBe('running');
});
