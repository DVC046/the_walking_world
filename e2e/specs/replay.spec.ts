// Replays (card M2.D1, docs/systems/testing.md#replays): a run on a map laid out by its seed, a group sent by the dev
// panel, saved from the pause menu as a file; the file replays in Node to the hash the browser had, and `?replay=`
// plays it back in the browser, at speed, to its last step and the same hash.
import { readFile } from 'node:fs/promises';
import { expect, test } from '../fixtures/test';

interface Handle {
  play(): { step: number } | null;
  hash(): string | null;
}

test('a saved replay plays back to the same hash in Node and in the browser', async ({ page, game }) => {
  test.setTimeout(150_000);
  const start = await game.play('broken_causeway', 'e2e-replay', 'seeded');
  await game.spawn('hollowling');
  await game.moveTo(start.colossus.x + 6, start.colossus.z + 12, { steps: 120 });
  await game.release();
  await game.steps(120);

  await page.getByTestId('pause').click();
  const played = await game.log();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('save-replay').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^replay-broken_causeway-e2e-replay-\d+\.json$/);
  const text = await readFile(await download.path(), 'utf8');
  const file = JSON.parse(text) as { layout: string; steps: number; hash: string; cheats: string };
  expect(file).toMatchObject({
    layout: 'seeded',
    steps: played.step,
    hash: played.hash,
    cheats: played.cheats,
  });
  expect(file.cheats, 'the group is in the script').toMatch(/spawn/);

  expect(await game.replayFileInNode(text), 'Node').toEqual({ hash: file.hash, steps: file.steps });

  // By its path: the page's own URL ends with the file's name too.
  await page.route(
    (url) => url.pathname === '/e2e-replay.json',
    (route) => route.fulfill({ body: text, contentType: 'application/json' }),
  );
  await game.open({ query: 'replay=/e2e-replay.json' });
  await page.waitForFunction(
    (steps) => ((window as unknown as { __game: Handle }).__game.play()?.step ?? 0) >= steps,
    file.steps,
    { timeout: 30_000 },
  );
  const back = await page.evaluate(() => {
    const g = (window as unknown as { __game: Handle }).__game;
    return { hash: g.hash(), steps: g.play()?.step };
  });
  expect(back, 'the browser').toEqual({ hash: file.hash, steps: file.steps });
});
