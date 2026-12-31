// Where the pipeline reads and writes (docs/systems/assets.md#the-pipeline). Nothing it writes is
// committed: `.build/` and `.baselines/` are gitignored.
import { join, resolve } from 'node:path';

/** The repository's root. */
export const REPO = resolve(import.meta.dirname, '..', '..', '..');

export interface PipelinePaths {
  /** `assets/<category>/<id>/asset.ts`. */
  assets: string;
  /** The built glbs and `manifest.json`: what Vite serves and copies. */
  out: string;
  /** What each build came from, to skip the unchanged (outside `out`: never served). */
  cache: string;
  /** Review sheets. */
  sheets: string;
  /** The sheets `--baseline` keeps and `--diff` compares with. */
  baselines: string;
  /** The AI drafts `pnpm rework` reads (`draft/<family>/<id>.glb`, local and gitignored). */
  drafts: string;
}

export function pipelinePaths(root = REPO): PipelinePaths {
  return {
    assets: join(root, 'assets'),
    out: join(root, '.build', 'assets'),
    cache: join(root, '.build', 'assets-cache.json'),
    sheets: join(root, '.build', 'sheets'),
    baselines: join(root, '.baselines', 'assets'),
    drafts: join(root, 'draft'),
  };
}
