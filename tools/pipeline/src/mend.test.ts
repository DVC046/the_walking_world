import { Document } from '@gltf-transform/core';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { mendPaint, paintOf } from './mend';

it('tells a torn triangle from a sound one', () => {
  const p = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
  ];
  const sound = paintOf(
    p,
    [
      [0, 0],
      [0.1, 0],
      [0, 0.1],
    ],
    100,
    100,
  );
  expect(sound.stretch).toBeCloseTo(1);
  expect(sound.density).toBeCloseTo(10);
  const torn = paintOf(
    p,
    [
      [0, 0],
      [0.9, 0],
      [0, 0.02],
    ],
    100,
    100,
  );
  expect(torn.stretch).toBeCloseTo(45);
});

it("paints a torn triangle from its corners' colours, on vertices of its own, and leaves the rest", async () => {
  // The left half red, the right half blue.
  const pixels = Buffer.alloc(64 * 64 * 3);
  for (let i = 0; i < 64 * 64; i++) pixels[i * 3 + (i % 64 < 32 ? 0 : 2)] = 255;
  const png = await sharp(pixels, { raw: { width: 64, height: 64, channels: 3 } })
    .png()
    .toBuffer();
  const doc = new Document();
  const buffer = doc.createBuffer();
  doc.createTexture('t').setImage(png).setMimeType('image/png');
  const accessor = (type: 'VEC2' | 'VEC3' | 'SCALAR', a: Float32Array | Uint16Array) =>
    doc.createAccessor().setType(type).setArray(a).setBuffer(buffer);
  const primitive = doc
    .createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0])))
    .setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array([0.1, 0.1, 0.2, 0.1, 0.1, 0.2, 0.9, 0.13])))
    .setIndices(accessor('SCALAR', new Uint16Array([0, 1, 2, 1, 3, 2])));
  doc.createMesh('m').addPrimitive(primitive);
  expect(await mendPaint(doc)).toBe(0.5);
  const mend = primitive.getAttribute('_MEND');
  expect(mend?.getCount()).toBe(7);
  const index = Array.from(primitive.getIndices()?.getArray() ?? []);
  expect(index.slice(0, 3)).toEqual([0, 1, 2]);
  const of = (i: number) => Array.from(mend?.getElement(index[i] as number, []) ?? []);
  for (const i of [0, 1, 2]) expect(of(i)).toEqual([0, 0, 0, 0]);
  expect(of(3)).toEqual([1, 0, 0, 1]);
  expect(of(4)).toEqual([0, 0, 1, 1]);
});
