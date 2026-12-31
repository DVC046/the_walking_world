// The mesh side of a rework (ADR 0027): a draft as the AI tools write it (millions of triangles, every
// triangle with its own three vertices, no normals) made into what a phone draws. Plain arrays in, plain
// arrays out, so each step is tested alone (mesh.test.ts). Keeper's character import is the reference
// (weld, simplify keeping the texture's seams, creased normals).
import type { Vec3 } from '@ww/assetkit';
import { MeshoptSimplifier } from 'meshoptimizer';

/** Triangles with texture coordinates, and for a skinned draft each vertex's strongest bone. */
export interface Soup {
  /** xyz per vertex. */
  positions: Float32Array;
  /** uv per vertex. */
  uvs: Float32Array;
  /** Three per triangle, counter-clockwise from outside. */
  indices: Uint32Array;
  /** Per vertex: its strongest bone (an index into the draft's bones), âˆ’1 for none. */
  bone?: Int32Array;
  /** Per vertex, a smoothly skinned draft's: its two strongest nodes and their weights, [a, b, wa, wb] (repose.ts). */
  skin?: Float32Array;
}

/** A soup with normals: what the parts are cut from. */
export interface Shaded extends Soup {
  normals: Float32Array;
}

export const triangleCount = (soup: Pick<Soup, 'indices'>) => soup.indices.length / 3;

const bits = new DataView(new ArrayBuffer(4));
/** A float's bits, âˆ’0 as 0 (so the two weld). */
const bitsOf = (x: number) => {
  bits.setFloat32(0, x + 0);
  return bits.getUint32(0);
};

/**
 * Vertices at the same place with the same uv (and bone) become one; triangles that collapse go.
 * A draft writes each triangle's corners apart, so its vertices are three times its triangles.
 */
export function weld(soup: Soup): Soup {
  const { positions: P, uvs: U, bone: B } = soup;
  const n = P.length / 3;
  let size = 1;
  while (size < n * 2) size *= 2;
  const mask = size - 1;
  const table = new Int32Array(size).fill(-1);
  const first = new Uint32Array(n);
  const remap = new Uint32Array(n);
  const same = (a: number, b: number) =>
    P[a * 3] === P[b * 3] &&
    P[a * 3 + 1] === P[b * 3 + 1] &&
    P[a * 3 + 2] === P[b * 3 + 2] &&
    U[a * 2] === U[b * 2] &&
    U[a * 2 + 1] === U[b * 2 + 1] &&
    (!B || B[a] === B[b]);
  let unique = 0;
  for (let v = 0; v < n; v++) {
    let h = 2166136261;
    for (const x of [P[v * 3], P[v * 3 + 1], P[v * 3 + 2], U[v * 2], U[v * 2 + 1]])
      h = Math.imul(h ^ bitsOf(x as number), 16777619);
    h = (h >>> 0) & mask;
    for (;;) {
      const at = table[h] as number;
      if (at === -1) {
        table[h] = unique;
        first[unique] = v;
        remap[v] = unique++;
        break;
      }
      if (same(first[at] as number, v)) {
        remap[v] = at;
        break;
      }
      h = (h + 1) & mask;
    }
  }
  const positions = new Float32Array(unique * 3);
  const uvs = new Float32Array(unique * 2);
  const bone = B ? new Int32Array(unique) : undefined;
  const S = soup.skin;
  const skin = S ? new Float32Array(unique * 4) : undefined;
  for (let u = 0; u < unique; u++) {
    const v = first[u] as number;
    positions.set(P.subarray(v * 3, v * 3 + 3), u * 3);
    uvs.set(U.subarray(v * 2, v * 2 + 2), u * 2);
    if (bone && B) bone[u] = B[v] as number;
    if (skin && S) skin.set(S.subarray(v * 4, v * 4 + 4), u * 4);
  }
  const kept: number[] = [];
  const I = soup.indices;
  for (let k = 0; k < I.length; k += 3) {
    const a = remap[I[k] as number] as number;
    const b = remap[I[k + 1] as number] as number;
    const c = remap[I[k + 2] as number] as number;
    if (a !== b && b !== c && a !== c) kept.push(a, b, c);
  }
  return { positions, uvs, indices: Uint32Array.from(kept), ...(bone && { bone }), ...(skin && { skin }) };
}

/** Only the triangles whose centre lies in the box (`import.crop`), and the vertices they use. */
export function crop(soup: Soup, { min, max }: { min: Vec3; max: Vec3 }): Soup {
  const P = soup.positions;
  const I = soup.indices;
  const kept: number[] = [];
  for (let t = 0; t < I.length; t += 3) {
    const inside = [0, 1, 2].every((k) => {
      const c =
        ((P[(I[t] as number) * 3 + k] as number) +
          (P[(I[t + 1] as number) * 3 + k] as number) +
          (P[(I[t + 2] as number) * 3 + k] as number)) /
        3;
      return c >= min[k] && c <= max[k];
    });
    if (inside) kept.push(I[t] as number, I[t + 1] as number, I[t + 2] as number);
  }
  return compact({ ...soup, indices: Uint32Array.from(kept) });
}

