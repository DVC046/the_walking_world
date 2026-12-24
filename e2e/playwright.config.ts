// e2e by area (docs/systems/testing.md#e2e-by-area): `pnpm e2e <area>` runs the specs whose file name
// matches. A dedicated port per DEV_SLOT (client 5535+10·slot), so a run never
// meets a developer's `pnpm dev`. The installed Chrome with its GPU locally; Chromium on CI. One
// project per screen class (docs/adr/0008-layouts-by-screen-class.md): the upright phone is the
// default, `--all` runs every one of them and the WebGL 2 fallback.
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import type { GameOptions } from './fixtures/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'));
const slot = Number(process.env.DEV_SLOT ?? 0) || 0;
const clientPort = 5535 + 10 * slot;
const ci = !!process.env.CI;

const touch = (width: number, height: number) => ({
  viewport: { width, height },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
});

export default defineConfig<GameOptions>({
  testDir: 'specs',
  globalTeardown: './teardown.ts',
  outputDir: join(root, 'test-results'),
  timeout: 60_000,
  fullyParallel: false,
  // Spec files side by side on the one dev server; a spec that measures time runs with `-j 1`.
  workers: ci ? 1 : 3,
  reporter: ci
    ? [['list'], ['html', { open: 'never', outputFolder: join(root, 'playwright-report') }]]
    : 'list',
  use: {
    baseURL: `http://localhost:${clientPort}`,
    ...(ci ? {} : { channel: 'chrome' }),
    // Always headless; `E2E_HEADED=1` is the one deliberate way to watch a run.
    headless: !process.env.E2E_HEADED,
    launchOptions: {
      args: ci
        ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        : [
            '--enable-gpu',
            '--ignore-gpu-blocklist',
            // Frames keep coming when the window is covered.
            '--disable-renderer-backgrounding',
            '--disable-backgrounding-occluded-windows',
            '--disable-background-timer-throttling',
          ],
    },
  },
  projects: [
    // The reference phone: every spec runs here unless a project is named.
    { name: 'phone', use: touch(390, 844) },
    // The smallest screen the game supports.
    { name: 'small', use: touch(360, 640) },
    { name: 'sideways', use: touch(844, 390) },
    { name: 'tablet', use: touch(820, 1180) },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'webgl2', use: { ...touch(390, 844), gl: 'webgl2' } },
  ],
  webServer: [
    {
      // `--bypass-lock`: Vite 8 refuses a second dev server of the project, and a developer's `pnpm dev`
      // may be running on its own port.
      command: 'pnpm -F @ww/client dev --bypass-lock',
      url: `http://localhost:${clientPort}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { CLIENT_PORT: String(clientPort) },
    },
  ],
});
