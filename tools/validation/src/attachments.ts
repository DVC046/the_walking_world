// What an upgrade shows on the body (docs/systems/assets.md#sockets-and-attachments): its `shows.asset` is
// an attachment spec under `assets/attachment/`, and every socket of `shows.sockets` is one that asset goes
// `on`. Reads the specs (not their builds: `pnpm assets` fits them on the colossus), so it runs under tsx.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { discoverAssets, loadAsset, pipelinePaths } from '@ww/pipeline';
import type { Upgrade } from '@ww/shared/schemas';
import type { Problem } from './content.ts';
import { GAME_DATA, ROOT } from './paths.ts';

/** What the check reads of a spec. */
export interface AttachingSpec {
  id: string;
  category: string;
  on?: readonly string[];
}

/** Each upgrade's `shows` against the specs: one problem per wrong asset or socket. */
export function showsProblems(
  upgrades: readonly { file: string; entry: Pick<Upgrade, 'shows'> }[],
  specs: readonly AttachingSpec[],
): Problem[] {
  const problems: Problem[] = [];
  for (const { file, entry } of upgrades) {
    const shows = entry.shows;
    if (!shows) continue;
    const spec = specs.find((s) => s.id === shows.asset);
    if (!spec)
      problems.push({ file, problem: `shows the asset "${shows.asset}", which has no spec in assets/` });
    else if (spec.category !== 'attachment')
      problems.push({ file, problem: `shows "${shows.asset}", a ${spec.category}, not an attachment` });
    else
      for (const socket of shows.sockets)
        if (!spec.on?.includes(socket))
          problems.push({
            file,
            problem: `shows "${shows.asset}" on the socket "${socket}", which it does not go on (it goes on ${spec.on?.join(', ') || 'nothing'})`,
          });
  }
  return problems;
}

/** The game data's upgrades against the attachment specs under `assets/`. */
export async function attachmentProblems(): Promise<Problem[]> {
  const dir = join(GAME_DATA, 'data', 'upgrades');
  if (!existsSync(dir)) return [];
  const upgrades = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => {
      try {
        return [{ file: join(dir, f), entry: JSON.parse(readFileSync(join(dir, f), 'utf8')) as Upgrade }];
      } catch {
        return []; // content.ts reports bad JSON
      }
    });
  const shown = new Set(upgrades.flatMap(({ entry }) => (entry.shows ? [entry.shows.asset] : [])));
  const problems: Problem[] = [];
  const specs: AttachingSpec[] = [];
  for (const source of discoverAssets(pipelinePaths(ROOT).assets).sources) {
    if (!shown.has(source.id) || source.category !== 'attachment') {
      specs.push(source);
      continue;
    }
    try {
      const { on } = await loadAsset(source);
      specs.push({ ...source, ...(on && { on }) });
    } catch (error) {
      const file = join(ROOT, 'assets', source.category, source.id, 'asset.ts');
      problems.push({ file, problem: error instanceof Error ? error.message : String(error) });
    }
  }
  return [...problems, ...showsProblems(upgrades, specs)];
}
