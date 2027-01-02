// A carved model painted from its draft (docs/systems/reworks.md#carving): unwrapped anew without a tear (xatlas), then
// every texel looks from the simple surface to the draft's two million triangles just under or over it and takes their
// colour and the lean of their normal: the carving a phone cannot draw as triangles, kept as light. What the draft never
// had (the faces inside a cut) is laid in dark stones.
import { Worker } from 'node:worker_threads';
import type { Vec3 } from '@ww/assetkit';
import { Atlas, Initialize } from 'watlas';
import type { Grid, Surface } from './solid';
import { dilate, type Pixels } from './texture';

export interface Unwrapped {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  /** The vertex each was before. */
  from: Uint32Array;
}

/** Every mesh on one sheet of `size` px, no two triangles on one texel, a gutter between the charts. */
export async function unwrap(
  meshes: readonly { positions: Float32Array; normals: Float32Array; indices: Uint32Array }[],
  size: number,
): Promise<{ meshes: Unwrapped[]; charts: number; used: number }> {
  await Initialize();
  const atlas = new Atlas();
  for (const m of meshes)
    atlas.addMesh({
      vertexPositionData: m.positions,
      vertexCount: m.positions.length / 3,
      vertexPositionStride: 12,
      vertexNormalData: m.normals,
      vertexNormalStride: 12,
      indexData: m.indices,
      indexCount: m.indices.length,
    });
  atlas.computeCharts({ maxCost: 3, normalDeviationWeight: 1.4, roundnessWeight: 0.05, maxIterations: 2 });
  // The density that fills one sheet: a little less until it does.
  let per = Math.sqrt((size * size * 0.8) / meshes.reduce((a, m) => a + areaOf(m.positions, m.indices), 0));
  for (let i = 0; i < 40; i++) {
    atlas.packCharts({
      padding: 3,
      resolution: size,
      texelsPerUnit: per,
      bilinear: true,
      rotateCharts: true,
    });
    if (atlas.atlasCount <= 1 && Math.max(atlas.width, atlas.height) <= size) break;
    per *= 0.97;
  }
  if (atlas.atlasCount > 1) throw new Error('its charts do not fit one sheet');
  const used = new Float32Array(1);
  atlas.getUtilization(used);
  const out = meshes.map((m, i): Unwrapped => {
    const a = atlas.getMesh(i);
    const indices = new Uint32Array(a.indexCount);
    a.getIndexArray(indices);
    const n = a.vertexCount;
    const positions = new Float32Array(n * 3);
    const normals = new Float32Array(n * 3);
    const uvs = new Float32Array(n * 2);
    const from = new Uint32Array(n);
    for (let v = 0; v < n; v++) {
      const { uv, xref } = a.getVertex(v);
      from[v] = xref;
      for (let k = 0; k < 3; k++) {
        positions[v * 3 + k] = m.positions[xref * 3 + k];
        normals[v * 3 + k] = m.normals[xref * 3 + k];
      }
      uvs[v * 2] = uv[0] / size;
      uvs[v * 2 + 1] = uv[1] / size;
    }
    return { positions, normals, uvs, indices, from };
  });
  const charts = atlas.chartCount;
  atlas.delete();
  return { meshes: out, charts, used: used[0] };
}

function areaOf(P: Float32Array, I: Uint32Array): number {
  let sum = 0;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const u = [0, 1, 2].map((k) => P[b + k] - P[a + k]);
    const v = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    sum += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return sum;
}

/** The draft's triangles by the cells they lie in, for looking along a line. */
export interface Cells {
  grid: Grid;
  start: Uint32Array;
  list: Uint32Array;
}

function cellsOf({ positions: P, indices: I }: Surface, g: Grid): Cells {
  const [nx, ny, nz] = g.n;
  const start = new Uint32Array(nx * ny * nz + 1);
  const each = (put: (cell: number, t: number) => void) => {
    for (let t = 0; t < I.length; t += 3) {
      const lo = [0, 0, 0];
      const hi = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        const [a, b, c] = [P[I[t] * 3 + k], P[I[t + 1] * 3 + k], P[I[t + 2] * 3 + k]];
        lo[k] = Math.max(0, Math.floor((Math.min(a, b, c) - g.min[k]) / g.h));
        hi[k] = Math.min(g.n[k] - 1, Math.floor((Math.max(a, b, c) - g.min[k]) / g.h));
      }
      for (let z = lo[2]; z <= hi[2]; z++)
        for (let y = lo[1]; y <= hi[1]; y++)
          for (let x = lo[0]; x <= hi[0]; x++) put((z * ny + y) * nx + x, t);
    }
  };
  each((cell) => start[cell + 1]++);
  for (let i = 1; i < start.length; i++) start[i] += start[i - 1];
  const at = start.slice();
  const list = new Uint32Array(start[start.length - 1]);
  each((cell, t) => {
    list[at[cell]++] = t;
  });
  return { grid: g, start, list };
}

