import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { WebIO } from '@gltf-transform/core';
import { afterAll, describe, expect, it } from 'vitest';
import { buildAssets } from './build';
import { discoverAssets } from './discover';
import { MANIFEST_FILE, MANIFEST_VERSION, manifestUrl, modelUrl, parseManifest } from './manifest';
import { pipelinePaths, REPO } from './paths';

// A repository of assets inside .build (gitignored), so that the specs import the kit relatively.
mkdirSync(join(REPO, '.build'), { recursive: true });
const root = mkdtempSync(join(REPO, '.build', 'pipeline-test-'));
const paths = pipelinePaths(root);
const kit = (dir: string) => relative(dir, join(REPO, 'tools', 'assetkit', 'src')).replaceAll('\\', '/');

function spec(category: string, id: string, body: string) {
  const dir = join(paths.assets, category, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'asset.ts'), body.replaceAll('KIT', kit(dir)));
  return dir;
}
const sample = () => spec('structure', 'kit_sample', "export { sample } from 'KIT/sample';\n");
const block = (extra = '') =>
  spec(
    'prop',
    'test_block',
    `import { bevelBox, defineAsset } from 'KIT/index';
export const block = defineAsset({
  id: 'test_block',
  category: 'prop',
  size: [0.5, 0.5, 0.5],
  slots: ['stone'],
  build({ m }) {
    m.part(bevelBox([0.5, 0.5, 0.5], 0.05).translate([0, 0.25, 0]), { slot: 'stone' });
  },
});
${extra}`,
  );
