// Finding and loading the specs: `assets/<category>/<id>/asset.ts`, one asset each, its id the
// folder's name and its category the parent's. `assets/lib/` may hold helpers several specs share.
// Ported from underkeep's pipeline.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Asset, readSource, withSource } from '@ww/assetkit';
import { ASSET_CATEGORIES, type AssetCategory } from '@ww/shared/rules/assets';
import { decodePixels } from './rework/texture';

export interface AssetSource {
  id: string;
  category: AssetCategory;
  /** The asset's folder: every file in it counts toward its source hash. */
  dir: string;
  /** Its `asset.ts`. */
  file: string;
}

/** Folders under `assets/` that are not categories. */
const NOT_CATEGORIES = new Set(['lib', 'node_modules']);

const dirs = (at: string): string[] =>
  existsSync(at)
    ? readdirSync(at)
        .filter((name) => !name.startsWith('.') && statSync(join(at, name)).isDirectory())
        .sort()
    : [];

/** Every spec under `root`, sorted by id, and a sentence for each folder that breaks the layout. */
export function discoverAssets(root: string): { sources: AssetSource[]; problems: string[] } {
  const sources: AssetSource[] = [];
  const problems: string[] = [];
  for (const category of dirs(root)) {
    if (NOT_CATEGORIES.has(category)) continue;
    if (!(ASSET_CATEGORIES as readonly string[]).includes(category)) {
      problems.push(`assets/${category} is not a category (${ASSET_CATEGORIES.join(', ')})`);
      continue;
    }
    for (const id of dirs(join(root, category))) {
      const dir = join(root, category, id);
      const file = join(dir, 'asset.ts');
      if (!existsSync(file)) problems.push(`assets/${category}/${id} has no asset.ts`);
      else sources.push({ id, category: category as AssetCategory, dir, file });
    }
  }
  sources.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (let i = 1; i < sources.length; i++)
    if (sources[i]?.id === sources[i - 1]?.id)
      problems.push(`the id '${sources[i]?.id}' is in two categories: ids are unique`);
  return { sources, problems };
}

const isAsset = (value: unknown): value is Asset =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Asset).id === 'string' &&
  (typeof (value as Asset).build === 'function' || typeof (value as Asset).import === 'object');

/**
 * Imports the spec (the pipeline runs under tsx) and checks it is the one its folder names. `version`:
 * the spec's source hash, so that a process that builds twice (a test, `pnpm gen`) reads a changed spec
 * anew instead of the module it imported before. An imported rework comes with its source read in
 * (`source/<id>.glb`, its texture decoded for the sheet); without one, building it says to run
 * `pnpm rework <id>`.
 */
export async function loadAsset(source: AssetSource, version?: string): Promise<Asset> {
  const url = pathToFileURL(source.file).href + (version ? `?v=${version.slice(0, 12)}` : '');
  const module = (await import(url)) as Record<string, unknown>;
  const found = Object.values(module).filter(isAsset);
  const where = `assets/${source.category}/${source.id}/asset.ts`;
  if (found.length !== 1)
    throw new Error(`${where} exports ${found.length} assets; it exports exactly one defineAsset(...)`);
  const asset = found[0] as Asset;
  if (asset.id !== source.id) throw new Error(`${where} defines '${asset.id}': the id is the folder's name`);
  if (asset.category !== source.category)
    throw new Error(`${where} says category '${asset.category}' but sits in assets/${source.category}`);
  if (!asset.import) return asset;
  const file = sourceFile(source);
  if (!existsSync(file)) return asset;
  const read = await readSource(new Uint8Array(readFileSync(file)));
  const pixels = await decodePixels(read.texture.image);
  return withSource(asset, { ...read, texture: { ...read.texture, pixels: pixels.data } });
}

/** Where an imported rework's source lives: `assets/<category>/<id>/source/<id>.glb` (Git LFS). */
export const sourceFile = (source: AssetSource) => join(source.dir, 'source', `${source.id}.glb`);
