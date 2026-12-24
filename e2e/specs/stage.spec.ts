// The game canvas (card M0.C1): the material showcase at `/?stage` — a field of boxes in every slot round a
// 14 m block, the camera following a stand-in Wayfarer — on both backends, within the draw-call budget, in
// each frame. The frame time it logs goes to docs/systems/client.md#frame-time.
import { expect, test } from '../fixtures/test';

test('the showcase draws within the budget, in each frame', async ({ page, game, shot }, testInfo) => {
  await game.open({ query: 'stage&perf' });
  expect(await game.screen()).toBe('stage');
  const renderer = await game.renderer();
  expect(['webgpu', 'webgl2']).toContain(renderer.backend);

  const wake = await game.perf(90);
  expect(wake.drawCalls).toBeGreaterThan(26);
  expect(wake.drawCalls).toBeLessThanOrEqual(wake.budget);
  await expect(page.getByTestId('perf')).toHaveAttribute('data-over', 'false');
  await shot('stage-wake');

  for (const frame of ['explore', 'boss'] as const) {
    await page.getByTestId(`frame-${frame}`).click();
    await expect(page.locator('[data-frame]')).toHaveAttribute('data-frame', frame);
    const seen = await game.perf(150);
    expect(seen.drawCalls).toBeLessThanOrEqual(seen.budget);
    await shot(`stage-${frame}`);
  }

  const end = await game.perf(60);
  testInfo.annotations.push({
    type: 'frame',
    description: `${testInfo.project.name} ${renderer.backend}: ${end.frameMs.toFixed(1)} ms mean, ${end.worstMs.toFixed(1)} ms worst, ${end.drawCalls} draws, ${Math.round(end.triangles / 1000)}k triangles, ratio ${end.pixelRatio}`,
  });
  console.log(`[frame] ${testInfo.annotations.at(-1)?.description}`);
});