/** Only the vertices the triangles use, in the order they first use them. */
export function compact<T extends Soup>(soup: T): T {
  const remap = new Int32Array(soup.positions.length / 3).fill(-1);
  const order: number[] = [];
  const indices = Uint32Array.from(soup.indices, (v) => {
    if (remap[v] === -1) {
      remap[v] = order.length;
      order.push(v);
    }
    return remap[v] as number;
  });
  const pick = (array: Float32Array | Int32Array, k: number) => {
    const out = new (array.constructor as Float32ArrayConstructor)(order.length * k);
    order.forEach((v, i) => {
      for (let j = 0; j < k; j++) out[i * k + j] = array[v * k + j] as number;
    });
    return out;
  };
  const out = { ...soup, indices, positions: pick(soup.positions, 3), uvs: pick(soup.uvs, 2) };
  if (soup.bone) out.bone = pick(soup.bone, 1) as unknown as Int32Array;
  if (soup.skin) out.skin = pick(soup.skin, 4);
  if ('normals' in soup) (out as unknown as Shaded).normals = pick((soup as unknown as Shaded).normals, 3);
  return out;
}

/** How the simplifier got there: keeping the texture's seams, across them, or by clustering. */
export type ReducePass = 'seams' | 'permissive' | 'sloppy';

/**
 * The vertices of the triangles `lit` marks (litTriangles, split.ts), to lock through the simplifier: a small
 * light (the workshop's lamps, ~760 of two million triangles) would otherwise go to nothing.
 */
export function lockOf(soup: Pick<Soup, 'indices' | 'positions'>, lit: Uint8Array): Uint8Array {
  const lock = new Uint8Array(soup.positions.length / 3);
  for (let t = 0; t < lit.length; t++)
    if (lit[t]) for (let k = 0; k < 3; k++) lock[soup.indices[t * 3 + k] as number] = 1;
  return lock;
}

/**
 * Simplifies a welded soup to at most `max` triangles. First keeping the texture's seams (AI unwraps cut
 * thousands of islands, which may stop it above the mark), then across them with the uvs weighed in (the
 * texture smears a little where it does), last by clustering. Locked vertices (`lockOf`) stay in every pass.
 */
export async function reduce(
  soup: Soup,
  max: number,
  lock: Uint8Array | null = null,
): Promise<{ soup: Soup; pass: ReducePass }> {
  await MeshoptSimplifier.ready;
  const { indices, positions, uvs } = soup;
  if (triangleCount(soup) <= max) return { soup, pass: 'seams' };
  const want = Math.floor(max * 0.95) * 3;
  let pass: ReducePass = 'seams';
  // The uvs weigh nothing in the first pass: they are there for the lock (plain `simplify` takes none).
  let [out] = lock
    ? MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, uvs, 2, [0, 0], lock, want, 0.1, [])
    : MeshoptSimplifier.simplify(indices, positions, 3, want, 0.1, []);
  if (out.length / 3 > max) {
    pass = 'permissive';
    [out] = MeshoptSimplifier.simplifyWithAttributes(
      indices,
      positions,
      3,
      uvs,
      2,
      [0.5, 0.5],
      lock,
      want,
      0.5,
      ['Permissive'],
    );
  }
  if (out.length / 3 > max) {
    pass = 'sloppy';
    [out] = MeshoptSimplifier.simplifySloppy(indices, positions, 3, lock, want, 1);
  }
  return { soup: compact({ ...soup, indices: Uint32Array.from(out) }), pass };
}

/** Quarter turns about +Y, counter-clockwise from above: (x, z) â†’ (z, âˆ’x) each. */
export function turn(soup: Soup, quarters: number): void {
  const P = soup.positions;
  for (let q = 0; q < ((quarters % 4) + 4) % 4; q++)
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i] as number;
      P[i] = P[i + 2] as number;
      P[i + 2] = -x;
    }
}

/** The soup's box. */
export function boundsOf(positions: Float32Array): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    const x = positions[i] as number;
    const k = i % 3;
    if (x < (min[k] as number)) min[k] = x;
    if (x > (max[k] as number)) max[k] = x;
  }
  return { min, max };
}

/**
 * Scales the soup evenly to fill `size` [x, y, z] as far as its shape allows, its footprint centred on
 * the origin and its lowest point on the floor (ASSET_CONTRACT). Returns the scale.
 */
