// A draft carved into closed stones (docs/systems/reworks.md#carving): its surface as a field of distances on a grid
// (below 0 inside), cut onto the asset's nodes and each part's surface drawn again, closed. What the AI tools fuse (an
// arm to its flank) comes apart as two solids with faces of their own, so a limb turns without tearing anything, and
// every part may reach a little under its neighbour, as a joint does.
import type { Vec3 } from '@ww/assetkit';

/** A grid of corners, `h` apart, from `min`. */
export interface Grid {
  min: Vec3;
  h: number;
  n: [number, number, number];
}

/** A welded surface with its smooth normals: what is carved and what is baked from. */
export interface Surface {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

export const cornerCount = ({ n }: Grid) => n[0] * n[1] * n[2];

export function gridAbout(positions: Float32Array, h: number, pad = 4): Grid {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    const x = positions[i];
    const k = i % 3;
    if (x < min[k]) min[k] = x;
    if (x > max[k]) max[k] = x;
  }
  return {
    min: min.map((x) => x - pad * h) as Vec3,
    h,
    n: [0, 1, 2].map((k) => Math.ceil((max[k] - min[k]) / h) + 2 * pad + 1) as [number, number, number],
  };
}

/** Vertices at one place made one, and each one's normal from its faces by their area. `from`: each corner's vertex. */
export function surfaceOf(positions: Float32Array, indices: Uint32Array): Surface & { from: Uint32Array } {
  const count = positions.length / 3;
  let size = 1;
  while (size < count * 2) size *= 2;
  const mask = size - 1;
  const table = new Int32Array(size).fill(-1);
  const bits = new Uint32Array(positions.buffer, positions.byteOffset, positions.length);
  const first = new Uint32Array(count);
  const from = new Uint32Array(count);
  let unique = 0;
  for (let v = 0; v < count; v++) {
    const [a, b, c] = [bits[v * 3], bits[v * 3 + 1], bits[v * 3 + 2]];
    let at = (Math.imul(Math.imul(a ^ (b >>> 7), 16777619) ^ b, 2654435761) ^ Math.imul(c, 1597334677)) >>> 0;
    at = (at ^ (at >>> 15)) & mask;
    for (;;) {
      const u = table[at];
      if (u === -1) {
        table[at] = unique;
        first[unique] = v;
        from[v] = unique++;
        break;
      }
      const w = first[u];
      if (bits[w * 3] === a && bits[w * 3 + 1] === b && bits[w * 3 + 2] === c) {
        from[v] = u;
        break;
      }
      at = (at + 1) & mask;
    }
  }
  const P = new Float32Array(unique * 3);
  for (let u = 0; u < unique; u++) for (let k = 0; k < 3; k++) P[u * 3 + k] = positions[first[u] * 3 + k];
  const I = Uint32Array.from(indices, (v) => from[v]);
  return { positions: P, normals: smoothNormals(P, I), indices: I, from };
}

export function smoothNormals(P: Float32Array, I: Uint32Array): Float32Array {
  const N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const [ux, uy, uz] = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]];
    const [vx, vy, vz] = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const v of [a, b, c]) {
      N[v] += x;
      N[v + 1] += y;
      N[v + 2] += z;
    }
  }
  for (let v = 0; v < N.length; v += 3) {
    const l = Math.hypot(N[v], N[v + 1], N[v + 2]);
    if (l > 1e-20) for (let k = 0; k < 3; k++) N[v + k] /= l;
    else N[v + 1] = 1;
  }
  return N;
}

/** Reach of a surface point on the grid, in corners. */
const REACH = 2;

/**
 * The distance to the surface at every corner, below 0 inside: near it, from its nearest point's own plane; away from
 * it, which side the outside can be walked to. Pockets inside it count as stone. `nearest`: the surface's vertex
 * nearest each corner it reaches, −1 elsewhere.
 */
