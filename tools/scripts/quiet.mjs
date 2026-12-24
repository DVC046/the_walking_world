// `pnpm quiet <script> [args…]`: runs a root script with its whole output in `.logs/<name>.log` and
// prints only what a session acts on: one line when it passes, the first failure when it fails
// (docs/project/context-budgets.md#session-habits-that-save-tokens).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const [script, ...args] = process.argv.slice(2);
if (!script) {
  console.error('usage: pnpm quiet <script> [args…]   e.g. pnpm quiet check:fast · pnpm quiet e2e smoke');
  process.exit(2);
}

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[A-Za-z]`, 'g');
/** Lines that are never the news: blank lines, progress dots, script echoes, a stopped server's noise. */
const NOISE = [
  /^\s*$/,
  /^[\s·.xX✓]+$/,
  /^\$ /,
  /^\s*> /,
  /ELIFECYCLE/,
  /ERR_PNPM_RECURSIVE/,
  /^\s*[│╭╰]/,
  /^\[WebServer\]/,
];
/** Where a failure's report starts. */
const FAILURE = /FAIL\b|✖|✘|^\s*× |error TS\d|AssertionError|Error:|\bfailed\b|━━━|stale/;
/** Turborepo's per-task prefix (`@ww/game-core:test: `): the package is named once in the report. */
const TASK_PREFIX = /^@[\w-]+\/[\w-]+:[\w:-]+: /;
/** The counts worth one line when everything passed. */
const SUMMARY = /Tests\s+\d+ passed|^\s*\d+ passed|Tasks:\s+\d+ successful|✔ content valid|i18n: /;
const MAX_LINES = 60;

const name = [script, ...args]
  .join(' ')
  .replace(/[^A-Za-z0-9._-]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 60);
const where = `.logs/${name}.log`;
const started = Date.now();
const command = ['pnpm', 'run', script, ...args].map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ');
const child = spawn(command, {
  cwd: root,
  shell: true,
  env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
});

let output = '';
child.stdout.on('data', (chunk) => {
  output += chunk;
});
child.stderr.on('data', (chunk) => {
  output += chunk;
});
child.on('close', (code) => {
  const text = output.replace(ANSI, '').replace(/\r/g, '');
  mkdirSync(join(root, '.logs'), { recursive: true });
  writeFileSync(join(root, where), text);
  const lines = text
    .split('\n')
    .map((line) => line.replace(TASK_PREFIX, ''))
    .filter((line) => !NOISE.some((re) => re.test(line)));
  const seconds = Math.round((Date.now() - started) / 1000);
  if (code === 0) {
    const counts = [
      ...new Set(lines.filter((l) => SUMMARY.test(l)).map((l) => l.trim().replace(/\s+/g, ' '))),
    ];
    const tail = counts.length > 0 ? ` · ${counts.slice(-4).join(' · ')}` : '';
    console.log(`✔ ${script} · ${seconds} s${tail} · ${where}`);
    return;
  }
  const first = lines.findIndex((l) => FAILURE.test(l));
  const from = first < 0 ? Math.max(0, lines.length - MAX_LINES) : first;
  console.log(`✖ ${script} failed (exit ${code}) · ${seconds} s · full log: ${where}`);
  for (const line of lines.slice(from, from + MAX_LINES)) console.log(line);
  if (lines.length - from > MAX_LINES)
    console.log(`… ${lines.length - from - MAX_LINES} more lines in ${where}`);
  process.exit(code ?? 1);
});
