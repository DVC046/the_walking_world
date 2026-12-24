// `pnpm sync`: bring this clone up to date with main without losing local work.
//   git pull --rebase --autostash → pnpm install (when dependencies changed) → pnpm gen --local
// Prints a short summary of what arrived (the commits, the cards they name), then the board's inbox:
// new notes for you, open questions and waits, claims of yours that changed hands, commits the
// pre-push guard would refuse (docs/project/collaboration.md#talking).
import { execFileSync, execSync, spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

const before = git('rev-parse', 'HEAD');
// The repository starts without a remote (docs/project/collaboration.md#the-remote):
// then there is nothing to pull, and sync only regenerates and prints the inbox.
const hasRemote = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: root }).status === 0;
if (hasRemote) {
  const pull = spawnSync('git', ['pull', '--rebase', '--autostash', 'origin', 'main'], {
    cwd: root,
    encoding: 'utf8',
  });
  if (pull.status !== 0) {
    console.error(`${pull.stdout}${pull.stderr}`);
    console.error('✖ the rebase stopped on a conflict. See docs/project/collaboration.md#conflicts:');
    console.error(
      '  generated or lock files → take theirs and regenerate; your own files → merge, `git add`, `git rebase --continue`.',
    );
    process.exit(1);
  }
}
const after = git('rev-parse', 'HEAD');

if (!hasRemote) {
  console.log('· no remote yet: nothing to pull (the board works locally)');
} else if (before === after) {
  console.log('✔ already up to date with main');
} else {
  const range = `${before}..${after}`;
  const changed = git('diff', '--name-only', range).split('\n').filter(Boolean);
  const log = git('log', '--format=%h %an: %s', '--max-count=20', range);
  console.log(`✔ ${log.split('\n').length} new commit(s):\n${log.replace(/^/gm, '  ')}`);
  if (changed.some((f) => f === 'pnpm-lock.yaml' || f.endsWith('package.json'))) {
    console.log('→ dependencies changed: pnpm install');
    execSync('pnpm install --frozen-lockfile', { cwd: root, stdio: 'inherit' });
  }
}
execSync('pnpm -s gen --local', { cwd: root, stdio: 'inherit' });
const inbox = spawnSync(
  process.execPath,
  ['--experimental-strip-types', '--no-warnings', 'tools/work/src/cli.ts', 'inbox', '--since', before],
  { cwd: root, stdio: 'inherit' },
);
if (inbox.status !== 0) console.log('⚠ `pnpm work inbox` failed; run it by hand');
console.log('Next: `pnpm work` (the board) or `pnpm work mine` (your claims).');
