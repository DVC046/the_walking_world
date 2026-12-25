// A build of the client served by `vite preview` for the specs a dev server cannot answer (cards M5.D1, M5.D2): the
// service worker (`offline`), the first load (`load`) and the frame time as a release runs it (`perf`, a `profile`
// build: React and three minified, the dev handle kept; apps/client/vite.config.ts). Each spec file has its own
// folder in `.build/` and its own port (5537–5539 + 10 × DEV_SLOT), so files on parallel workers never meet.
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const client = join(root, 'apps', 'client');
const vite = join(client, 'node_modules', 'vite', 'bin', 'vite.js');
const slot = Number(process.env.DEV_SLOT ?? 0) || 0;

/** The builds the specs serve: its folder under `.build/`, the port's offset from 5530 + 10 × slot, Vite's mode. */
export const BUILDS = {
  offline: { dir: 'offline-client', offset: 7, mode: 'production' },
  load: { dir: 'load-client', offset: 8, mode: 'production' },
  profile: { dir: 'profile-client', offset: 9, mode: 'profile' },
} as const;
export type BuildName = keyof typeof BUILDS;

/** The port a build is previewed on. */
export const buildPort = (name: BuildName) => 5530 + 10 * slot + BUILDS[name].offset;
/** The folder a build is written to. */
export const buildDir = (name: BuildName) => join(root, '.build', BUILDS[name].dir);

/** Vite 8 refuses two builds of the project at once: the spec files' builds take turns by this folder. */
const LOCK = join(root, '.build', '.e2e-build.lock');
/** A lock older than this was left by a run that died. */
const STALE_MS = 5 * 60_000;

async function takeLock(): Promise<void> {
  for (;;) {
    try {
      mkdirSync(LOCK, { recursive: false });
      return;
    } catch {
      try {
        if (Date.now() - statSync(LOCK).mtimeMs > STALE_MS) rmSync(LOCK, { recursive: true, force: true });
      } catch {
        // gone meanwhile: try again
      }
      await new Promise((done) => setTimeout(done, 500));
    }
  }
}

/** Builds the client into its folder (throws with Vite's output when it fails), one build at a time. */
export async function build(name: BuildName): Promise<void> {
  mkdirSync(join(root, '.build'), { recursive: true });
  await takeLock();
  let built: ReturnType<typeof spawnSync>;
  try {
    built = spawnSync(
      process.execPath,
      [vite, 'build', '--mode', BUILDS[name].mode, '--outDir', buildDir(name), '--emptyOutDir'],
      { cwd: client, encoding: 'utf8' },
    );
  } finally {
    rmSync(LOCK, { recursive: true, force: true });
  }
  if (built.status !== 0) throw new Error(`the build failed:\n${built.stdout}\n${built.stderr}`);
}

/** Previews a build on its port once it answers; the function stops it. */
export async function preview(name: BuildName): Promise<() => void> {
  const port = buildPort(name);
  const server: ChildProcess = spawn(
    process.execPath,
    // `--bypass-lock`: Vite 8 refuses a second preview of the project, and the specs' run side by side.
    [vite, 'preview', '--outDir', buildDir(name), '--port', String(port), '--strictPort', '--bypass-lock'],
    { cwd: client, stdio: 'ignore' },
  );
  await expect
    .poll(
      () =>
        fetch(`http://localhost:${port}/`).then(
          (r) => r.ok,
          () => false,
        ),
      { timeout: 30_000 },
    )
    .toBe(true);
  return () => server.kill();
}
