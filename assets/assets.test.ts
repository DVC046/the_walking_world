// Every asset (docs/systems/assets.md#the-tests): its folder is in order, it builds within its
// category's budget (a rework's if detailed) and its contract, to the same bytes twice, and its glb
// reads back as it was built. Ported from underkeep.
import { buildAsset, readGlb, toGlb } from '@ww/assetkit';
import { discoverAssets, loadAsset, pipelinePaths } from '@ww/pipeline';
import { describe, expect, it } from 'vitest';

const { sources, problems } = discoverAssets(pipelinePaths().assets);

it('every folder is assets/<category>/<id>/asset.ts', () => {
  expect(problems).toEqual([]);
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
