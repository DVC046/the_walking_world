// The pipeline's commands (docs/systems/assets.md#the-pipeline):
//   pnpm assets [--force]                                   every asset to .build/assets and manifest.json
//   pnpm asset <id> [--view <name>] [--baseline] [--diff]   one review sheet in .build/sheets
//   pnpm rework <id> [--from <draft.glb>]                   a draft made into the asset's source (ADR 0027)
// Ported from underkeep's pipeline.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Asset, buildAsset, toGlb } from '@ww/assetkit';
import { buildAssets } from './build';
import { discoverAssets, loadAsset, sourceFile } from './discover';
import { BODY_OF } from './fit';
import { decodePng, diffImages, encodePng, type Image } from './image';
import { loadSheetLooks } from './looks';
import { pipelinePaths, REPO } from './paths';
import { VIEWS, type ViewName } from './raster';
import { rework } from './rework/rework';
import { drawSheet } from './sheet';
import { renderView } from './view';

const paths = pipelinePaths();
const show = (file: string) => relative(REPO, file).replaceAll('\\', '/');
const VIEW_NAMES = [...Object.keys(VIEWS), 'wire'];

function fail(message: string): never {
  console.error(`✖ ${message}`);
  process.exit(1);
}

async function assets(args: string[]) {
  const started = performance.now();
  const report = await buildAssets(paths, { force: args.includes('--force') });
  const ms = Math.round(performance.now() - started);
  for (const { id, error } of report.failed) console.error(`✖ ${id}: ${error}`);
  const counts = `${report.built.length} built, ${report.skipped.length} unchanged, ${report.removed.length} removed`;
  const line = `assets: ${counts} → ${show(paths.out)} (${ms} ms)`;
  if (report.failed.length) fail(`${line}; ${report.failed.length} failed`);
  console.log(`✔ ${line}`);
}

/** A spec by id; the kit's own sample answers to `kit_sample`, so the pipeline can be tried before any asset exists. */
async function findAsset(id: string): Promise<Asset> {
  const source = discoverAssets(paths.assets).sources.find((s) => s.id === id);
  if (source) return loadAsset(source);
  if (id === 'kit_sample') {
    const file = pathToFileURL(join(REPO, 'tools', 'assetkit', 'src', 'sample.ts')).href;
    return ((await import(file)) as { sample: Asset }).sample;
  }
  return fail(`no asset '${id}' under ${show(paths.assets)}/<category>/${id}/asset.ts`);
}

/** The bodies an attaching asset goes on (fit.ts#BODY_OF), built, for its sheet. */
async function bodiesOf(asset: Asset) {
  const category = BODY_OF[asset.category];
  if (!category || !asset.on) return [];
  const sources = discoverAssets(paths.assets).sources.filter((s) => s.category === category);
  return Promise.all(sources.map(async (s) => buildAsset(await loadAsset(s), { strict: false })));
}

async function sheet(args: string[]) {
  const id = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--view');
  if (!id) fail('which asset? pnpm asset <id> [--view game|front|side|top|wire] [--baseline] [--diff]');
  const viewAt = args.indexOf('--view');
  const view = viewAt >= 0 ? args[viewAt + 1] : undefined;
  if (viewAt >= 0 && !VIEW_NAMES.includes(view ?? '')) fail(`--view takes one of ${VIEW_NAMES.join(', ')}`);

  const asset = await findAsset(id);
  const built = buildAsset(asset, { strict: false });
  const looks = await loadSheetLooks();
  let img: Image;
  if (view) {
    const spec = view === 'wire' ? VIEWS.game : VIEWS[view as ViewName];
    img = renderView(built, spec, 960, looks, view === 'wire' ? 'wire' : 'solid');
  } else {
    const bytes = await toGlb(built);
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
    img = drawSheet({ built, glb: { bytes: bytes.length, hash }, bodies: await bodiesOf(asset) }, looks);
  }

  const name = view ? `${id}.${view}` : id;
  mkdirSync(paths.sheets, { recursive: true });
  const file = join(paths.sheets, `${name}.png`);
  writeFileSync(file, encodePng(img));
  console.log(`✔ sheet → ${show(file)}`);
  for (const problem of built.problems) console.log(`  ! ${problem}`);

  const baseline = join(paths.baselines, `${name}.png`);
  if (args.includes('--diff')) {
    if (!existsSync(baseline))
      fail(`no baseline yet: pnpm asset ${id}${view ? ` --view ${view}` : ''} --baseline`);
    const { changed, image } = diffImages(img, decodePng(readFileSync(baseline)), looks.ui.problem);
    const out = join(paths.sheets, `${name}.diff.png`);
    writeFileSync(out, encodePng(image));
    const share = ((100 * changed) / (img.width * img.height)).toFixed(2);
    console.log(
      `${changed ? '≠' : '='} ${changed} pixels differ from the baseline (${share}%) → ${show(out)}`,
    );
  }
  if (args.includes('--baseline')) {
    mkdirSync(paths.baselines, { recursive: true });
    copyFileSync(file, baseline);
    console.log(`✔ baseline → ${show(baseline)}`);
  }
}

