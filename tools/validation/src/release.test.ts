// The release's development-code check (card M5.D4, tools/scripts/release.mjs): a build that holds the dev panel, the
// dev handle or the replay player is refused; a clean one passes. Fixture folders stand for builds (a real profile
// build is refused too: docs/systems/release.md#no-development-code).
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { ROOT } from './paths.ts';

const temp = mkdtempSync(join(tmpdir(), 'ww-release-'));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

/** A build folder holding `files` (path → text). */
function build(name: string, files: Record<string, string>): string {
  const dir = join(temp, name);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

const scan = (dir: string) =>
  spawnSync(process.execPath, [join(ROOT, 'tools/scripts/release.mjs'), 'scan', dir], { encoding: 'utf8' });

const CLEAN = {
  'index.html': '<!doctype html><script type="module" src="/assets/index-a1b2c3d4.js"></script>',
  'assets/index-a1b2c3d4.js': 'const a=1;export{a};',
  // Sourcemaps quote the lazy dev imports' paths: they are not run, so not read.
  'assets/index-a1b2c3d4.js.map': '{"sourcesContent":["import(\'../dev/DevPanel\'); window.__game"]}',
};

describe('release: no development code ships', () => {
  it('passes a clean build', () => {
    const r = scan(build('clean', CLEAN));
    expect(r.status, r.stderr).toBe(0);
  });

  it.each([
    ['the dev panel', { 'assets/Play-a1b2c3d4.js': 'e("button",{"data-testid":`dev-spawn-${d.id}`})' }],
    ['the dev handle', { 'assets/index-a1b2c3d4.js': 'window.__game={step:()=>0};' }],
    ['the replay player', { 'assets/replay-a1b2c3d4.js': 'const F="ww-replay/1";' }],
    ['an unminified playWithCheats', { 'assets/cheats.js': 'export function playWithCheats(w){}' }],
    ['a dev chunk by name', { 'assets/DevShapes-a1b2c3d4.js': 'export{};' }],
  ])('refuses %s', (name, files) => {
    const r = scan(build(name.replaceAll(' ', '-'), { ...CLEAN, ...files }));
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/development code/);
  });
});
