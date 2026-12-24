// Runs after `pnpm install`: the git hooks, a starting .env, and the gitignored generated files.
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });

if (existsSync(join(root, '.git'))) {
  try {
    execSync('git config core.hooksPath .githooks', { cwd: root });
  } catch {
    // not a git checkout (a release build): no hooks
  }
}

if (!existsSync(join(root, '.env')) && existsSync(join(root, '.env.example'))) {
  copyFileSync(join(root, '.env.example'), join(root, '.env'));
  console.log('→ created .env from .env.example: set DEV_NAME and DEV_SLOT (docs/project/setup.md)');
}

if (!process.env.EB_SKIP_GEN) run('pnpm -s gen --local');
