import { WebIO } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import { buildAsset } from './build';
import { readGlb, toGlb } from './glb';
import { plate } from './kernel/primitives';
import { sample } from './sample';
import { defineAsset } from './spec';

describe('the glb', () => {
  it('is byte-identical for two builds of the same spec', async () => {
    const a = await toGlb(buildAsset(sample));
    const b = await toGlb(buildAsset(sample));
    expect(a).toEqual(b);
    // Pinned: a change in the kit's output or in gltf-transform shows here, and changes every
    // asset's bytes.
    let hash = 0x811c9dc5;
    for (const byte of a) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
    expect([a.byteLength, hash]).toEqual([13_384, 2658839935]);
  });

  it('loads with gltf-transform: what it says of itself is what it holds', async () => {
    const built = buildAsset(sample);
    const read = await readGlb(await toGlb(built));
    expect(read.info).toEqual(built.info);
    expect(read.slots).toEqual(['ruin', 'ancient_metal', 'glow_discovery']);
    expect(read.triangles).toBe(built.info.stats.triangles);
    expect(read.nodes.map((n) => [n.name, n.slots])).toEqual([
      [null, ['ruin', 'ancient_metal']],
      ['lid', ['ruin']],
      ['gem', ['glow_discovery']],
    ]);
    expect(read.nodes[1]?.pivot).toEqual([0, 0.34, -0.21]);
    expect(read.sockets).toEqual({ relic: { at: [0, 0.4, 0], dir: [0, 1, 0] } });
    for (const k of [0, 1, 2]) {
      expect(read.bounds.min[k]).toBeCloseTo(built.info.stats.bounds.min[k] as number, 4);
      expect(read.bounds.max[k]).toBeCloseTo(built.info.stats.bounds.max[k] as number, 4);
    }
  });

  it('names its root by the id, its nodes and sockets by theirs, its materials by their slots', async () => {
    const doc = await new WebIO().readBinary(await toGlb(buildAsset(sample)));
    const root = doc.getRoot();
    const top = root.listScenes()[0]?.listChildren() ?? [];
    expect(top.map((n) => n.getName())).toEqual(['kit_sample']);
    expect(top[0]?.listChildren().map((n) => n.getName())).toEqual(['lid', 'gem', 'relic']);
    expect(top[0]?.listChildren()[2]?.getMesh()).toBeNull();
    expect(root.listMaterials().map((m) => m.getName())).toEqual(['ruin', 'ancient_metal', 'glow_discovery']);
    expect(root.listTextures()).toEqual([]);
    expect(root.listExtensionsUsed()).toEqual([]);
    for (const mesh of root.listMeshes())
      for (const primitive of mesh.listPrimitives())
        expect(primitive.listSemantics().sort()).toEqual(['NORMAL', 'POSITION']);
  });
});

describe('variants in the glb', () => {
  it('are one scene each, named <id>#<n>, the first carrying what the asset says of itself', async () => {
    const spec = defineAsset({
      id: 'test_tiles',
      category: 'terrain',
      size: [1, 0.2, 1],
      slots: ['ash'],
      variants: 3,
      build: ({ m, variant }) => m.part(plate(1, 1, 0.1 + 0.05 * variant), { slot: 'ash' }),
    });
    const bytes = await toGlb(buildAsset(spec));
    const doc = await new WebIO().readBinary(bytes);
    const scenes = doc.getRoot().listScenes();
    expect(scenes.map((s) => s.getName())).toEqual(['test_tiles', 'test_tiles#1', 'test_tiles#2']);
    expect(scenes.map((s) => s.listChildren().map((n) => n.getName()))).toEqual([
      ['test_tiles'],
      ['test_tiles#1'],
      ['test_tiles#2'],
    ]);
    const read = await readGlb(bytes);
    expect(read.variants).toBe(3);
    expect(read.info.variants).toBe(3);
    expect(read.bounds.max[1]).toBeCloseTo(0.1, 5);
  });
});
