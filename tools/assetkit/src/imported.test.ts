import { describe, expect, it } from 'vitest';
import { AssetBuildError, buildAsset, type MeshPart } from './build';
import { readGlb, toGlb } from './glb';
import { readSource, withSource } from './imported';
import { toMesh } from './kernel/mesh';
import { box } from './kernel/primitives';
import { type AssetSpecError, defineAsset } from './spec';

const spec = {
  id: 'test_relic',
  category: 'pickup' as const,
  size: [0.4, 0.4, 0.4] as [number, number, number],
  slots: ['stone_dark' as const, 'glow_ancient' as const],
  nodes: { body: [0, 0.2, 0] as [number, number, number] },
  import: {
    slot: 'stone_dark' as const,
    glow: { slot: 'glow_ancient' as const, hues: [10, 50] as [number, number] },
    node: 'body',
  },
};

/** A PNG's signature and header, 1 × 1 px: enough for the glb to say its size. */
const PNG = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0, 0, 0,
  0, 0,
]);

/** A part with texture coordinates, at rest in the asset's space. */
function part(slot: MeshPart['slot'], y: number): MeshPart {
  const mesh = toMesh(box([0.3, 0.2, 0.3]).translate([0, y, 0]));
  const uvs = new Float32Array((mesh.positions.length / 3) * 2).map((_, i) => (i % 7) / 7);
  return { slot, node: 'body', mesh: { ...mesh, uvs } };
}

describe('an imported spec', () => {
  it('takes import instead of build, held to the rework budget', () => {
    const asset = defineAsset(spec);
    expect(asset.detailed).toBe(true);
    expect(asset.build).toBeUndefined();
    expect(asset.import?.slot).toBe('stone_dark');
  });

  it('refuses neither, and slots or nodes it does not declare', () => {
    const problems = (extra: object) => {
      try {
        defineAsset({ ...spec, ...extra });
        return [];
      } catch (e) {
        return (e as AssetSpecError).problems;
      }
    };
    expect(problems({ build: () => {} })).toEqual([]);
    expect(problems({ build: () => {}, variants: 2 })).toContain(
      'it builds onto an import: it has one look, not variants',
    );
    expect(problems({ import: undefined })).toContain('the spec has no build()');
    expect(problems({ import: { slot: 'ruin' } })).toContain(
      "its import slot 'ruin' is not one of the slots it declares",
    );
    expect(
      problems({ import: { slot: 'stone_dark', regions: { arm: { min: [0, 0, 0], max: [1, 1, 1] } } } }),
    ).toContain("the region 'arm' is not a declared node");
    expect(problems({ import: { slot: 'stone_dark', texture: 300 } })).toHaveLength(1);
    const carve = (c: object) => problems({ import: { slot: 'stone_dark', carve: { voxel: 0.05, ...c } } });
    expect(carve({})).toEqual([]);
    expect(carve({ voxel: 0 })).toEqual(['it is carved on a grid of 0 m, not 0.005 to 0.5']);
    expect(carve({ joints: { arm: [] } })).toEqual(["it carves the node 'arm', which it does not declare"]);
    const plain = [
      [0, 0],
      [1, 1],
    ];
    expect(
      carve({
        warp: {
          x: [
            [0, 0],
            [0.9, 1],
          ],
          y: plain,
          z: plain,
        },
      }),
    ).toEqual(['its warp along x does not rise from 0 to 1']);
  });

  it('builds only with its source read in', () => {
    expect(() => buildAsset(defineAsset(spec))).toThrow(AssetBuildError);
  });
});

describe('a source', () => {
  it('reads back as the parts and texture it was written from, and builds as any asset', async () => {
    const asset = defineAsset(spec);
    const parts = [part('stone_dark', 0.1), part('glow_ancient', 0.28)];
    const texture = { image: PNG, mimeType: 'image/png', width: 1, height: 1 };
    const built = buildAsset(withSource(asset, { parts, texture }));
    expect(built.problems).toEqual([]);
    expect(built.texture?.image).toBe(PNG);

    const bytes = await toGlb(built);
    const read = await readSource(bytes);
    expect(read.texture).toMatchObject({ mimeType: 'image/png', width: 1, height: 1 });
    expect([...read.texture.image]).toEqual([...PNG]);
    expect(read.parts.map((p) => [p.slot, p.node])).toEqual([
      ['stone_dark', 'body'],
      ['glow_ancient', 'body'],
    ]);
    // Back in the asset's space (the node's pivot added again), uvs and all.
    const from = parts[0]?.mesh.positions ?? new Float32Array();
    const back = read.parts[0]?.mesh.positions ?? new Float32Array();
    expect(back.length).toBe(from.length);
    expect(Math.max(...back.map((v, i) => Math.abs(v - (from[i] as number))))).toBeLessThan(1e-6);
    expect([...(read.parts[1]?.mesh.uvs ?? [])]).toEqual([...(parts[1]?.mesh.uvs ?? [])]);

    const again = buildAsset(withSource(asset, read));
    const { bounds: _b, ...stats } = built.info.stats;
    expect(again.info.stats).toMatchObject(stats);
    expect(again.problems).toEqual([]);
    expect((await readGlb(bytes)).slots).toEqual(['stone_dark', 'glow_ancient']);
  });

  it('says so when it is a Git LFS pointer', async () => {
    const pointer = new Uint8Array(
      [...'version https://git-lfs.github.com/spec/v1\n'].map((c) => c.charCodeAt(0)),
    );
    await expect(readSource(pointer)).rejects.toThrow('git lfs pull');
  });
});