export function fitToSize(soup: Soup, size: Vec3, also?: Float32Array): number {
  const { min, max } = boundsOf(soup.positions);
  let scale = Infinity;
  for (let k = 0; k < 3; k++) {
    const extent = (max[k] as number) - (min[k] as number);
    if (extent > 0) scale = Math.min(scale, (size[k] as number) / extent);
  }
  // A hair inside the box: float32 rounding must not put a vertex outside it.
  scale *= 0.9995;
  const centre: Vec3 = [
    ((min[0] as number) + (max[0] as number)) / 2,
    min[1] as number,
    (min[2] + max[2]) / 2,
  ];
  const P = soup.positions;
  for (const points of also ? [P, also] : [P])
    for (let i = 0; i < points.length; i++)
      points[i] = ((points[i] as number) - (centre[i % 3] as number)) * scale;
  return scale;
}

/**
 * Normals for a carved, faceted look: smooth across the texture's seams and soft curves, creased where
 * faces meet sharper than `degrees` (a broken edge stays an edge). A vertex is split where its corners
 * need different normals; the triangles keep their order.
 */
export function creasedNormals(soup: Soup, degrees = 45): Shaded {
  const cos = Math.cos((degrees * Math.PI) / 180);
  const P = soup.positions;
  const I = soup.indices;
  const faces = I.length / 3;
  // Vertices at one place share their faces, whatever their uv: 0.01 mm.
  const key = (v: number) =>
    `${Math.round((P[v * 3] as number) * 1e5)},${Math.round((P[v * 3 + 1] as number) * 1e5)},${Math.round((P[v * 3 + 2] as number) * 1e5)}`;
  const area = new Float64Array(faces * 3);
  const unit = new Float64Array(faces * 3);
  const at = new Map<string, number[]>();
  for (let f = 0; f < faces; f++) {
    const [a, b, c] = [I[f * 3] as number, I[f * 3 + 1] as number, I[f * 3 + 2] as number];
    const e1 = [0, 1, 2].map((k) => (P[b * 3 + k] as number) - (P[a * 3 + k] as number));
    const e2 = [0, 1, 2].map((k) => (P[c * 3 + k] as number) - (P[a * 3 + k] as number));
    const n = [
      (e1[1] as number) * (e2[2] as number) - (e1[2] as number) * (e2[1] as number),
      (e1[2] as number) * (e2[0] as number) - (e1[0] as number) * (e2[2] as number),
      (e1[0] as number) * (e2[1] as number) - (e1[1] as number) * (e2[0] as number),
    ] as Vec3;
    const length = Math.hypot(...n) || 1;
    for (let k = 0; k < 3; k++) {
      area[f * 3 + k] = n[k] as number;
      unit[f * 3 + k] = (n[k] as number) / length;
    }
    for (const v of [a, b, c]) {
      const list = at.get(key(v));
      if (list) list.push(f);
      else at.set(key(v), [f]);
    }
  }
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const bone: number[] = [];
  const skin: number[] = [];
  const indices = new Uint32Array(I.length);
  const made = new Map<string, number>();
  for (let f = 0; f < faces; f++)
    for (let corner = 0; corner < 3; corner++) {
      const v = I[f * 3 + corner] as number;
      const n = [0, 0, 0];
      let largest = -1;
      let best = 0;
      for (const g of at.get(key(v)) as number[]) {
        const dot =
          (unit[g * 3] as number) * (unit[f * 3] as number) +
          (unit[g * 3 + 1] as number) * (unit[f * 3 + 1] as number) +
          (unit[g * 3 + 2] as number) * (unit[f * 3 + 2] as number);
        if (dot >= cos) for (let k = 0; k < 3; k++) n[k] = (n[k] as number) + (area[g * 3 + k] as number);
        const size = Math.hypot(area[g * 3] as number, area[g * 3 + 1] as number, area[g * 3 + 2] as number);
        if (size > largest) {
          largest = size;
          best = g;
        }
      }
      // Never a zero normal: the largest face's where they cancel out, else straight up.
      let length = Math.hypot(...n);
      if (length < 1e-12) {
        for (let k = 0; k < 3; k++) n[k] = unit[best * 3 + k] as number;
        length = Math.hypot(...n);
      }
      const unitN = length < 1e-12 ? [0, 1, 0] : n.map((x) => x / length);
      const id = `${v}|${unitN.map((x) => Math.round(x * 100)).join(',')}`;
      let out = made.get(id);
      if (out === undefined) {
        out = positions.length / 3;
        made.set(id, out);
        positions.push(P[v * 3] as number, P[v * 3 + 1] as number, P[v * 3 + 2] as number);
        uvs.push(soup.uvs[v * 2] as number, soup.uvs[v * 2 + 1] as number);
        normals.push(...unitN);
        if (soup.bone) bone.push(soup.bone[v] as number);
        if (soup.skin) for (let k = 0; k < 4; k++) skin.push(soup.skin[v * 4 + k] as number);
      }
      indices[f * 3 + corner] = out;
    }
  return {
    positions: Float32Array.from(positions),
    uvs: Float32Array.from(uvs),
    normals: Float32Array.from(normals),
    indices,
    ...(soup.bone && { bone: Int32Array.from(bone) }),
    ...(soup.skin && { skin: Float32Array.from(skin) }),
  };
}
