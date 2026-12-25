// Every asset (docs/systems/assets.md#the-tests): its folder is in order, it builds within its
// category's budget (a rework's if detailed) and its contract, to the same bytes twice, and its glb
// reads back as it was built; each attachment fits every body it goes on. Ported from underkeep.
import { buildAsset, readGlb, toGlb } from '@ww/assetkit';
import { discoverAssets, fitInfo, fitProblems, loadAsset, pipelinePaths } from '@ww/pipeline';
import { describe, expect, it } from 'vitest';

const { sources, problems } = discoverAssets(pipelinePaths().assets);

it('every folder is assets/<category>/<id>/asset.ts', () => {
  expect(problems).toEqual([]);
});

it('fits each attachment and weapon on every body of its kind (docs/systems/assets.md#sockets-and-attachments)', async () => {
  const built = await Promise.all(sources.map(async (source) => buildAsset(await loadAsset(source))));
  expect(fitProblems(built.map(fitInfo))).toEqual([]);
  const on = (id: string) => built.find((b) => b.info.id === id)?.info.on;
  expect([on('stone_knuckles'), on('quake_fists'), on('crystal_turret')]).toEqual([
    ['arm_l', 'arm_r'],
    ['arm_l', 'arm_r'],
    ['back_1', 'back_2'],
  ]);
});

describe.each(sources)('$category/$id', (source) => {
  it('builds within its budget and contract, to stable bytes that read back as built', async () => {
    const asset = await loadAsset(source);
    const built = buildAsset(asset);
    const bytes = await toGlb(built);
    expect(Buffer.from(await toGlb(buildAsset(asset))).equals(Buffer.from(bytes))).toBe(true);
    const read = await readGlb(bytes);
    expect(read.info).toEqual(built.info);
    expect(read.triangles).toBe(built.info.stats.triangles);
    expect(read.slots).toEqual(built.info.slots);
    expect(read.variants).toBe(built.info.variants);
    expect(read.animations).toEqual(built.animations);
  });
});
