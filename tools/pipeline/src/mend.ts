// A rework's torn paint mended (docs/systems/reworks.md#mending). Simplified to a phone's budget, a draft's mesh joins
// corners that lie in unrelated patches of its atlas: the triangle between them drags its texture across everything in
// between, as stripes. Each corner's own texel is still right, so a torn triangle is painted from its corners' colours
// instead: its vertices are made its own and carry `_MEND` (linear colour, 1); every other vertex carries 0. The client
// draws the one or the other (`kitMaterial`, `slotMaterial`).
import type { Document } from '@gltf-transform/core';
import sharp from 'sharp';

/** A triangle whose texture is stretched this many times more one way than the other is torn… */
export const STRETCH = 5;
/** …and one whose texels lie this many times denser or thinner than the model's usual. */
export const DENSITY = 3.5;
/** A corner's colour is the mean of the texels this far round it. */
const ROUND = 3;

const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** A triangle's texture over its surface: how many times stretched, and its texels a metre. */
export function paintOf(
  p: readonly (readonly number[])[],
  uv: readonly (readonly number[])[],
  width: number,
  height: number,
): { stretch: number; density: number } {
  const [a, b, c] = p as [number[], number[], number[]];
  const [ua, ub, uc] = uv as [number[], number[], number[]];
  const sub = (x: readonly number[], y: readonly number[]) => x.map((v, k) => v - (y[k] as number));
  const e1 = sub(b, a);
  const e2 = sub(c, a);
  const long = Math.hypot(...e1);
  if (long < 1e-9) return { stretch: 1, density: 0 };
  const x = e1.reduce((s, v, k) => s + v * (e2[k] as number), 0) / long;
  const y = Math.sqrt(Math.max(0, e2.reduce((s, v) => s + v * v, 0) - x * x));
  if (y < 1e-9) return { stretch: 1, density: 0 };
  const d1 = sub(ub, ua);
  const d2 = sub(uc, ua);
  const m = [
    ((d1[0] as number) * width) / long,
    ((d1[1] as number) * height) / long,
    ((d2[0] as number) * width - (((d1[0] as number) * width) / long) * x) / y,
    ((d2[1] as number) * height - (((d1[1] as number) * height) / long) * x) / y,
  ] as [number, number, number, number];
  // The singular values of the map from the surface to the texels.
  const sum = m.reduce((s, v) => s + v * v, 0) / 2;
  const det = Math.abs(m[0] * m[3] - m[1] * m[2]);
  const gap = Math.sqrt(Math.max(0, sum * sum - det * det));
  return { stretch: Math.sqrt((sum + gap) / Math.max(1e-12, sum - gap)), density: Math.sqrt(det) };
}

/** Mends every textured primitive of `doc` in place; returns the share of triangles mended. */
export async function mendPaint(doc: Document): Promise<number> {
  const image = doc.getRoot().listTextures()[0]?.getImage();
  if (!image) return 0;
  const { data, info } = await sharp(Buffer.from(image))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const colourAt = (u: number, v: number): [number, number, number] => {
    const [cx, cy] = [Math.floor(u * width), Math.floor(v * height)];
    const out: [number, number, number] = [0, 0, 0];
    let n = 0;
    for (let y = Math.max(0, cy - ROUND); y <= Math.min(height - 1, cy + ROUND); y++)
      for (let x = Math.max(0, cx - ROUND); x <= Math.min(width - 1, cx + ROUND); x++, n++)
        for (let k = 0; k < 3; k++)
          out[k] = (out[k] as number) + (linear[data[(y * width + x) * channels + k] as number] as number);
    return n ? (out.map((c) => c / n) as [number, number, number]) : out;
  };

  const primitives = doc
    .getRoot()
    .listMeshes()
    .flatMap((mesh) => mesh.listPrimitives())
    .filter((p) => p.getAttribute('TEXCOORD_0') && p.getAttribute('POSITION') && p.getIndices());
  const read = primitives.map((primitive) => {
    const position = primitive.getAttribute('POSITION')?.getArray() as Float32Array;
    const uv = primitive.getAttribute('TEXCOORD_0')?.getArray() as Float32Array;
    const index = Array.from(primitive.getIndices()?.getArray() ?? []);
    const paint = Array.from({ length: index.length / 3 }, (_, t) => {
      const at = [0, 1, 2].map((k) => index[t * 3 + k] as number);
      return paintOf(
        at.map((i) => [...position.subarray(i * 3, i * 3 + 3)]),
        at.map((i) => [...uv.subarray(i * 2, i * 2 + 2)]),
        width,
        height,
      );
    });
    return { primitive, position, uv, index, paint };
  });
  const sound = read
    .flatMap((r) => r.paint)
    .filter((p) => p.stretch < 2 && p.density > 0)
    .map((p) => p.density)
    .sort((a, b) => a - b);
  const usual = sound[sound.length >> 1] ?? 0;
  const torn = (p: { stretch: number; density: number }) =>
    p.stretch > STRETCH || (usual > 0 && (p.density > usual * DENSITY || p.density < usual / DENSITY));

  let mended = 0;
  let total = 0;
  for (const { primitive, position, uv, index, paint } of read) {
    // One colour a place: the mean of the corners that meet there, whatever patch each came from.
    const places = new Map<string, { sum: [number, number, number]; n: number }>();
    const key = (i: number) =>
      [0, 1, 2].map((k) => Math.round((position[i * 3 + k] as number) * 1e4)).join(',');
    for (let i = 0; i < position.length / 3; i++) {
      const c = colourAt(uv[i * 2] as number, uv[i * 2 + 1] as number);
      const at = places.get(key(i)) ?? { sum: [0, 0, 0], n: 0 };
      for (let k = 0; k < 3; k++) at.sum[k] = (at.sum[k] as number) + (c[k] as number);
      at.n++;
      places.set(key(i), at);
    }
    const count = position.length / 3;
    const own = new Map<number, number>();
    const from = Array.from({ length: count }, (_, i) => i);
    paint.forEach((p, t) => {
      total++;
      if (!torn(p)) return;
      mended++;
      for (let k = 0; k < 3; k++) {
        const i = index[t * 3 + k] as number;
        let copy = own.get(i);
        if (copy === undefined) {
          copy = from.length;
          own.set(i, copy);
          from.push(i);
        }
        index[t * 3 + k] = copy;
      }
    });
    for (const name of primitive.listSemantics()) {
      const attribute = primitive.getAttribute(name);
      const old = attribute?.getArray();
      if (!attribute || !old) continue;
      const size = attribute.getElementSize();
      const grown = new Float32Array(from.length * size);
      from.forEach((i, to) => {
        for (let k = 0; k < size; k++) grown[to * size + k] = old[i * size + k] as number;
      });
      attribute.setArray(grown);
    }
    const mend = new Float32Array(from.length * 4);
    for (let to = count; to < from.length; to++) {
      const at = places.get(key(from[to] as number));
      if (at) mend.set([...at.sum.map((c) => c / at.n), 1], to * 4);
    }
    const buffer = doc.getRoot().listBuffers()[0] ?? null;
    primitive.setAttribute('_MEND', doc.createAccessor().setType('VEC4').setArray(mend).setBuffer(buffer));
    primitive
      .getIndices()
      ?.setArray(from.length > 0xffff ? Uint32Array.from(index) : Uint16Array.from(index));
  }
  return total ? mended / total : 0;
}