export interface BakeOptions {
  /** How far over and under the simple surface the draft is looked for, in m. */
  reach: number;
  /** The draft's distances, for the shade in its hollows. */
  field: Float32Array;
  grid: Grid;
  /** The colour of the stones inside a cut (0–255), and how wide they are (m). */
  inner: readonly [number, number, number];
  stones: number;
}

const DIRECTIONS = 20;
/** Even directions over a ball (Fibonacci's). */
const BALL = Array.from({ length: DIRECTIONS * 2 }, (_, i): Vec3 => {
  const y = 1 - (2 * (i + 0.5)) / (DIRECTIONS * 2);
  const a = i * 2.399963229728653;
  const r = Math.sqrt(1 - y * y);
  return [r * Math.cos(a), y, r * Math.sin(a)];
});

/** What one worker bakes: every `of`th triangle from `job` on, onto sheets of its own. */
export interface BakeJob {
  low: readonly Unwrapped[];
  high: Surface & { uvs: Float32Array; corners: Uint32Array };
  cells: Cells;
  paint: Pixels;
  size: number;
  options: BakeOptions;
  job: number;
  of: number;
}

export interface Sheets {
  colour: Uint8Array;
  normal: Uint8Array;
  /** 2 a texel inside a triangle, 1 one its edge brushes, 0 none. */
  mask: Uint8Array;
  inner: number;
  texels: number;
}

/** Triangles a worker takes at a time: neighbours on the sheet mostly stay with one. */
const RUN = 64;

