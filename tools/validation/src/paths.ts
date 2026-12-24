import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const GAME_DATA = join(ROOT, 'packages', 'game-data');

/** Files under `dir` (recursive) whose names pass `keep`, as paths relative to ROOT with `/`. */
export function walk(
  dir: string,
  keep: (name: string) => boolean,
  skip = new Set(['node_modules', 'generated', 'dist']),
): string[] {
  const out: string[] = [];
  const visit = (abs: string) => {
    if (!existsSync(abs)) return;
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      if (skip.has(entry.name) || entry.name.startsWith('.')) continue;
      const p = join(abs, entry.name);
      if (entry.isDirectory()) visit(p);
      else if (keep(entry.name)) out.push(p.slice(ROOT.length + 1).replaceAll('\\', '/'));
    }
  };
  visit(join(ROOT, dir));
  return out.sort();
}
