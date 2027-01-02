// The cliffs' face (docs/systems/terrain.md#the-textures), `pnpm ground:cliff`: the cliff's AI draft
// (`draft/environment/cliff.glb`) seen square on from its front and its two weathered sides, the three laid side by side
// and grown into each other where the nearer rock stands out, so the strip goes round without an end. Two WebP as the
// other surfaces': `cliff.webp` (colour) and `cliff_nh.webp` (normal along the wall, normal down it, depth).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { pipelinePaths, REPO } from '../paths';
import { flattenDraft, readDraftDocument } from '../rework/draft';
import { boundsOf } from '../rework/mesh';
import { surfaceOf } from '../rework/solid';
import { decodePixels, texel } from '../rework/texture';

const OUT = join(REPO, 'apps', 'client', 'public', 'art', 'ground');
/** The strip's size in texels; it is drawn twice as fine first. */
const [W, H] = [1536, 768];
const FINE = 1.5;
/** The draft's top is a plateau: the face ends this share of its height below. */
const LIP = 0.115;
/** How much two faces grow into each other, as a share of the strip's height. */
const SEAM = 0.16;

interface View {
  w: number;
  h: number;
  colour: Float32Array;
  normal: Float32Array;
  /** Toward the eye, in the face's heights; −∞ where nothing is. */
  depth: Float32Array;
}

const draft = flattenDraft(
  await readDraftDocument(
    new Uint8Array(readFileSync(join(pipelinePaths().drafts, 'environment', 'cliff.glb'))),
  ),
);
const { positions: P, uvs: U, indices: I } = draft.soup;
const { normals: N, from } = surfaceOf(P, I);
const paint = await decodePixels(draft.texture);
const { min, max } = boundsOf(P);
const tall = ((max[1] as number) - (min[1] as number)) * (1 - LIP);
const top = (min[1] as number) + tall;

/** The draft from the side its front, turned `quarter` times, looks to: `right` and `out` the axes of that view. */
function seen(right: [number, number], out: [number, number]): View {
  const h = H * FINE;
  const along = (x: number, z: number) => x * right[0] + z * right[1];
  const corners = [0, 2].flatMap((a) =>
    [0, 2].map((b) => along((a ? max : min)[0] as number, (b ? max : min)[2] as number)),
  );
  const [from0, to0] = [Math.min(...corners), Math.max(...corners)];
  const w = Math.ceil(((to0 - from0) / tall) * h);
  const view: View = {
    w,
    h,
    colour: new Float32Array(w * h * 3),
    normal: new Float32Array(w * h * 3),
    depth: new Float32Array(w * h).fill(-Infinity),
  };
  const X = (v: number) => ((along(P[v * 3] as number, P[v * 3 + 2] as number) - from0) / tall) * h;
  const Y = (v: number) => ((top - (P[v * 3 + 1] as number)) / tall) * h;
  const D = (v: number) => ((P[v * 3] as number) * out[0] + (P[v * 3 + 2] as number) * out[1]) / tall;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t] as number, I[t + 1] as number, I[t + 2] as number];
    const [ax, ay, bx, by, cx, cy] = [X(a), Y(a), X(b), Y(b), X(c), Y(c)];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    // Counter-clockwise from outside is clockwise down the image: what looks away is not drawn.
    if (area > -1e-9) continue;
    for (
      let y = Math.max(0, Math.floor(Math.min(ay, by, cy)));
      y <= Math.min(h - 1, Math.max(ay, by, cy));
      y++
    )
      for (
        let x = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
        x <= Math.min(w - 1, Math.max(ax, bx, cx));
        x++
      ) {
        const [qx, qy] = [x + 0.5, y + 0.5];
        const wa = ((bx - qx) * (cy - qy) - (by - qy) * (cx - qx)) / area;
        const wb = ((cx - qx) * (ay - qy) - (cy - qy) * (ax - qx)) / area;
        const wc = 1 - wa - wb;
        if (wa < -0.01 || wb < -0.01 || wc < -0.01) continue;
        const d = D(a) * wa + D(b) * wb + D(c) * wc;
        const at = y * w + x;
        if (d <= (view.depth[at] as number)) continue;
        view.depth[at] = d;
        const mix = (A: Float32Array, size: number, k: number) =>
          (A[a * size + k] as number) * wa +
          (A[b * size + k] as number) * wb +
          (A[c * size + k] as number) * wc;
        view.colour.set(texel(paint, mix(U, 2, 0), mix(U, 2, 1)), at * 3);
        const n = [0, 1, 2].map(
          (k) =>
            (N[(from[a] as number) * 3 + k] as number) * wa +
            (N[(from[b] as number) * 3 + k] as number) * wb +
            (N[(from[c] as number) * 3 + k] as number) * wc,
        ) as [number, number, number];
        view.normal.set([n[0] * right[0] + n[2] * right[1], -n[1], n[0] * out[0] + n[2] * out[1]], at * 3);
      }
  }
  return view;
}