const manifest = () => parseManifest(JSON.parse(readFileSync(join(paths.out, MANIFEST_FILE), 'utf8')));

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('pnpm assets', () => {
  it('builds every asset to a hashed glb and lists it in the manifest with its contract', async () => {
    sample();
    block();
    const report = await buildAssets(paths);
    expect(report.failed).toEqual([]);
    expect(report.built).toEqual(['kit_sample', 'test_block']);
    const m = manifest();
    expect(Object.keys(m.assets)).toEqual(['kit_sample', 'test_block']);
    const entry = m.assets.test_block;
    expect(entry?.file).toBe(`test_block.${entry?.hash}.glb`);
    expect(entry).toMatchObject({
      category: 'prop',
      size: [0.5, 0.5, 0.5],
      slots: ['stone'],
      clips: [],
      motion: {},
      variants: 1,
      triangles: 44,
    });
    expect(m.assets.kit_sample).toMatchObject({
      clips: ['idle', 'open', 'close'],
      motion: { gem: { kind: 'pulse', period: 1.5 } },
      sockets: { relic: { at: [0, 0.4, 0], dir: [0, 1, 0] } },
    });
    expect(readFileSync(join(paths.out, entry?.file ?? '')).length).toBe(entry?.bytes);
    expect(modelUrl(m, 'test_block')).toBe(`/models/${entry?.file}`);
    expect(manifestUrl()).toBe('/models/manifest.json');
    expect(() => modelUrl(m, 'nothing')).toThrow("no asset 'nothing'");
    expect(() => parseManifest({ version: MANIFEST_VERSION, assets: { a: { file: 'b.glb' } } })).toThrow(
      "the manifest's entry 'a' names no file of its own",
    );
  });

  it('writes a ground tile with variants as one glb of a scene each', async () => {
    const dir = spec(
      'terrain',
      'test_tile',
      `import { defineAsset, plate } from 'KIT/index';
export const tile = defineAsset({
  id: 'test_tile',
  category: 'terrain',
  size: [1, 0.2, 1],
  slots: ['ash'],
  variants: 3,
  build({ m, variant }) {
    m.part(plate(1, 1, 0.1 + 0.05 * variant), { slot: 'ash' });
  },
});
`,
    );
    expect((await buildAssets(paths)).built).toEqual(['test_tile']);
    const entry = manifest().assets.test_tile;
    expect(entry?.variants).toBe(3);
    const doc = await new WebIO().readBinary(
      new Uint8Array(readFileSync(join(paths.out, entry?.file ?? ''))),
    );
    expect(doc.getRoot().listScenes().length).toBe(3);
    rmSync(dir, { recursive: true });
    await buildAssets(paths);
  });

  it('skips the unchanged and rebuilds only the spec that changed', async () => {
    expect((await buildAssets(paths)).skipped).toEqual(['kit_sample', 'test_block']);
    const before = manifest().assets.kit_sample;
    block('// a comment changes the source, not the bytes\n');
    const report = await buildAssets(paths);
    expect(report.built).toEqual(['test_block']);
    expect(report.skipped).toEqual(['kit_sample']);
    expect(manifest().assets.kit_sample).toEqual(before);
    expect((await buildAssets(paths, { force: true })).built).toEqual(['kit_sample', 'test_block']);
  });

  it('gives a changed model a new file and removes the old one', async () => {
    const old = manifest().assets.test_block?.file ?? '';
    writeFileSync(
      join(paths.assets, 'prop', 'test_block', 'asset.ts'),
      readFileSync(join(paths.assets, 'prop', 'test_block', 'asset.ts'), 'utf8').replace('0.05)', '0.08)'),
    );
    expect((await buildAssets(paths)).built).toEqual(['test_block']);
    const now = manifest().assets.test_block?.file ?? '';
    expect(now).not.toBe(old);
    expect(existsSync(join(paths.out, now))).toBe(true);
    expect(existsSync(join(paths.out, old))).toBe(false);
  });

  it('keeps the last good build of a spec that breaks, and says why', async () => {
    const entry = manifest().assets.test_block;
    writeFileSync(
      join(paths.assets, 'prop', 'test_block', 'asset.ts'),
      readFileSync(join(paths.assets, 'prop', 'test_block', 'asset.ts'), 'utf8').replace(
        'size: [0.5, 0.5, 0.5]',
        'size: [0.3, 0.5, 0.5]',
      ),
    );
    const report = await buildAssets(paths);
    expect(report.failed).toEqual([
      { id: 'test_block', error: expect.stringContaining('outside its declared size') },
    ]);
    expect(manifest().assets.test_block).toEqual(entry);
    block();
  });

  it('rebuilds a spec whose file is gone from the output', async () => {
    await buildAssets(paths);
    rmSync(join(paths.out, manifest().assets.kit_sample?.file ?? ''));
    expect((await buildAssets(paths)).built).toEqual(['kit_sample']);
  });

  it('removes the entry and the file of a spec that is gone', async () => {
    const { file = '' } = manifest().assets.test_block ?? {};
    rmSync(join(paths.assets, 'prop', 'test_block'), { recursive: true });
    const report = await buildAssets(paths);
    expect(report.removed).toEqual(['test_block']);
    expect(Object.keys(manifest().assets)).toEqual(['kit_sample']);
    expect(existsSync(join(paths.out, file))).toBe(false);
  });

  it('reports a spec its folder does not name, and a folder that is not a category', async () => {
    spec('structure', 'wrong_name', "export { sample } from 'KIT/sample';\n");
    mkdirSync(join(paths.assets, 'furniture', 'stool'), { recursive: true });
    const report = await buildAssets(paths);
    expect(report.failed).toEqual([
      { id: '(layout)', error: expect.stringContaining('assets/furniture is not a category') },
      {
        id: 'wrong_name',
        error: expect.stringContaining("defines 'kit_sample': the id is the folder's name"),
      },
    ]);
    expect(discoverAssets(paths.assets).sources.map((s) => s.id)).toEqual(['kit_sample', 'wrong_name']);
  });
  it('fits each attaching asset on its bodies, and keeps the build of one that does not fit', async () => {
    spec(
      'character',
      'test_hero',
      `import { box, defineAsset } from 'KIT/index';
export const hero = defineAsset({
  id: 'test_hero',
  category: 'character',
  size: [0.6, 1, 0.6],
  slots: ['cloth'],
  sockets: { hand_r: { at: [0.3, 0.5, 0], dir: [0, 0, 1], room: [0.2, 0.6, 0.2] } },
  build: ({ m }) => m.part(box([0.6, 1, 0.6]).translate([0, 0.5, 0]), { slot: 'cloth' }),
});
`,
    );
    spec(
      'weapon',
      'test_pike',
      `import { box, defineAsset } from 'KIT/index';
export const pike = defineAsset({
  id: 'test_pike',
  category: 'weapon',
  size: [0.1, 0.9, 0.1],
  slots: ['metal'],
  on: ['hand_r'],
  build: ({ m }) => m.part(box([0.1, 0.9, 0.1]).translate([0, 0.45, 0]), { slot: 'metal' }),
});
`,
    );
    const pike = async () => (await buildAssets(paths)).failed.filter((f) => f.id === 'test_pike');
    expect(await pike()).toEqual([
      {
        id: 'test_pike',
        error: expect.stringContaining(
          "on test_hero: it is 0.1 m × 0.9 m × 0.1 m, more than the room of 'hand_r'",
        ),
      },
    ]);
    expect(manifest().assets.test_pike?.on).toEqual(['hand_r']);
    // Unchanged, it is still held to its body.
    expect(await pike()).toHaveLength(1);
    rmSync(join(paths.assets, 'weapon'), { recursive: true });
    rmSync(join(paths.assets, 'character'), { recursive: true });
  });
});
