// The import pinned (ADR 0027): a draft made here as the AI tools write them (every triangle's corners
// apart, no normals, a texture painted with light on its top half, the wrong size, off the origin), then
// each step and the whole of `rework` on it.
import { Document, NodeIO } from '@gltf-transform/core';
import { buildAsset, contactOf, defineAsset, readGlb, readSource, withSource } from '@ww/assetkit';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { compressGlb } from '../compress';
import { boundsOf, creasedNormals, crop, fitToSize, lockOf, reduce, type Soup, turn, weld } from './mesh';
import { rework } from './rework';
import { boneNodes, cutParts, litTriangles } from './split';
import { coverage, dilate, glows } from './texture';

/** A lat-long sphere, `rings` × `around`, its triangles' corners written apart; u round, v down. */
function sphere(
  rings: number,
  around: number,
  radius: [number, number, number],
  at: [number, number, number],
) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const corner = (i: number, j: number) => {
    const lat = (Math.PI * i) / rings;
    const lon = (2 * Math.PI * j) / around;
    positions.push(
      at[0] + radius[0] * Math.sin(lat) * Math.cos(lon),
      at[1] + radius[1] * Math.cos(lat),
      at[2] - radius[2] * Math.sin(lat) * Math.sin(lon),
    );
    uvs.push(j / around, i / rings);
  };
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < around; j++) {
      if (i > 0)
        for (const [a, b] of [
          [i, j],
          [i + 1, j],
          [i, j + 1],
        ])
          corner(a as number, b as number);
      if (i < rings - 1)
        for (const [a, b] of [
          [i, j + 1],
          [i + 1, j],
          [i + 1, j + 1],
        ])
          corner(a as number, b as number);
    }
  const soup: Soup = {
    positions: Float32Array.from(positions),
    uvs: Float32Array.from(uvs),
    indices: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
  };
  return soup;
}

/** Amber on the top half of the texture (the sphere's top), grey below. */
async function painted(): Promise<Uint8Array> {
  const data = Buffer.alloc(64 * 64 * 3);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) data.set(y < 32 ? [240, 150, 30] : [90, 90, 95], (y * 64 + x) * 3);
  return new Uint8Array(
    await sharp(data, { raw: { width: 64, height: 64, channels: 3 } })
      .png()
      .toBuffer(),
  );
}

async function draftGlb(soup: Soup, png: Uint8Array): Promise<Uint8Array> {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const texture = doc.createTexture('paint').setImage(png).setMimeType('image/png');
  const material = doc.createMaterial('TexTransfer_PBR').setBaseColorTexture(texture).setMetallicFactor(1);
  const primitive = doc
    .createPrimitive()
    .setMaterial(material)
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(soup.positions).setBuffer(buffer))
    .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(soup.uvs).setBuffer(buffer));
  const node = doc.createNode('Mesh_0').setMesh(doc.createMesh('Mesh_0').addPrimitive(primitive));
  doc.createScene('world').addChild(node);
  return new NodeIO().writeBinary(doc);
}

const relic = defineAsset({
  id: 'test_relic',
  category: 'pickup',
  size: [0.4, 0.3, 0.4],
  slots: ['stone_dark', 'glow_ancient'],
  nodes: { body: [0, 0.15, 0] },
  import: { slot: 'stone_dark', glow: { slot: 'glow_ancient', hues: [10, 50] }, node: 'body' },
});