export function distanceField(
  s: Surface,
  g: Grid,
  holes: number,
): { field: Float32Array; nearest: Int32Array } {
  const [nx, ny, nz] = g.n;
  const total = cornerCount(g);
  const best = new Float32Array(total).fill(Infinity);
  const field = new Float32Array(total);
  const nearest = new Int32Array(total).fill(-1);
  const { positions: P, normals: N, indices: I } = s;
  const splat = (v: number, px: number, py: number, pz: number) => {
    const x = (px - g.min[0]) / g.h;
    const y = (py - g.min[1]) / g.h;
    const z = (pz - g.min[2]) / g.h;
    for (let k = Math.ceil(z - REACH); k <= z + REACH; k++)
      for (let j = Math.ceil(y - REACH); j <= y + REACH; j++)
        for (let i = Math.ceil(x - REACH); i <= x + REACH; i++) {
          if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) continue;
          const d = (i - x) ** 2 + (j - y) ** 2 + (k - z) ** 2;
          const at = (k * ny + j) * nx + i;
          if (d >= best[at]) continue;
          best[at] = d;
          nearest[at] = v;
          field[at] = (i - x) * N[v * 3] + (j - y) * N[v * 3 + 1] + (k - z) * N[v * 3 + 2];
        }
  };
  for (let v = 0; v < P.length / 3; v++) splat(v, P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
  // A triangle longer than a cell is seen between its corners too.
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
    let long = 0;
    for (const [u, w] of [
      [a, b],
      [b, c],
      [c, a],
    ] as const)
      long = Math.max(
        long,
        Math.hypot(P[u * 3] - P[w * 3], P[u * 3 + 1] - P[w * 3 + 1], P[u * 3 + 2] - P[w * 3 + 2]),
      );
    const n = Math.ceil(long / g.h);
    if (n < 2) continue;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n - i; j++) {
        const [s, r] = [i / n, j / n];
        const q = 1 - s - r;
        const near = s > r && s > q ? b : r > q ? c : a;
        splat(
          near,
          P[a * 3] * q + P[b * 3] * s + P[c * 3] * r,
          P[a * 3 + 1] * q + P[b * 3 + 1] * s + P[c * 3 + 1] * r,
          P[a * 3 + 2] * q + P[b * 3 + 2] * s + P[c * 3 + 2] * r,
        );
      }
  }
  // Walk in from outside, as wide as `holes`: what the draft left open no wider than that stays shut.
  const sides = [1, -1, nx, -nx, nx * ny, -nx * ny];
  const queue = new Int32Array(total);
  /** Corners walked to from those already in the queue, at most `steps` away, where `open` lets it. */
  const walk = (seen: Uint8Array, length: number, steps: number, open: (at: number) => boolean): number => {
    let [from, to] = [0, length];
    for (let step = 0; step < steps && from < to; step++) {
      for (let q = from; q < to; q++) {
        const at = queue[q];
        const i = at % nx;
        const j = ((at - i) / nx) % ny;
        const k = Math.floor(at / (nx * ny));
        const edge = [i === nx - 1, i === 0, j === ny - 1, j === 0, k === nz - 1, k === 0];
        for (let d = 0; d < 6; d++) {
          const next = at + sides[d];
          if (edge[d] || seen[next] || !open(next)) continue;
          seen[next] = 1;
          queue[length++] = next;
        }
      }
      [from, to] = [to, length];
    }
    return length;
  };
  const close = Math.max(1, Math.round(holes / 2 / g.h));
  const near = new Uint8Array(total);
  let length = 0;
  for (let at = 0; at < total; at++)
    if (nearest[at] >= 0) {
      near[at] = 1;
      queue[length++] = at;
    }
  walk(near, length, close, () => true);
  const out = new Uint8Array(total);
  out[0] = 1;
  queue[0] = 0;
  walk(out, 1, total, (at) => !near[at]);
  // And back up to the surface.
  length = 0;
  for (let at = 0; at < total; at++) if (out[at]) queue[length++] = at;
  walk(out, length, close + REACH + 1, (at) => nearest[at] < 0 || field[at] > 0);
  for (let at = 0; at < total; at++) {
    const by = nearest[at] >= 0;
    if (out[at]) field[at] = by ? field[at] * g.h : REACH * g.h;
    else field[at] = by ? Math.min(-Math.abs(field[at]), -0.05) * g.h : -REACH * g.h;
  }
  return { field, nearest };
}

/**
 * A value known at the surface's vertices spread through the stone (from the nearest known corner) and smoothed `blur`
 * corners round, so that the cut between two parts is a soft face and not the draft's ragged line.
 */