export function bakePart({ low, high, cells, paint, size, options: o, job, of }: BakeJob): Sheets {
  const colour = new Uint8Array(size * size * 3);
  const normal = new Uint8Array(size * size * 3);
  const mask = new Uint8Array(size * size);
  const hit = { t: 0, tri: -1, u: 0, v: 0 };
  let innerTexels = 0;
  let texels = 0;
  for (const m of low) {
    const { positions: P, normals: N, uvs: U, indices: I } = m;
    for (let t = 0; t < I.length; t += 3) {
      if (Math.floor(t / 3 / RUN) % of !== job) continue;
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
      const [ax, ay, bx, by, cx, cy] = [
        U[a * 2] * size,
        U[a * 2 + 1] * size,
        U[b * 2] * size,
        U[b * 2 + 1] * size,
        U[c * 2] * size,
        U[c * 2 + 1] * size,
      ];
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-9) continue;
      // The frame a renderer without tangents finds (three's `getTangentFrame`): how u and v run over the surface.
      const e1 = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]) as Vec3;
      const e2 = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]) as Vec3;
      const [u1, v1, u2, v2] = [(bx - ax) / size, (by - ay) / size, (cx - ax) / size, (cy - ay) / size];
      const [x0, x1] = [
        Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)),
        Math.min(size - 1, Math.ceil(Math.max(ax, bx, cx) + 1)),
      ];
      const [y0, y1] = [
        Math.max(0, Math.floor(Math.min(ay, by, cy) - 1)),
        Math.min(size - 1, Math.ceil(Math.max(ay, by, cy) + 1)),
      ];
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const [qx, qy] = [x + 0.5, y + 0.5];
          let wa = ((bx - qx) * (cy - qy) - (by - qy) * (cx - qx)) / area;
          let wb = ((cx - qx) * (ay - qy) - (cy - qy) * (ax - qx)) / area;
          let wc = 1 - wa - wb;
          const at = y * size + x;
          const inside = wa >= -1e-6 && wb >= -1e-6 && wc >= -1e-6;
          if (!inside) {
            // A texel the triangle's edge only brushes: painted from the nearest place on it, if nobody owns it.
            if (mask[at]) continue;
            const near = 1.2 / Math.sqrt(Math.abs(area));
            if (wa < -near || wb < -near || wc < -near) continue;
            [wa, wb, wc] = [Math.max(0, wa), Math.max(0, wb), Math.max(0, wc)];
            const sum = wa + wb + wc;
            [wa, wb, wc] = [wa / sum, wb / sum, wc / sum];
          } else if (mask[at] === 2) continue;
          const mix = (A: Float32Array, k: number) =>
            A[a * 3 + k] * wa + A[b * 3 + k] * wb + A[c * 3 + k] * wc;
          const p: Vec3 = [mix(P, 0), mix(P, 1), mix(P, 2)];
          const n: Vec3 = [mix(N, 0), mix(N, 1), mix(N, 2)];
          const nl = Math.hypot(...n) || 1;
          n[0] /= nl;
          n[1] /= nl;
          n[2] /= nl;
          mask[at] = inside ? 2 : 1;
          texels++;
          let rgb: readonly number[];
          let d: Vec3;
          let shade = 1;
          if (look(cells, high, p, n, o.reach, hit)) {
            const q = hit.tri;
            const [ua, ub] = [hit.u, hit.v];
            const uc = 1 - ua - ub;
            const [A, B, C] = [high.corners[q], high.corners[q + 1], high.corners[q + 2]];
            rgb = bilinear(
              paint,
              high.uvs[A * 2] * uc + high.uvs[B * 2] * ua + high.uvs[C * 2] * ub,
              high.uvs[A * 2 + 1] * uc + high.uvs[B * 2 + 1] * ua + high.uvs[C * 2 + 1] * ub,
            );
            const [i, j, k] = [high.indices[q] * 3, high.indices[q + 1] * 3, high.indices[q + 2] * 3];
            const H = high.normals;
            d = [0, 1, 2].map((s) => H[i + s] * uc + H[j + s] * ua + H[k + s] * ub) as Vec3;
            shade = 0.45 + 0.55 * openness(o, p, n);
          } else {
            // Shut in while the limbs are down, in the open when it is seen: no shade of its own.
            innerTexels++;
            [rgb, d] = innerStone(p, n, o);
          }
          // The draft's normal in the frame: n_ts with normalize(x·T + y·B + z·N) = d.
          const uPerp = cross(e2, n);
          const vPerp = cross(n, e1);
          const T = [0, 1, 2].map((s) => uPerp[s] * u1 + vPerp[s] * u2) as Vec3;
          const B = [0, 1, 2].map((s) => uPerp[s] * v1 + vPerp[s] * v2) as Vec3;
          const scale = 1 / Math.sqrt(Math.max(dot(T, T), dot(B, B), 1e-30));
          const [tt, tb, bb] = [
            dot(T, T) * scale * scale,
            dot(T, B) * scale * scale,
            dot(B, B) * scale * scale,
          ];
          const [dt, db] = [dot(d, T) * scale, dot(d, B) * scale];
          const det = tt * bb - tb * tb || 1e-9;
          let ts: Vec3 = [(dt * bb - db * tb) / det, (db * tt - dt * tb) / det, Math.max(0.12, dot(d, n))];
          const l = Math.hypot(...ts);
          ts = [ts[0] / l, ts[1] / l, ts[2] / l];
          for (let s = 0; s < 3; s++) {
            colour[at * 3 + s] = Math.round(Math.min(255, rgb[s] * shade));
            normal[at * 3 + s] = Math.round(Math.min(1, Math.max(0, ts[s] * 0.5 + 0.5)) * 255);
          }
        }
    }
  }
  return { colour, normal, mask, inner: innerTexels, texels };
}

/** Workers at once: half of a common desktop's threads, always as many, so that a sheet comes out the same anywhere. */
const WORKERS = 6;

const shared = <T extends Float32Array | Uint32Array | Uint8Array>(a: T): T => {
  const Made = a.constructor as unknown as new (b: SharedArrayBuffer) => T;
  const out = new Made(new SharedArrayBuffer(a.byteLength));
  out.set(a);
  return out;
};

