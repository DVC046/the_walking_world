// `pnpm e2e <area> [Playwright options]`: the specs whose file name matches, on the phone project
// (390×844, touch) unless a `--project` is named. `--all` runs the screen projects (the five screens,
// webgl2): at a card's end when it changed input or layout, and at the major points
// (docs/systems/testing.md#three-tiers). `--browsers` runs Firefox and WebKit (with `--all`: all eight).
// An area is matched against the spec file names in `e2e/specs/` only: Playwright matches its file filters
// against the whole path, where a word of the clone's folder (`the_walking_world`) would match every spec.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const specs = readdirSync(fileURLToPath(new URL('../../e2e/specs/', import.meta.url))).filter((f) =>
  f.endsWith('.ts'),
);
// Playwright options whose value is the next argument (not a file filter).
const takesValue = new Set([
  '-g',
  '--grep',
  '--grep-invert',
  '-j',
  '--workers',
  '--retries',
  '--reporter',
  '--timeout',
  '--repeat-each',
  '-c',
  '--config',
  '--max-failures',
  '--output',
  '--shard',
  '--project',
  '--global-timeout',
  '--trace',
  '--tsconfig',
]);

// Never headed (e2e/playwright.config.ts): a headed Chrome under pointer lock takes the desk's real
// cursor. Playwright's own `--headed`, `--debug` and `--ui` override the config, so they are dropped
// here unless `E2E_HEADED=1` asks to watch a run on purpose.
const watching = !!process.env.E2E_HEADED;
const showsWindow = new Set(['--headed', '--debug', '--ui']);
const args = process.argv.slice(2).filter((a) => {
  if (watching || !showsWindow.has(a)) return true;
  console.warn(`e2e: ${a} dropped (runs stay headless; E2E_HEADED=1 to watch one)`);
  return false;
});
const all = args.includes('--all');
const browsers = args.includes('--browsers');
const rest = [];
if (all)
  rest.push(...['phone', 'small', 'sideways', 'tablet', 'desktop', 'webgl2'].map((p) => `--project=${p}`));
if (browsers) rest.push('--project=firefox', '--project=webkit');
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--all' || a === '--browsers') continue;
  if (a.startsWith('-')) {
    rest.push(a);
    if (takesValue.has(a) && i + 1 < args.length) rest.push(args[++i]);
    continue;
  }
  // A bare area (no path, location or regex): the spec files whose name contains it, each named whole.
  const hits = /^[\w.-]+$/.test(a) ? specs.filter((f) => f.toLowerCase().includes(a.toLowerCase())) : [];
  if (hits.length) rest.push(...hits);
  else rest.push(a);
}
if (!rest.some((a) => a.startsWith('--project'))) rest.push('--project=phone');
const quote = (a) => (/[\s"&|<>^()]/.test(a) ? `"${a.replaceAll('"', '\\"')}"` : a);
const env = { ...process.env };
if (!watching) delete env.PWDEBUG; // PWDEBUG opens a headed browser too
const r = spawnSync(`pnpm -F @ww/e2e exec playwright test ${rest.map(quote).join(' ')}`, {
  stdio: 'inherit',
  shell: true,
  env,
});
process.exit(r.status ?? 1);