describe('the steps', () => {
  it('welds the corners a draft writes apart', () => {
    const soup = sphere(8, 12, [1, 1, 1], [0, 0, 0]);
    const welded = weld(soup);
    expect(welded.indices.length).toBe(soup.indices.length);
    // One vertex per place and uv: the seam at u = 0 and 1 and the poles stay apart (u 0 at the top
    // pole and u 1 at the bottom one are never used).
    expect(welded.positions.length / 3).toBe((8 + 1) * (12 + 1) - 2);
  });

  it('crops to the triangles whose centre is in the box (one of a pair)', () => {
    const soup = sphere(8, 12, [1, 1, 1], [0, 0, 0]);
    const half = crop(soup, { min: [0, -2, -2], max: [2, 2, 2] });
    expect(half.indices.length).toBeGreaterThan(soup.indices.length / 3);
    expect(half.indices.length).toBeLessThan((soup.indices.length * 2) / 3);
    expect(half.positions.length / 3).toBe(half.indices.length);
    expect(Math.min(...[...half.positions].filter((_, i) => i % 3 === 0))).toBeGreaterThan(-0.5);
  });

  it('simplifies to the budget', async () => {
    const welded = weld(sphere(40, 60, [1, 1, 1], [0, 0, 0]));
    const { soup } = await reduce(welded, 300);
    expect(soup.indices.length / 3).toBeLessThanOrEqual(300);
    expect(soup.indices.length / 3).toBeGreaterThan(150);
    expect(Math.max(...soup.indices)).toBe(soup.positions.length / 3 - 1);
  });

  it('turns by quarters and fits the size, centred on the floor', () => {
    const soup = weld(sphere(6, 8, [2, 0.5, 0.25], [5, 3, -1]));
    turn(soup, 1);
    const scale = fitToSize(soup, [1, 1, 1]);
    const { min, max } = boundsOf(soup.positions);
    // Long along x, turned a quarter: long along z, filling it.
    expect(max[2] - min[2]).toBeCloseTo(1, 2);
    expect(max[0] - min[0]).toBeCloseTo(0.125, 2);
    expect(min[1]).toBeCloseTo(0, 5);
    expect((min[0] + max[0]) / 2).toBeCloseTo(0, 5);
    expect(scale).toBeCloseTo(0.25, 2);
  });

  it('creases sharp edges and smooths soft ones', () => {
    const shaded = creasedNormals(weld(sphere(12, 16, [1, 1, 1], [0, 0, 0])));
    expect(shaded.normals.length).toBe(shaded.positions.length);
    // On a sphere every normal points out from the centre.
    for (let v = 0; v < shaded.positions.length / 3; v++) {
      const p = [0, 1, 2].map((k) => shaded.positions[v * 3 + k] as number);
      const n = [0, 1, 2].map((k) => shaded.normals[v * 3 + k] as number);
      expect(p.reduce((s, x, k) => s + x * (n[k] as number), 0) / Math.hypot(...p)).toBeGreaterThan(0.95);
    }
    // A cube's corners split: three normals at each.
    const cube = weld(sphere(2, 4, [1, 1, 1], [0, 0, 0]));
    expect(creasedNormals(cube, 30).positions.length).toBeGreaterThan(cube.positions.length);
  });

  it('cuts onto nodes by region and by bone, and onto the glow slot by hue', () => {
    const shaded = creasedNormals(weld(sphere(8, 8, [1, 1, 1], [0, 1, 0])));
    const top = cutParts(
      shaded,
      { slot: 'ruin', node: 'base', regions: { top: { min: [-2, 1, -2], max: [2, 3, 2] } } },
      {},
    );
    expect(top.map((p) => p.node).sort()).toEqual(['base', 'top']);
    const lit = cutParts(
      shaded,
      { slot: 'ruin', glow: { slot: 'glow_ancient', hues: [10, 50] } },
      {
        glowAt: (_, v) => v < 0.5,
      },
    );
    const glowing = lit.find((p) => p.slot === 'glow_ancient');
    expect(glowing && Math.min(...glowing.mesh.positions.filter((_, i) => i % 3 === 1))).toBeGreaterThan(0.9);
    // A glow region takes only the light in its box: the rest of the box stays on its node.
    const blister = cutParts(
      shaded,
      {
        slot: 'ruin',
        node: 'base',
        glow: { slot: 'glow_ancient', hues: [10, 50] },
        regions: { weak: { min: [-2, -1, -2], max: [2, 3, 2], glow: true } },
      },
      { glowAt: (_, v) => v < 0.5 },
    );
    expect(blister.map((p) => `${p.node} ${p.slot}`).sort()).toEqual(['base ruin', 'weak glow_ancient']);
    expect(
      boneNodes(
        [
          { name: 'hips', parent: null, at: [0, 0, 0] },
          { name: 'spine', parent: 'hips', at: [0, 0, 0] },
          { name: 'hand', parent: 'spine', at: [0, 0, 0] },
        ],
        { spine: 'torso' },
        null,
      ),
    ).toEqual([null, 'torso', 'torso']);
  });

  it('tells painted light by its hue', () => {
    expect(glows([240, 150, 30], [10, 50])).toBe(true);
    expect(glows([90, 90, 95], [10, 50])).toBe(false);
    expect(glows([60, 38, 8], [10, 50])).toBe(false); // amber but dark
    expect(glows([30, 200, 220], [170, 200])).toBe(true);
    expect(glows([240, 20, 40], [350, 10])).toBe(true); // round the wheel
  });

  it('fills the gutters from the nearest island', () => {
    const uvs = Float32Array.from([0.1, 0.1, 0.4, 0.1, 0.1, 0.4]);
    const mask = coverage(uvs, Uint32Array.from([0, 1, 2]), 10);
    expect(mask[1 * 10 + 1]).toBe(1);
    expect(mask[8 * 10 + 8]).toBe(0);
    const data = new Uint8Array(300);
    data.set([200, 100, 50], (1 * 10 + 1) * 3);
    const one = new Uint8Array(100);
    one[11] = 1;
    dilate({ width: 10, height: 10, data }, one);
    expect([...data.subarray(297, 300)]).toEqual([200, 100, 50]);
  });
});