/** The colour and the tangent-space normal map of the unwrapped meshes, `size` px square, from the draft. */
export async function bake(
  low: readonly Unwrapped[],
  high: Surface & { uvs: Float32Array; corners: Uint32Array },
  paint: Pixels,
  size: number,
  options: BakeOptions,
): Promise<{ colour: Pixels; normal: Pixels; inner: number }> {
  const made = cellsOf(high, options.grid);
  const common = {
    low,
    high: {
      positions: shared(high.positions),
      normals: shared(high.normals),
      indices: shared(high.indices),
      uvs: shared(high.uvs),
      corners: shared(high.corners),
    },
    cells: { grid: made.grid, start: shared(made.start), list: shared(made.list) },
    paint: { ...paint, data: shared(paint.data) },
    size,
    options: { ...options, field: shared(options.field) },
    of: WORKERS,
  };
  const sheets = await Promise.all(
    Array.from(
      { length: WORKERS },
      (_, job) =>
        new Promise<Sheets>((resolve, reject) => {
          const worker = new Worker(new URL('./bake-worker.mjs', import.meta.url), {
            workerData: { ...common, job } satisfies BakeJob,
          });
          worker.once('message', resolve);
          worker.once('error', reject);
        }),
    ),
  );
  // The sheets laid over each other: a texel inside a triangle before one an edge brushes.
  const [first, ...rest] = sheets as [Sheets, ...Sheets[]];
  const { colour, normal, mask } = first;
  for (const s of rest)
    for (let i = 0; i < mask.length; i++) {
      if (s.mask[i] <= mask[i]) continue;
      mask[i] = s.mask[i];
      for (let k = i * 3; k < i * 3 + 3; k++) {
        colour[k] = s.colour[k];
        normal[k] = s.normal[k];
      }
    }
  const filled = mask.map((x) => (x ? 1 : 0));
  const sheet = (data: Uint8Array): Pixels => ({ width: size, height: size, data });
  const out = { colour: sheet(colour), normal: sheet(normal) };
  dilate(out.colour, filled);
  dilate(out.normal, filled);
  const sum = (k: 'inner' | 'texels') => sheets.reduce((n, s) => n + s[k], 0);
  return { ...out, inner: sum('inner') / sum('texels') };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function bilinear({ width, height, data }: Pixels, u: number, v: number): readonly [number, number, number] {
  const x = Math.min(width - 1.001, Math.max(0, u * width - 0.5));
  const y = Math.min(height - 1.001, Math.max(0, v * height - 0.5));
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [s, t] = [x - i, y - j];
  const at = (j * width + i) * 3;
  const of = (k: number) =>
    (data[at + k] * (1 - s) + data[at + 3 + k] * s) * (1 - t) +
    (data[at + width * 3 + k] * (1 - s) + data[at + width * 3 + 3 + k] * s) * t;
  return [of(0), of(1), of(2)];
}

/** The draft's surface nearest `p` along its normal, facing the same way, within `reach`. */
function look(
  { grid: g, start, list }: Cells,
  { positions: P, normals: H, indices: I }: Surface,
  p: Vec3,
  n: Vec3,
  reach: number,
  hit: { t: number; tri: number; u: number; v: number },
): boolean {
  const nx = n[0];
  const ny = n[1];
  const nz = n[2];
  hit.t = reach;
  hit.tri = -1;
  const steps = Math.ceil((2 * reach) / (g.h * 0.5));
  let last = -1;
  for (let s = 0; s <= steps; s++) {
    // From the surface outward and inward by turns: the nearest first.
    const far = ((s + 1) >> 1) * (s & 1 ? 1 : -1) * ((2 * reach) / steps);
    if (Math.abs(far) - g.h > hit.t) break;
    const x = Math.floor((p[0] + n[0] * far - g.min[0]) / g.h);
    const y = Math.floor((p[1] + n[1] * far - g.min[1]) / g.h);
    const z = Math.floor((p[2] + n[2] * far - g.min[2]) / g.h);
    if (x < 0 || y < 0 || z < 0 || x >= g.n[0] || y >= g.n[1] || z >= g.n[2]) continue;
    const cell = (z * g.n[1] + y) * g.n[0] + x;
    if (cell === last) continue;
    last = cell;
    for (let q = start[cell]; q < start[cell + 1]; q++) {
      const t = list[q];
      const a = I[t] * 3;
      const b = I[t + 1] * 3;
      const c = I[t + 2] * 3;
      const ax = P[a];
      const ay = P[a + 1];
      const az = P[a + 2];
      const e1x = P[b] - ax;
      const e1y = P[b + 1] - ay;
      const e1z = P[b + 2] - az;
      const e2x = P[c] - ax;
      const e2y = P[c + 1] - ay;
      const e2z = P[c + 2] - az;
      const px = ny * e2z - nz * e2y;
      const py = nz * e2x - nx * e2z;
      const pz = nx * e2y - ny * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-14) continue;
      const sx = p[0] - ax;
      const sy = p[1] - ay;
      const sz = p[2] - az;
      const u = (sx * px + sy * py + sz * pz) / det;
      if (u < -1e-4 || u > 1.0001) continue;
      const rx = sy * e1z - sz * e1y;
      const ry = sz * e1x - sx * e1z;
      const rz = sx * e1y - sy * e1x;
      const v = (nx * rx + ny * ry + nz * rz) / det;
      if (v < -1e-4 || u + v > 1.0001) continue;
      const along = Math.abs((e2x * rx + e2y * ry + e2z * rz) / det);
      if (along >= hit.t) continue;
      if (H[a] * nx + H[a + 1] * ny + H[a + 2] * nz < 0.05) continue;
      hit.t = along;
      hit.tri = t;
      hit.u = u;
      hit.v = v;
    }
  }
  return hit.tri >= 0;
}

