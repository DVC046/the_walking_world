// pnpm gen            write every generated file
// pnpm gen --local    write only the gitignored ones (postinstall: never dirties the working tree)
// pnpm gen --check    write the gitignored ones, and fail if a committed one is stale
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { generate } from './generate.ts';
import { ROOT } from './paths.ts';

const check = process.argv.includes('--check');
const localOnly = process.argv.includes('--local');
const stale: string[] = [];
let written = 0;

for (const out of await generate()) {
  const file = join(ROOT, out.path);
  const current = existsSync(file) ? readFileSync(file, 'utf8') : undefined;
  if (current === out.content) continue;
  if (out.committed && (check || localOnly)) {
    if (check) stale.push(out.path);
    continue;
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, out.content);
  written++;
}

if (stale.length) {
  console.error(`✖ stale generated files (run \`pnpm gen\` and commit them):\n  ${stale.join('\n  ')}`);
  process.exit(1);
}
console.log(`✔ generated files current${written ? ` (${written} written)` : ''}`);