export function spread(
  g: Grid,
  field: Float32Array,
  nearest: Int32Array,
  value: Float32Array,
  blur: number,
): Float32Array {
  const [nx, ny] = g.n;
  const total = cornerCount(g);
  const out = new Float32Array(total);
  const known = new Uint8Array(total);
  let queue = new Int32Array(total);
  let length = 0;
  for (let at = 0; at < total; at++)
    if (nearest[at] >= 0) {
      out[at] = value[nearest[at]];
      known[at] = 1;
      queue[length++] = at;
    }
  for (let q = 0; q < length; q++) {
    const at = queue[q];
    for (const d of [1, -1, nx, -nx, nx * ny, -nx * ny]) {
      const to = at + d;
      if (to < 0 || to >= total || known[to] || field[to] > 0) continue;
      known[to] = 1;
      out[to] = out[at];
      queue[length++] = to;
    }
  }
  queue = new Int32Array(0);
  // Three box passes each way, over the stone alone.
  const w = new Float32Array(total);
  for (let at = 0; at < total; at++) {
    w[at] = known[at];
    if (!known[at]) out[at] = 0;
  }
  for (let pass = 0; pass < 2; pass++)
    for (const a of [out, w]) for (let axis = 0; axis < 3; axis++) boxBlur(a, g, axis, blur);
  for (let at = 0; at < total; at++) out[at] = w[at] > 1e-4 ? out[at] / w[at] : 0;
  return out;
}

function boxBlur(a: Float32Array, { n }: Grid, axis: number, r: number): void {
  const stride = axis === 0 ? 1 : axis === 1 ? n[0] : n[0] * n[1];
  const length = n[axis];
  const line = new Float32Array(length);
  const [u, v] = [0, 1, 2].filter((k) => k !== axis);
  const su = u === 0 ? 1 : n[0];
  const sv = v === 1 ? n[0] : n[0] * n[1];
  for (let j = 0; j < n[v]; j++)
    for (let i = 0; i < n[u]; i++) {
      const base = i * su + j * sv;
      let sum = 0;
      for (let k = 0; k < length; k++) line[k] = a[base + k * stride];
      for (let k = 0; k <= r && k < length; k++) sum += line[k];
      for (let k = 0; k < length; k++) {
        a[base + k * stride] = sum / (2 * r + 1);
        if (k + r + 1 < length) sum += line[k + r + 1];
        if (k - r >= 0) sum -= line[k - r];
      }
    }
}

/** The field's surface (naive surface nets): a closed mesh, counter-clockwise from outside. */
export function surfaceNets(f: Float32Array, g: Grid): { positions: Float32Array; indices: Uint32Array } {
  const [nx, ny, nz] = g.n;
  const plane = nx * ny;
  const cell = new Int32Array(cornerCount(g)).fill(-1);
  const P: number[] = [];
  const I: number[] = [];
  const corner = [0, 1, nx, nx + 1, plane, plane + 1, plane + nx, plane + nx + 1];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const at = (k * ny + j) * nx + i;
        let inside = 0;
        for (let c = 0; c < 8; c++) if (f[at + corner[c]] < 0) inside++;
        if (inside === 0 || inside === 8) continue;
        let [x, y, z, m] = [0, 0, 0, 0];
        for (let c = 0; c < 8; c++)
          for (const bit of [1, 2, 4]) {
            if (c & bit) continue;
            const a = f[at + corner[c]];
            const b = f[at + corner[c | bit]];
            if (a < 0 === b < 0) continue;
            const t = a / (a - b);
            x += (c & 1) + (bit === 1 ? t : 0);
            y += ((c >> 1) & 1) + (bit === 2 ? t : 0);
            z += ((c >> 2) & 1) + (bit === 4 ? t : 0);
            m++;
          }
        cell[at] = P.length / 3;
        P.push(g.min[0] + (i + x / m) * g.h, g.min[1] + (j + y / m) * g.h, g.min[2] + (k + z / m) * g.h);
      }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) I.push(a, c, b, a, d, c);
    else I.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const at = (k * ny + j) * nx + i;
        const here = f[at] < 0;
        if (here !== f[at + 1] < 0)
          quad(cell[at - nx - plane], cell[at - plane], cell[at], cell[at - nx], !here);
        if (here !== f[at + nx] < 0)
          quad(cell[at - 1 - plane], cell[at - 1], cell[at], cell[at - plane], !here);
        if (here !== f[at + plane] < 0) quad(cell[at - 1 - nx], cell[at - nx], cell[at], cell[at - 1], !here);
      }
  return { positions: Float32Array.from(P), indices: Uint32Array.from(I) };
}