/** The draft of `id`: `--from`, the spec's `import.draft`, else the first `draft/<family>/<id>.glb`. */
function draftOf(id: string, named: string | undefined, from: string | undefined): string {
  if (from) return resolve(from);
  if (named) return join(paths.drafts, named);
  const families = existsSync(paths.drafts) ? readdirSync(paths.drafts).sort() : [];
  const found = families.map((family) => join(paths.drafts, family, `${id}.glb`)).find((f) => existsSync(f));
  return found ?? fail(`no draft/<family>/${id}.glb (the drafts are local: draft/ is gitignored)`);
}

async function reworkOne(args: string[]) {
  const id = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--from');
  if (!id) fail('which asset? pnpm rework <id> [--from <draft.glb>]');
  const source = discoverAssets(paths.assets).sources.find((s) => s.id === id);
  if (!source) fail(`no asset '${id}' under ${show(paths.assets)}/<category>/${id}/asset.ts`);
  const asset = await loadAsset(source);
  if (!asset.import) fail(`${id} is built from code: give its spec an import (docs/systems/reworks.md)`);
  const fromAt = args.indexOf('--from');
  const draft = draftOf(id, asset.import.draft, fromAt >= 0 ? args[fromAt + 1] : undefined);
  if (!existsSync(draft)) fail(`no draft at ${draft}`);
  const started = performance.now();
  const skin = asset.import.skin ? join(paths.drafts, asset.import.skin) : undefined;
  if (skin && !existsSync(skin)) fail(`no skin draft at ${skin}`);
  const { bytes, report } = await rework(
    asset,
    new Uint8Array(readFileSync(draft)),
    skin ? new Uint8Array(readFileSync(skin)) : undefined,
  );
  const out = sourceFile(source);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, bytes);
  const r = report;
  console.log(
    `${r.problems.length ? '!' : '✔'} ${id}: ${r.draft.triangles} triangles (${r.draft.vertices} vertices, ${r.welded} welded) → ${r.triangles} (${r.pass}), ` +
      `×${r.scale.toFixed(3)}, ${r.glowing} glowing${r.locked ? ` (${r.locked} locked)` : ''}, ${r.texture} px WebP, ${(r.bytes / 1024).toFixed(0)} KB → ${show(out)} (${Math.round(performance.now() - started)} ms)`,
  );
  for (const [bone, at] of Object.entries(r.joints)) console.log(`  ${bone} at [${at.join(', ')}]`);
  for (const [node, by] of Object.entries(r.feet))
    console.log(`  ${node} moved [${by.join(', ')}] onto its foot`);
  for (const problem of r.problems) console.log(`  ! ${problem}`);
  if (r.problems.length) process.exit(1);
}

const [command, ...args] = process.argv.slice(2);
if (command === 'assets') await assets(args);
else if (command === 'asset') await sheet(args);
else if (command === 'rework') await reworkOne(args);
else
  fail(
    'pnpm assets [--force] · pnpm asset <id> [--view <name>] [--baseline] [--diff] · pnpm rework <id> [--from <draft.glb>]',
  );
