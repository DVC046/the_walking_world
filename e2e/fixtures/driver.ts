// The GameDriver (docs/systems/testing.md#the-gamedriver): drives the game for a spec through the
// page and reads it through the dev handle `window.__game`. It grows with the game: from card
// M0.D3 it plays through real pointer and key events (hold the stick, press a skill, tap a tile), never by
// calling the engine.
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

export interface RendererInfo {
  /** `webgpu`, `webgl2`, or `none` when no context could be made. */
  backend: string;
  frames: number;
}

/** The game canvas's numbers (apps/client/src/rendering/perf/stats.ts). */
export interface PerfInfo {
  frames: number;
  frameMs: number;
  worstMs: number;
  drawCalls: number;
  triangles: number;
  pixelRatio: number;
  budget: number;
}

export interface OpenOptions {
  /** Development screens and switches: `gallery`, `lang=qps`, `gl=webgl2`. */
  query?: string;
}

export class GameDriver {
  private readonly page: Page;
  private readonly gl: 'auto' | 'webgl2';

  constructor(page: Page, gl: 'auto' | 'webgl2' = 'auto') {
    this.page = page;
    this.gl = gl;
  }

  /** Opens the client and waits for the shell to be on screen. */
  async open(options: OpenOptions = {}): Promise<void> {
    const query = [options.query, this.gl === 'webgl2' ? 'gl=webgl2' : ''].filter(Boolean).join('&');
    await this.page.goto(query ? `/?${query}` : '/');
    await expect(this.page.locator('[data-screen]')).toBeVisible();
  }

  /** The screen the flow store shows (`title`, `settings`, `gallery` …). */
  async screen(): Promise<string> {
    return (await this.page.locator('[data-screen]').getAttribute('data-screen')) ?? '';
  }

  /**
   * The title's renderer probe, once it has drawn a few frames (so a screenshot taken next shows the
   * scene), or once it has found no 3D context at all. With reduced motion the scene renders on
   * demand and draws once: one frame is all there will be.
   */
  async renderer(): Promise<RendererInfo> {
    await this.page.waitForFunction(
      () => {
        const handle = (window as unknown as { __game?: { renderer(): { frames: number; backend: string } } })
          .__game;
        const probe = handle?.renderer();
        const enough = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 3;
        return (
          probe !== undefined &&
          (probe.backend === 'none' || (probe.backend !== 'pending' && probe.frames >= enough))
        );
      },
      undefined,
      { timeout: 30_000 },
    );
    return this.page.evaluate(() =>
      (window as unknown as { __game: { renderer(): RendererInfo } }).__game.renderer(),
    );
  }

  /** The game canvas's numbers, once it has drawn `frames` more frames than when asked (steps, not time). */
  async perf(frames = 60): Promise<PerfInfo> {
    const read = () =>
      this.page.evaluate(() => (window as unknown as { __game: { perf(): PerfInfo } }).__game.perf());
    const from = (await read()).frames;
    await this.page.waitForFunction(
      (target) => (window as unknown as { __game: { perf(): PerfInfo } }).__game.perf().frames >= target,
      from + frames,
      { timeout: 30_000 },
    );
    return read();
  }
}