/** The columns `from` to `to` (shares of its width), what shows no rock filled from the nearest rock below. */
function cut(v: View, from: number, to: number): View {
  const [x0, x1] = [Math.round(v.w * from), Math.round(v.w * to)];
  const w = x1 - x0;
  const out: View = {
    w,
    h: v.h,
    colour: new Float32Array(w * v.h * 3),
    normal: new Float32Array(w * v.h * 3),
    depth: new Float32Array(w * v.h),
  };
  for (let x = 0; x < w; x++) {
    let last = -1;
    for (let y = v.h - 1; y >= 0; y--) if ((v.depth[y * v.w + x0 + x] as number) > -Infinity) last = y;
    for (let y = v.h - 1; y >= 0; y--) {
      // Over the top edge: the face again, upside down from there.
      let from = y;
      if (last >= 0 && y < last + 6) from = Math.min(v.h - 1, 2 * (last + 6) - y);
      let at = from * v.w + x0 + x;
      for (let k = 1; (v.depth[at] as number) === -Infinity && k < v.h; k++)
        at = Math.min(v.h - 1, Math.max(0, from + (k & 1 ? k : -k))) * v.w + x0 + x;
      const to = y * w + x;
      out.depth[to] = (v.depth[at] as number) === -Infinity ? 0 : (v.depth[at] as number);
      for (let k = 0; k < 3; k++) {
        out.colour[to * 3 + k] = v.colour[at * 3 + k] as number;
        out.normal[to * 3 + k] = v.normal[at * 3 + k] as number;
      }
    }
  }
  // Each face's own depth about its middle, its slope from end to end taken out.
  let mean = 0;
  for (const d of out.depth) mean += d / out.depth.length;
  for (let i = 0; i < out.depth.length; i++) out.depth[i] = (out.depth[i] as number) - mean;
  return out;
}

const faces = [
  cut(seen([1, 0], [0, 1]), 0.06, 0.94),
  cut(seen([0, -1], [1, 0]), 0.31, 0.72),
  cut(seen([0, 1], [-1, 0]), 0.28, 0.76),
];
const h = H * FINE;
const seam = Math.round(h * SEAM);
const total = faces.reduce((n, f) => n + f.w - seam, 0);
const strip = {
  colour: new Float32Array(total * h * 3),
  normal: new Float32Array(total * h * 3),
  depth: new Float32Array(total * h),
};
let start = 0;
const starts = faces.map((f) => {
  const s = start;
  start += f.w - seam;
  return s;
});
for (let y = 0; y < h; y++)
  for (let x = 0; x < total; x++) {
    // The one or two faces here, and how far into each: in a seam the one that stands out more, sooner or later.
    let sum = 0;
    const to = y * total + x;
    for (const [i, f] of faces.entries()) {
      const fx = (((x - (starts[i] as number)) % total) + total) % total;
      if (fx >= f.w) continue;
      const into = Math.min(1, (fx + 1) / seam, (f.w - fx) / seam);
      const at = y * f.w + fx;
      const weight = Math.max(1e-4, into + (into < 1 ? (f.depth[at] as number) * 1.5 : 0)) ** 8;
      sum += weight;
      strip.depth[to] = (strip.depth[to] as number) + (f.depth[at] as number) * weight;
      for (let k = 0; k < 3; k++) {
        strip.colour[to * 3 + k] =
          (strip.colour[to * 3 + k] as number) + (f.colour[at * 3 + k] as number) * weight;
        strip.normal[to * 3 + k] =
          (strip.normal[to * 3 + k] as number) + (f.normal[at * 3 + k] as number) * weight;
      }
    }
    strip.depth[to] = (strip.depth[to] as number) / sum;
    for (let k = 0; k < 3; k++) {
      strip.colour[to * 3 + k] = (strip.colour[to * 3 + k] as number) / sum;
      strip.normal[to * 3 + k] = (strip.normal[to * 3 + k] as number) / sum;
    }
  }
const rgb = Buffer.alloc(total * h * 3);
const nh = Buffer.alloc(total * h * 3);
for (let i = 0; i < total * h; i++) {
  const n = [0, 1, 2].map((k) => strip.normal[i * 3 + k] as number);
  const l = Math.hypot(...n) || 1;
  nh[i * 3] = Math.round(((n[0] as number) / l) * 127 + 128);
  nh[i * 3 + 1] = Math.round(((n[1] as number) / l) * 127 + 128);
  nh[i * 3 + 2] = Math.round(Math.min(1, Math.max(0, (strip.depth[i] as number) * 1.2 + 0.5)) * 255);
  for (let k = 0; k < 3; k++) rgb[i * 3 + k] = Math.round(Math.min(255, strip.colour[i * 3 + k] as number));
}
const raw = { width: total, height: h, channels: 3 } as const;
const write = (data: Buffer, name: string, quality: number) =>
  sharp(data, { raw })
    .resize(W, H, { fit: 'fill', kernel: 'lanczos3' })
    .webp({ quality, effort: 6, smartSubsample: true })
    .toFile(join(OUT, `${name}.webp`));
const a = await write(rgb, 'cliff', 84);
const b = await write(nh, 'cliff_nh', 86);
console.log(
  `cliff: ${(total / h).toFixed(2)} times as long as high; colour ${Math.round(a.size / 1024)} kB, normal and depth ${Math.round(b.size / 1024)} kB`,
);
