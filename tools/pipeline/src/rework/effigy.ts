// A statue of a body the game already has (docs/game/compendium/ashen-marches.md#fallen-statue): its model as it stands
// at rest, set on a stepped plinth, the whole leaning and sunk in the ash on one side. Written as a draft `pnpm rework`
// takes: `node --import tsx tools/pipeline/src/rework/effigy.ts <body.glb> <out.glb>`.
import { readFileSync, writeFileSync } from 'node:fs';
import { Document } from '@gltf-transform/core';
import { assetIO } from '@ww/assetkit';
import { flattenDraft, readDraftDocument } from './draft';

/** The plinth, in the body's metres: each step's half sides (x, z) and its height, from the ground. */
const STEPS = [
  { x: 5.3, z: 5.3, h: 1.5 },
  { x: 4.7, z: 4.9, h: 2.6 },
  { x: 5, z: 5.1, h: 0.7 },
] as const;
/** How far it leans (radians, about z then x) and sinks (m). */
const LEAN = { z: 0.1, x: -0.07 };
const SUNK = 1.1;

const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error('effigy.ts <body.glb> <out.glb>');
const { soup, texture } = flattenDraft(await readDraftDocument(readFileSync(from)));
const positions = [...soup.positions];
const uvs = [...soup.uvs];
const indices = [...soup.indices];
let [minX, maxX, minZ, maxZ, minY] = [Infinity, -Infinity, Infinity, -Infinity, Infinity];
for (let i = 0; i < positions.length; i += 3) {
  minX = Math.min(minX, positions[i] as number);
  maxX = Math.max(maxX, positions[i] as number);
  minY = Math.min(minY, positions[i + 1] as number);
  minZ = Math.min(minZ, positions[i + 2] as number);
  maxZ = Math.max(maxZ, positions[i + 2] as number);
}
const top = STEPS.reduce((h, s) => h + s.h, 0);
for (let i = 0; i < positions.length; i += 3) {
  positions[i] = (positions[i] as number) - (minX + maxX) / 2;
  positions[i + 1] = (positions[i + 1] as number) - minY + top - 0.05;
  positions[i + 2] = (positions[i + 2] as number) - (minZ + maxZ) / 2;
}
// The plinth takes one plain texel of the body's stone: its courses are the client's.
const grey = [uvs[0] as number, uvs[1] as number];
let y = 0;
for (const s of STEPS) {
  const quad = (c: [number, number, number][]) => {
    const at = positions.length / 3;
    for (const p of c) {
      positions.push(...p);
      uvs.push(...(grey as [number, number]));
    }
    indices.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  const [x, z, a, b] = [s.x, s.z, y, y + s.h];
  quad([
    [-x, a, z],
    [x, a, z],
    [x, b, z],
    [-x, b, z],
  ]);
  quad([
    [x, a, -z],
    [-x, a, -z],
    [-x, b, -z],
    [x, b, -z],
  ]);
  quad([
    [x, a, z],
    [x, a, -z],
    [x, b, -z],
    [x, b, z],
  ]);
  quad([
    [-x, a, -z],
    [-x, a, z],
    [-x, b, z],
    [-x, b, -z],
  ]);
  quad([
    [-x, b, z],
    [x, b, z],
    [x, b, -z],
    [-x, b, -z],
  ]);
  y += s.h;
}
for (let i = 0; i < positions.length; i += 3) {
  const [x, h, z] = [positions[i] as number, positions[i + 1] as number, positions[i + 2] as number];
  const x1 = x * Math.cos(LEAN.z) - h * Math.sin(LEAN.z);
  const y1 = x * Math.sin(LEAN.z) + h * Math.cos(LEAN.z);
  const y2 = y1 * Math.cos(LEAN.x) - z * Math.sin(LEAN.x);
  const z2 = y1 * Math.sin(LEAN.x) + z * Math.cos(LEAN.x);
  positions[i] = x1;
  positions[i + 1] = Math.max(0, y2 - SUNK);
  positions[i + 2] = z2;
}
const doc = new Document();
const buffer = doc.createBuffer();
const accessor = (
  type: 'VEC3' | 'VEC2' | 'SCALAR',
  array: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>,
) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
const material = doc
  .createMaterial('stone')
  .setBaseColorTexture(
    doc.createTexture('body').setImage(Uint8Array.from(texture)).setMimeType('image/webp'),
  );
const mesh = doc.createMesh('effigy').addPrimitive(
  doc
    .createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', Float32Array.from(positions)))
    .setAttribute('TEXCOORD_0', accessor('VEC2', Float32Array.from(uvs)))
    .setIndices(accessor('SCALAR', Uint32Array.from(indices)))
    .setMaterial(material),
);
doc.getRoot().setDefaultScene(doc.createScene().addChild(doc.createNode('effigy').setMesh(mesh)));
writeFileSync(to, await (await assetIO()).writeBinary(doc));
