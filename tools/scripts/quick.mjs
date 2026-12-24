// `pnpm quick [files…]`: the small check after a step, in one call (docs/systems/testing.md#three-tiers).
// The files changed since the last commit (staged, unstaged and new), or the files named: `pnpm gen` when
// schemas, data or ADRs changed; Biome writes their safe fixes and format; `tsc -b` (incremental) when code
// changed; each package's Vitest runs the tests related to its changed files; the content and i18n checks
// when data, locales or the client changed; the docs tests (budgets, cards) when a doc changed. One line
// when green, the first failure when red; the whole output in `.logs/quick.log`.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const gitLines = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8' })
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
const named = process.argv.slice(2).map((f) => relative(root, resolve(f)).replaceAll('\\', '/'));
const changed = named.length
  ? named
  : [...gitLines('diff', '--name-only', 'HEAD'), ...gitLines('ls-files', '--others', '--exclude-standard')];
const files = [...new Set(changed)].filter((f) => existsSync(join(root, f)));
if (!files.length) {
  console.log('✔ quick: nothing changed since the last commit');
  process.exit(0);
}

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[A-Za-z]`, 'g');
const FAILURE = /FAIL\b|✖|✘|^\s*× |error TS\d|AssertionError|Error:|\bfailed\b|━━━|stale|lint\/|format/;
const log = [];
const done = [];
const quote = (a) => (/[\s"&|<>^()]/.test(a) ? `"${a}"` : a);

/** Runs one step; on failure prints its first failure and the log, and stops. */
function step(label, command, cwd = root) {
  const r = spawnSync(command, {
    cwd,
    shell: true,
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0' },
  });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.replace(ANSI, '');
  log.push(`$ ${command}   (in ${relative(root, cwd) || '.'})`, out);
  if (r.status === 0) return out;
  writeLog();
  const lines = out.split(/\r?\n/).filter((l) => l.trim() && !/^\s*[·.]+\s*$/.test(l));
  const first = Math.max(
    0,
    lines.findIndex((l) => FAILURE.test(l)),
  );
  console.log(`✖ quick: ${label} failed (${done.join(' · ') || 'first step'} passed); log: .logs/quick.log`);
  console.log(lines.slice(first, first + 50).join('\n'));
  process.exit(1);
}
function writeLog() {
  mkdirSync(join(root, '.logs'), { recursive: true });
  writeFileSync(join(root, '.logs', 'quick.log'), log.join('\n'));
}
/** Runs a command over the files in chunks, so the command line stays short on Windows. */
function chunked(label, command, list, cwd = root) {
  for (let i = 0; i < list.length; i += 40)
    step(
      label,
      `${command} ${list
        .slice(i, i + 40)
        .map(quote)
        .join(' ')}`,
      cwd,
    );
}

const code = files.filter((f) => /\.(m?[jt]sx?|json|jsonc|css)$/.test(f));
const ts = files.filter((f) => /\.(m?ts|tsx)$/.test(f));
const docs = files.filter((f) => f.endsWith('.md'));

if (files.some((f) => /^(packages\/shared\/src\/schemas|packages\/game-data\/data|docs\/adr)\//.test(f))) {
  step('gen', 'pnpm -s gen');
  done.push('gen');
}
if (code.length) {
  chunked(
    'biome',
    'pnpm -s exec biome check --write --no-errors-on-unmatched --files-ignore-unknown=true',
    code,
  );
  done.push('biome');
}
if (ts.length || code.some((f) => f.endsWith('tsconfig.json'))) {
  step('tsc', 'pnpm -s exec tsc -b');
  done.push('tsc');
}

/** The workspace package a file belongs to: the nearest package.json above it, below the root. */
function packageOf(file) {
  for (let dir = dirname(join(root, file)); dir.length > root.length; dir = dirname(dir))
    if (existsSync(join(dir, 'package.json'))) return dir;
  return undefined;
}
const byPackage = new Map();
// e2e/ holds Playwright specs, never Vitest tests (`pnpm e2e <area>` runs them).
for (const f of code.filter((f) => !f.endsWith('.slow.test.ts') && !f.startsWith('e2e/'))) {
  const pkg = packageOf(f);
  if (pkg) byPackage.set(pkg, [...(byPackage.get(pkg) ?? []), join(root, f)]);
}
let tests = 0;
for (const [pkg, list] of byPackage) {
  const before = log.length;
  chunked(`vitest (${relative(root, pkg)})`, 'pnpm exec vitest related --run --passWithNoTests', list, pkg);
  for (const out of log.slice(before)) tests += Number(out.match(/Tests\s+(\d+) passed/)?.[1] ?? 0);
}
if (byPackage.size) done.push(`vitest ${tests} related tests in ${byPackage.size} package(s)`);
// A recipe reaches the client's audio tests only through the generated registry, which `related` does not follow.
if (files.some((f) => f.startsWith('packages/game-data/data/sounds/'))) {
  step('vitest (sounds)', 'pnpm exec vitest run src/audio', join(root, 'apps/client'));
  done.push('the recipes heard');
}

if (files.some((f) => f.startsWith('packages/game-data/'))) {
  step('content', 'pnpm -s content:validate');
  done.push('content');
}
if (files.some((f) => /^(packages\/game-data\/locales|apps\/client\/src)\//.test(f))) {
  step('i18n', 'pnpm -s i18n:report --quiet');
  done.push('i18n');
}
if (docs.length) {
  step('docs tests', 'pnpm -s -F @ww/validation exec vitest run src/docs.test.ts src/context-budget.test.ts');
  done.push('docs tests');
}
writeLog();
console.log(`✔ quick: ${files.length} file(s) · ${done.join(' · ') || 'nothing to check'}`);
