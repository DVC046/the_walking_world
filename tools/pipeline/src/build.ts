// `pnpm assets` (docs/systems/assets.md#the-pipeline): every spec built, checked and written to
// `.build/assets/<id>.<hash>.glb`, then `manifest.json`. An asset whose sources have not changed since
// its last build (its folder, `assets/lib/`, the kit, the pipeline, the shared rules, gltf-transform) is
// skipped. Each attachment is then fitted on its bodies (fit.ts). Ported from underkeep's pipeline (without its card pictures and source glbs).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { buildAsset, toGlb } from '@ww/assetkit';
import { compressGlb } from './compress';
import { type AssetSource, discoverAssets, loadAsset } from './discover';
import { type FitInfo, fitInfo, fitProblems } from './fit';
import { type AssetManifest, MANIFEST_FILE, MANIFEST_VERSION, type ManifestEntry } from './manifest';
import { type PipelinePaths, REPO } from './paths';

/** Bump when the cache's shape changes, so that every asset rebuilds once. */
const PIPELINE_VERSION = 2;

interface Cache {
  version: number;
  /** `fit`: what fitting it on a body reads (its bounds are not in the manifest). */
  assets: Record<string, { source: string; entry: ManifestEntry; fit: FitInfo }>;
}

export interface BuildReport {
  built: string[];
  skipped: string[];
  /** Ids whose specs are gone: their entries and files were removed. */
  removed: string[];
  /**
   * One sentence each; a failed asset keeps its last good build in the manifest. An attachment that does
   * not fit a body is here too, its build kept.
   */
  failed: { id: string; error: string }[];
  manifest: AssetManifest;
}

export interface BuildOptions {
  /** Rebuild even the unchanged. */
  force?: boolean;
}

const sha = (...parts: (string | Uint8Array)[]): string => {
  const h = createHash('sha256');
  for (const part of parts) h.update(part);
  return h.digest('hex');
};

const TEXT = /\.(ts|tsx|js|mjs|json|md|txt)$/;

/** Every file under `dir` (sorted, tests and node_modules aside): its path from `base` and bytes. */
function hashTree(dir: string, base: string, h = createHash('sha256')) {
  if (!existsSync(dir)) return h;
  for (const name of readdirSync(dir).sort()) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const at = join(dir, name);
    if (statSync(at).isDirectory()) hashTree(at, base, h);
    else if (!/\.test\.tsx?$/.test(name)) {
      h.update(relative(base, at).replaceAll('\\', '/'));
      // Line endings follow the checkout, not the asset.
      if (TEXT.test(name)) h.update(readFileSync(at, 'utf8').replaceAll('\r\n', '\n'));
      else h.update(readFileSync(at));
    }
  }
  return h;
}

/** What every asset is built with: the kit, the shared rules and Rng, the pipeline, gltf-transform's version. */
function toolHash(): string {
  const h = createHash('sha256').update(`pipeline ${PIPELINE_VERSION}`);
  hashTree(join(REPO, 'tools', 'assetkit', 'src'), REPO, h);
  hashTree(join(REPO, 'packages', 'shared', 'src'), REPO, h);
  hashTree(join(REPO, 'tools', 'pipeline', 'src'), REPO, h);
  const gltf = join(REPO, 'tools', 'assetkit', 'node_modules', '@gltf-transform', 'core', 'package.json');
  if (existsSync(gltf)) h.update((JSON.parse(readFileSync(gltf, 'utf8')) as { version: string }).version);
  return h.digest('hex');
}

const readJson = <T>(file: string): T | null => {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch {
    return null;
  }
};

/** Writes only when the text differs, so watchers see no change for an unchanged file. */
function writeIfChanged(file: string, text: string) {
  if (existsSync(file) && readFileSync(file, 'utf8') === text) return;
  writeFileSync(file, text);
}

/** Builds one asset: its glb and manifest entry. Throws a sentence when it is refused. */
export async function buildOne(
  source: AssetSource,
  version?: string,
): Promise<{ bytes: Uint8Array; entry: ManifestEntry; fit: FitInfo }> {
  const built = buildAsset(await loadAsset(source, version));
  // An imported rework is textured and heavier: meshopt-compressed for the download.
  const bytes = built.texture ? await compressGlb(await toGlb(built), true) : await toGlb(built);
  const hash = sha(bytes).slice(0, 10);
  const { info } = built;
  return {
    bytes,
    fit: fitInfo(built),
    entry: {
      file: `${info.id}.${hash}.glb`,
      hash,
      bytes: bytes.length,
      category: info.category,
      size: info.size,
      slots: info.slots,
      nodes: info.nodes,
      sockets: info.sockets,
      ...(info.on && { on: info.on }),
      clips: info.clips,
      motion: Object.fromEntries(
        Object.entries(info.motion).map(([node, { kind, period }]) => [node, { kind, period }]),
      ),
      variants: info.variants,
      triangles: info.stats.triangles,
      ...(built.texture && { texture: built.texture.width }),
    },
  };
}

export async function buildAssets(paths: PipelinePaths, options: BuildOptions = {}): Promise<BuildReport> {
  mkdirSync(paths.out, { recursive: true });
  const { sources, problems } = discoverAssets(paths.assets);
  const old = readJson<Cache>(paths.cache);
  const before = old?.version === PIPELINE_VERSION ? old.assets : {};
  const cache: Cache = { version: PIPELINE_VERSION, assets: {} };
  const report: BuildReport = {
    built: [],
    skipped: [],
    removed: [],
    failed: problems.map((error) => ({ id: '(layout)', error })),
    manifest: { version: MANIFEST_VERSION, assets: {} },
  };

  const tools = toolHash();
  const lib = hashTree(join(paths.assets, 'lib'), paths.assets).digest('hex');
  for (const source of sources) {
    const hash = sha(tools, lib, hashTree(source.dir, paths.assets).digest('hex'));
    const last = before[source.id];
    const there = last && existsSync(join(paths.out, last.entry.file));
    if (!options.force && last?.source === hash && there) {
      cache.assets[source.id] = last;
      report.skipped.push(source.id);
      continue;
    }
    try {
      const { bytes, entry, fit } = await buildOne(source, hash);
      if (!existsSync(join(paths.out, entry.file))) writeFileSync(join(paths.out, entry.file), bytes);
      cache.assets[source.id] = { source: hash, entry, fit };
      report.built.push(source.id);
    } catch (error) {
      report.failed.push({ id: source.id, error: error instanceof Error ? error.message : String(error) });
      if (last) cache.assets[source.id] = { ...last, source: '' };
    }
  }
  for (const id of Object.keys(before)) if (!(id in cache.assets)) report.removed.push(id);
  report.failed.push(...fitProblems(Object.values(cache.assets).map((a) => a.fit)));

  for (const id of Object.keys(cache.assets).sort())
    report.manifest.assets[id] = (cache.assets[id] as Cache['assets'][string]).entry;
  const keep = new Set(Object.values(report.manifest.assets).map((entry) => entry.file));
  for (const name of readdirSync(paths.out))
    if (name.endsWith('.glb') && !keep.has(name)) rmSync(join(paths.out, name));
  writeIfChanged(join(paths.out, MANIFEST_FILE), `${JSON.stringify(report.manifest, null, 2)}\n`);
  writeIfChanged(paths.cache, `${JSON.stringify(cache)}\n`);
  return report;
}
