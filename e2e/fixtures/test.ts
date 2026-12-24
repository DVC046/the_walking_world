// Every spec imports `test` from here: it fails any test that logs a page error, a console error or a
// GL error, names screenshots `screenshots/e2e-<name>.png` (gitignored) for the agent to read, and
// gives each spec a `game` (the GameDriver). A project may set `gl`, the renderer every page asks for.
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, expect } from '@playwright/test';
import { GameDriver } from './driver';

interface Shootable {
  screenshot(options: { path: string }): Promise<unknown>;
}

export interface GameOptions {
  gl: 'auto' | 'webgl2';
}

/** Chromium reports a GL error as a warning, and a scene can go black with nothing else said. */
const GL_ERROR = /\bGL_INVALID_[A-Z_]+|\bGL_OUT_OF_MEMORY\b|\bWebGL: [A-Z_]+:|CONTEXT_LOST_WEBGL/;

const SCREENSHOTS = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'screenshots');

export const test = base.extend<
  GameOptions & {
    errors: string[];
    shot: (name: string, target?: Shootable) => Promise<void>;
    game: GameDriver;
  }
>({
  gl: ['auto', { option: true }],
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error' || GL_ERROR.test(m.text())) errors.push(`console: ${m.text()}`);
      });
      await use(errors);
      expect(errors, 'the page logged errors').toEqual([]);
    },
    { auto: true },
  ],
  game: async ({ page, gl, hasTouch }, use) => {
    await use(new GameDriver(page, gl, hasTouch));
  },
  shot: async ({ page }, use, testInfo) => {
    // The phone project's shots carry no suffix; the others are named after their project.
    const suffix = testInfo.project.name === 'phone' ? '' : `-${testInfo.project.name}`;
    await use(async (name, target: Shootable = page) => {
      await target.screenshot({ path: join(SCREENSHOTS, `e2e-${name}${suffix}.png`) });
    });
  },
});

export { expect };