describe('rework', () => {
  let out: Awaited<ReturnType<typeof rework>>;
  beforeAll(async () => {
    out = await rework(relic, await draftGlb(sphere(60, 80, [3, 1.5, 3], [10, 4, -2]), await painted()));
  });

  it('meets the budget and the contract', () => {
    const { report } = out;
    expect(report.draft.triangles).toBe(60 * 80 * 2 - 2 * 80);
    expect(report.draft.vertices).toBe(report.draft.triangles * 3);
    expect(report.welded).toBeLessThan(report.draft.vertices / 4);
    expect(report.triangles).toBeLessThanOrEqual(500);
    expect(report.texture).toBe(256);
    expect(report.problems).toEqual([]);
    expect(report.glowing).toBeGreaterThan(0);
  });

  it('writes a source the pipeline builds, its texture WebP', async () => {
    const source = await readSource(out.bytes);
    expect(source.texture).toMatchObject({ mimeType: 'image/webp', width: 256, height: 256 });
    expect(source.parts.every((p) => p.node === 'body' && p.mesh.uvs && p.mesh.normals)).toBe(true);
    const built = buildAsset(withSource(relic, source));
    expect(built.info.stats.bounds.min[1]).toBeCloseTo(0, 3);
    expect(built.info.slots).toEqual(['stone_dark', 'glow_ancient']);
    // The glow is the draft's top, where its texture is painted amber.
    const glow = source.parts.find((p) => p.slot === 'glow_ancient');
    const ys = [...(glow?.mesh.positions ?? [])].filter((_, i) => i % 3 === 1);
    // The draft is 0.2 m high once fitted: its top half from 0.1 m up, the band at the seam blurred.
    expect(Math.min(...ys)).toBeGreaterThan(0.05);
    expect(ys.reduce((a, y) => a + y, 0) / ys.length).toBeGreaterThan(0.13);

    const compressed = await compressGlb(out.bytes);
    expect(compressed.length).toBeLessThan(out.bytes.length);
    const read = await readGlb(compressed);
    expect(read.triangles).toBe(built.info.stats.triangles);
  });
});

describe('a body stood on its feet (card M5.B6)', () => {
  // The relic, its lower third a foot that must stand at (0.05, −0.05), the whole moved 2 cm along x.
  const walker = defineAsset({
    ...relic,
    id: 'test_walker',
    // The height fits it; room round it for the moves.
    size: [0.8, 0.3, 0.8],
    nodes: { body: [0, 0.15, 0], foot: [0, 0.07, 0] },
    import: {
      ...relic.import,
      slot: 'stone_dark',
      shift: [0.02, 0, 0],
      regions: { foot: { min: [-1, -1, -1], max: [1, 0.07, 1] } },
      feet: { foot: [0.05, -0.05] },
    },
  });

  it('moves the foot onto its place, its lowest on the floor, and the rest by the shift', async () => {
    const { bytes, report } = await rework(
      walker,
      await draftGlb(sphere(30, 40, [3, 1.5, 3], [10, 4, -2]), await painted()),
    );
    expect(report.problems).toEqual([]);
    const { parts } = await readSource(bytes);
    const of = (node: string) => parts.filter((p) => p.node === node).flatMap((p) => [...p.mesh.positions]);
    const foot = contactOf(of('foot'));
    expect(foot.low).toBeCloseTo(0, 4);
    expect(foot.x).toBeCloseTo(0.05, 4);
    expect(foot.z).toBeCloseTo(-0.05, 4);
    expect(report.feet.foot?.[0]).toBeCloseTo(0.05 - 0.02, 2);
    const body = boundsOf(Float32Array.from(of('body')));
    expect((body.min[0] + body.max[0]) / 2).toBeCloseTo(0.02, 2);
  });
});

