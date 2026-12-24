// The pre-push check (.githooks/pre-push): keeps main green for everyone, cheaply.
//   every push                  → the card guard: commits name only cards you hold, or done ones
//   only work/ records          → nothing to check
//   only docs (*.md) and work/  → the docs tests (budgets, cards, ADRs)
//   anything else               → gen --check, typecheck, Biome on changed files, affected tests, content, i18n
// This is a card's full check (docs/systems/testing.md#three-tiers): a session runs `pnpm quick` after each
// step and its own e2e specs while it works; `pnpm check` and every e2e area run at the major points.
// Skip once with SKIP_VERIFY=1 (say why in the next commit). CI runs by hand only
// (docs/systems/testing.md#ci): this hook is what keeps a red push off main.
import { execFileSync, execSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.SKIP_VERIFY === '1') process.exit(0);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const git = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const run = (cmd, env = {}) =>
  execSync(cmd, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });

let base = 'origin/main';
try {
  git('rev-parse', '--verify', base);
} catch {
  base = git('rev-list', '--max-parents=0', 'HEAD').split('\n')[0]; // first push: from the root commit
}
// The card guard (docs/project/collaboration.md#the-same-card-twice) runs on every push.
const guard = spawnSync(
  process.execPath,
  ['--experimental-strip-types', '--no-warnings', 'tools/work/src/cli.ts', 'guard', '--base', base],
  { cwd: root, stdio: 'inherit' },
);
if (guard.status !== 0) process.exit(1);

const changed = git('diff', '--name-only', `${base}...HEAD`).split('\n').filter(Boolean);

const isWork = (f) => f.startsWith('work/');
// docs/ also holds binary sources (the concept's pictures): no code reads them.
const isDoc = (f) => f.endsWith('.md') || f.startsWith('docs/') || isWork(f);

try {
  if (changed.length === 0 || changed.every(isWork)) process.exit(0);
  if (changed.every(isDoc)) {
    console.log('pre-push: docs only → the docs tests');
    run('pnpm -s gen --check');
    run('pnpm -s -F @ww/validation test');
    process.exit(0);
  }
  console.log(`pre-push: ${changed.length} changed file(s) → gen, typecheck, lint, affected tests, content`);
  run('pnpm -s gen --check');
  run('pnpm -s exec tsc -b');
  run(`pnpm -s exec biome check --changed --since=${base} --no-errors-on-unmatched`);
  // turbo refuses a filter that names a package the workspace lacks.
  const e2e = existsSync(join(root, 'e2e', 'package.json')) ? '--filter=!@ww/e2e ' : '';
  run(`pnpm -s exec turbo run test --affected ${e2e}--filter=!@ww/validation --output-logs=errors-only`, {
    TURBO_SCM_BASE: base,
  });
  // The repository's rule tests read every package, docs and work/ (source rules, budgets, cards):
  // no package change leaves them unaffected, so they always run (~3 s; never cached, turbo.json).
  run('pnpm -s -F @ww/validation test');
  run('pnpm -s content:validate');
  run('pnpm -s i18n:report --quiet');
} catch {
  console.error(
    '\n✖ pre-push checks failed: fix them (SKIP_VERIFY=1 git push only with a reason: CI runs by hand only).',
  );
  process.exit(1);
}