/** The lengths a line of sight is tried at, in corners. */
const ALONG = [2.2, 3.2, 4.6, 6.7, 9.7, 14, 20];

/** How open to the sky a place is, 0 to 1: the share of lines from it that leave without meeting the stone. */
function openness({ field, grid }: BakeOptions, p: Vec3, n: Vec3): number {
  const nx = grid.n[0];
  const ny = grid.n[1];
  const nz = grid.n[2];
  const px = (p[0] - grid.min[0]) / grid.h + n[0] + 0.5;
  const py = (p[1] - grid.min[1]) / grid.h + n[1] + 0.5;
  const pz = (p[2] - grid.min[2]) / grid.h + n[2] + 0.5;
  let open = 0;
  let all = 0;
  for (let i = 0; i < BALL.length; i++) {
    const d = BALL[i];
    const facing = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
    if (facing <= 0.1) continue;
    all += facing;
    let free = 1;
    for (let k = 0; k < ALONG.length; k++) {
      const s = ALONG[k];
      const x = Math.floor(px + d[0] * s);
      const y = Math.floor(py + d[1] * s);
      const z = Math.floor(pz + d[2] * s);
      if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) break;
      if (field[(z * ny + y) * nx + x] < 0) {
        free = Math.min(1, s / 26);
        break;
      }
    }
    open += facing * free;
  }
  return all > 0 ? open / all : 1;
}

const chaos = (x: number, y: number, z: number, s: number) => {
  let h =
    Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** The stones inside a cut: rounded lumps with dark joints, each its own tone. */
function innerStone(p: Vec3, n: Vec3, { inner, stones }: BakeOptions): [readonly number[], Vec3] {
  const q = p.map((x) => x / stones);
  const cell = q.map(Math.floor);
  let [d1, d2] = [Infinity, Infinity];
  let tone = 1;
  let away: Vec3 = [0, 0, 0];
  for (let z = -1; z <= 1; z++)
    for (let y = -1; y <= 1; y++)
      for (let x = -1; x <= 1; x++) {
        const c = [cell[0] + x, cell[1] + y, cell[2] + z] as Vec3;
        const s = c.map((v, k) => v + 0.15 + 0.7 * chaos(...c, k)) as Vec3;
        const to = [q[0] - s[0], q[1] - s[1], q[2] - s[2]] as Vec3;
        const d = Math.hypot(...to);
        if (d < d1) {
          [d2, d1] = [d1, d];
          tone = 0.75 + 0.5 * chaos(...c, 7);
          away = to;
        } else if (d < d2) d2 = d;
      }
  const joint = Math.min(1, Math.max(0, (d2 - d1) / 0.16));
  const across = dot(away, n);
  const round = [0, 1, 2].map((k) => n[k] + (away[k] - across * n[k]) * 0.9 * (1.2 - joint)) as Vec3;
  const l = Math.hypot(...round);
  return [inner.map((v) => v * tone * (0.6 + 0.4 * joint)), [round[0] / l, round[1] / l, round[2] / l]];
}