describe('a small light (card M5.B9)', () => {
  // A sphere of ~9,400 triangles painted grey, but for an amber spot a few dozen triangles big: the
  // workshop's lamps in small (a few hundred of two million triangles).
  const SPOT = [0.5, 0.55] as const;
  const inSpot = (u: number, v: number) => u >= SPOT[0] && u < SPOT[1] && v >= SPOT[0] && v < SPOT[1];
  const count = (lit: Uint8Array) => lit.reduce((n, x) => n + x, 0);

  async function spotted(): Promise<Uint8Array> {
    const size = 512;
    const data = Buffer.alloc(size * size * 3);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        data.set(inSpot(x / size, y / size) ? [240, 150, 30] : [90, 90, 95], (y * size + x) * 3);
    return new Uint8Array(
      await sharp(data, { raw: { width: size, height: size, channels: 3 } })
        .png()
        .toBuffer(),
    );
  }

  it('keeps the light locked where the simplifier alone loses it', async () => {
    const welded = weld(sphere(60, 80, [3, 1.5, 3], [10, 4, -2]));
    const lit = litTriangles(welded, inSpot);
    expect(count(lit)).toBeGreaterThan(20);
    expect(count(lit)).toBeLessThan(60);
    const loose = await reduce(welded, 500);
    expect(count(litTriangles(loose.soup, inSpot))).toBeLessThan(count(lit) / 4);
    const kept = await reduce(welded, 500, lockOf(welded, lit));
    expect(kept.soup.indices.length / 3).toBeLessThanOrEqual(500);
    expect(count(litTriangles(kept.soup, inSpot))).toBeGreaterThanOrEqual(count(lit));
  });

  it('carries it through the whole rework onto the glow slot', async () => {
    const { bytes, report } = await rework(
      relic,
      await draftGlb(sphere(60, 80, [3, 1.5, 3], [10, 4, -2]), await spotted()),
    );
    expect(report.problems).toEqual([]);
    expect(report.triangles).toBeLessThanOrEqual(500);
    expect(report.locked).toBeGreaterThan(20);
    expect(report.glowing).toBeGreaterThanOrEqual(report.locked);
    const { parts } = await readSource(bytes);
    expect(parts.some((p) => p.slot === 'glow_ancient' && p.mesh.indices.length / 3 >= report.locked)).toBe(
      true,
    );
  });
});

it('grows a region about its node by its scale (the workshop lamps, card M5.B9)', () => {
  const shaded = creasedNormals(weld(sphere(8, 8, [1, 1, 1], [0, 1, 0])));
  const parts = cutParts(
    shaded,
    { slot: 'ruin', regions: { lamp: { min: [-2, 1.5, -2], max: [2, 3, 2], scale: 2 } } },
    { pivots: { lamp: [0, 2, 0] } },
  );
  const lamp = parts.find((p) => p.node === 'lamp');
  const ys = [...(lamp?.mesh.positions ?? [])].filter((_, i) => i % 3 === 1);
  // The cap from ~1.6 m to 2 m, doubled about 2 m: down to ~1.2 m, its top still at 2 m.
  expect(Math.max(...ys)).toBeCloseTo(2, 3);
  expect(Math.min(...ys)).toBeLessThan(1.4);
  const body = parts.find((p) => p.node === null);
  expect(Math.max(...[...(body?.mesh.positions ?? [])].filter((_, i) => i % 3 === 1))).toBeLessThan(1.8);
});
