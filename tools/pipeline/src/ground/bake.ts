// The ground's textures (docs/systems/terrain.md#the-textures), `pnpm ground`: the builders' flagstones, the ash and the
// cliffs' rock, each sculpted as one seamless height field, its colour, its normals and its shade all read from that
// field, so the paint and the light agree. Seeded and made of arithmetic: a run writes the same files. Each surface is
// two WebP: `<name>.webp` (colour) and `<name>_nh.webp` (normal x, normal y, height). `noise.webp` holds four seamless
// noises the shader reads for what must not repeat with the tiles (stains, drifts, dust, cloud shadows).
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
  'apps',
  'client',
  'public',
  'art',
  'ground',
);
/** The side in texels; `--size=384` bakes a quick look (never committed: the game's are 1024). */
const SIZE = Number(process.argv.find((a) => a.startsWith('--size='))?.slice(7) ?? 1024);

type Vec3 = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
const hex = (h: number): Vec3 => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** A hash of a lattice point and a seed, 0 to 1. */
function rand(x: number, y: number, seed: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Value noise over the unit square, `n` cells across (seamless), 0 to 1. */
function noise(u: number, v: number, n: number, seed: number, m = n): number {
  const x = u * n;
  const y = v * m;
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const fx = x - ix;
  const fy = y - iy;
  const [sx, sy] = [fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)];
  const at = (i: number, j: number) => rand(mod(ix + i, n), mod(iy + j, m), seed);
  return lerp(lerp(at(0, 0), at(1, 0), sx), lerp(at(0, 1), at(1, 1), sx), sy);
}

function fbm(u: number, v: number, n: number, seed: number, octaves: number, m = n): number {
  let sum = 0;
  let amp = 0.5;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(u, v, n << o, seed + o * 17, m << o);
    total += amp;
    amp *= 0.5;
  }
  return sum / total;
}

interface Cell {
  /** The distance to the cell's nearest edge, in cells. */
  edge: number;
  id: number;
  /** From the cell's own point. */
  dx: number;
  dy: number;
}

/** The irregular cells of a jittered lattice of `n` × `m` over the unit square, and how far from a cell's edge. */
function cells(u: number, v: number, n: number, m: number, jitter: number, seed: number): Cell {
  const x = u * n;
  const y = v * m;
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  let best = 9;
  let [bx, by, bi, bj] = [0, 0, 0, 0];
  const point = (i: number, j: number): [number, number] => {
    const [ci, cj] = [mod(ix + i, n), mod(iy + j, m)];
    // Every other row shifted half a cell, as masons lay courses.
    const shift = cj % 2 === 0 ? 0.25 : -0.25;
    return [
      i + 0.5 + shift + (rand(ci, cj, seed) - 0.5) * jitter - (x - ix),
      j + 0.5 + (rand(ci, cj, seed + 1) - 0.5) * jitter - (y - iy),
    ];
  };
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++) {
      const [px, py] = point(i, j);
      const d = px * px + py * py;
      if (d < best) [best, bx, by, bi, bj] = [d, px, py, i, j];
    }
  let edge = 9;
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++) {
      if (i === bi && j === bj) continue;
      const [px, py] = point(i, j);
      const [ex, ey] = [px - bx, py - by];
      const len = Math.hypot(ex, ey);
      if (len < 1e-6) continue;
      edge = Math.min(edge, ((px + bx) / 2) * (ex / len) + ((py + by) / 2) * (ey / len));
    }
  return { edge, id: mod(iy + bj, m) * n + mod(ix + bi, n), dx: -bx, dy: -by };
}

/**
 * Courses, as masons lay them and as beds of rock lie: `rows` bands across the unit square, each of its own depth and cut
 * into its own few blocks (`few` to `many`) by joints that lean. `edge` is in bands; `dx`, `dy` from the block's middle.
 */
function courses(u: number, v: number, rows: number, few: number, many: number, seed: number): Cell {
  const y = v * rows;
  const line = (j: number) => j + (rand(mod(j, rows), 7, seed) - 0.5) * 0.52;
  let j = Math.floor(y);
  if (y < line(j)) j--;
  else if (y >= line(j + 1)) j++;
  const [y0, y1] = [line(j), line(j + 1)];
  const row = mod(j, rows);
  const count = few + Math.floor(rand(row, 1, seed) * (many - few + 1));
  const x = u * count + rand(row, 2, seed);
  const lean = (y - y0) / (y1 - y0) - 0.5;
  const joint = (i: number) => {
    const k = mod(i, count);
    return i + (rand(k, row + 31, seed) - 0.5) * 0.56 + lean * (rand(k, row + 57, seed) - 0.5) * 0.3;
  };
  let i = Math.floor(x);
  if (x < joint(i)) i--;
  else if (x >= joint(i + 1)) i++;
  const [x0, x1] = [joint(i), joint(i + 1)];
  const wide = rows / count;
  const ex = Math.min(x - x0, x1 - x) * wide;
  const ey = Math.min(y - y0, y1 - y);
  // Corners worn round.
  const round = 0.16;
  const edge = ex < round && ey < round ? round - Math.hypot(round - ex, round - ey) : Math.min(ex, ey);
  return {
    edge: Math.max(edge, 0),
    id: row * 64 + mod(i, count),
    dx: (x - (x0 + x1) / 2) * wide,
    dy: y - (y0 + y1) / 2,
  };
}

interface Texel {
  /** In metres. */
  height: number;
  colour: Vec3;
}

interface Surface {
  /** Only its colour is used. */
  flat?: boolean;
  name: string;
  /** The tile's side in metres (the shader repeats it at this size). */
  metres: number;
  at: (u: number, v: number) => Texel;
  /** How deep the hollows darken and how far the edges lighten. */
  shade: number;
  wear: number;
  crevice: Vec3;
  light: Vec3;
}

// The builders' road: worn slabs half sunk in ash, some split, each with its own tone, tilt and height.
const flagstone: Surface = {
  name: 'flagstone',
  metres: 6,
  shade: 1.15,
  wear: 0.85,
  crevice: hex(0x3a302d),
  light: hex(0xcdbfab),
  at(u, v) {
    const wu = u + (fbm(u, v, 10, 3, 4) - 0.5) * 0.03;
    const wv = v + (fbm(u, v, 10, 5, 4) - 0.5) * 0.03;
    const c = courses(wu, wv, 7, 4, 7, 11);
    const r = (k: number) => rand(c.id, k, 77);
    let edge = c.edge;
    // Some of the slabs are split across.
    if (r(1) < 0.42) {
      const turn = r(2) * Math.PI;
      const line =
        (c.dx * Math.cos(turn) + c.dy * Math.sin(turn) + (r(3) - 0.5) * 0.3) * 0.5 +
        (fbm(u, v, 24, 9, 2) - 0.5) * 0.12;
      edge = Math.min(edge, Math.abs(line) * 1.5 + 0.018);
    }
    const grain = fbm(u, v, 48, 21, 4);
    const broad = fbm(u, v, 8, 31, 4);
    const chip = smooth(0.52, 0.74, fbm(u, v, 30, 41, 3)) * smooth(0.2, 0.03, edge) * 0.06;
    // A few have sunk, the ash lying over them.
    const sunk = r(9) < 0.16 ? 0.62 + 0.3 * fbm(u, v, 20, 45, 3) : 0;
    const body = smooth(0.012 + chip, 0.075 + chip * 1.6, edge) * (1 - sunk);
    const tilt = c.dx * (r(4) - 0.5) * 0.05 + c.dy * (r(5) - 0.5) * 0.05;
    const pits = smooth(0.62, 0.8, fbm(u, v, 64, 51, 2)) * 0.008;
    const stone = 0.05 + r(6) * 0.03 + tilt + (grain - 0.5) * 0.012 + (broad - 0.5) * 0.02 - pits;
    const sand = 0.012 + (fbm(u, v, 40, 61, 3) - 0.5) * 0.012;
    const height = lerp(sand, stone, body);
    const tone = 0.82 + r(7) * 0.3 + (broad - 0.5) * 0.32 + (grain - 0.5) * 0.16;
    const warm = lerp3(hex(0x8d8175), hex(0x857c7c), r(8));
    const moss = smooth(0.55, 0.78, fbm(u, v, 9, 71, 4)) * 0.38 * smooth(0.3, 0.05, edge);
    let colour = warm.map((k) => k * tone) as Vec3;
    colour = lerp3(colour, hex(0x62644a), moss);
    const ash = hex(0x574b46).map((k) => k * (0.85 + grain * 0.3)) as Vec3;
    return { height, colour: lerp3(ash, colour, body) };
  },
};

// The ash: wind ripples, trodden lumps, pebbles and, in places, the dry crust cracked.
const ash: Surface = {
  name: 'ash',
  metres: 7,
  shade: 0.95,
  wear: 0.55,
  crevice: hex(0x342a28),
  light: hex(0x93857a),
  at(u, v) {
    const broad = fbm(u, v, 5, 101, 5);
    const fine = fbm(u, v, 40, 111, 4);
    const bend = fbm(u, v, 4, 121, 3) * 2.2;
    const ripple = Math.sin((u * 14 + v * 9 + bend) * Math.PI * 2) * 0.5 + 0.5;
    const windy = smooth(0.44, 0.66, fbm(u, v, 3, 131, 3));
    const c = cells(
      u + (fbm(u, v, 20, 141, 2) - 0.5) * 0.03,
      v + (fbm(u, v, 20, 143, 2) - 0.5) * 0.03,
      11,
      11,
      0.95,
      151,
    );
    const crusty = smooth(0.56, 0.7, fbm(u, v, 4, 161, 3)) * (1 - windy);
    const crack = (1 - smooth(0.004, 0.055, c.edge)) * crusty;
    // Pebbles in drifts of their own: broken shapes, most no more than grit, a few worth a shadow.
    const p = cells(
      u + (fbm(u, v, 90, 173, 2) - 0.5) * 0.016,
      v + (fbm(u, v, 90, 175, 2) - 0.5) * 0.016,
      52,
      52,
      0.95,
      171,
    );
    const gathered = smooth(0.48, 0.7, fbm(u, v, 7, 177, 4));
    const has = rand(p.id, 1, 181) < gathered * 0.5 ? 1 : 0;
    const big = 0.12 + rand(p.id, 2, 181) ** 3 * 0.36;
    const turn = rand(p.id, 5, 181) * Math.PI;
    const long = p.dx * Math.cos(turn) + p.dy * Math.sin(turn);
    const across = (p.dy * Math.cos(turn) - p.dx * Math.sin(turn)) * 1.5;
    const facet = Math.max(Math.abs(long), Math.abs(across), (Math.abs(long) + Math.abs(across)) * 0.72);
    const pebble = has * smooth(big, big * 0.45, facet);
    const height =
      broad * 0.05 +
      fine * 0.014 +
      ripple * windy * 0.01 -
      crack * 0.022 +
      (rand(c.id, 3, 151) - 0.5) * 0.008 * crusty +
      pebble * big * 0.06;
    const tone = 0.84 + (broad - 0.5) * 0.5 + (fine - 0.5) * 0.24 + ripple * windy * 0.06;
    let colour = lerp3(hex(0x63564f), hex(0x6d5f58), fbm(u, v, 6, 191, 3)).map((k) => k * tone) as Vec3;
    colour = lerp3(colour, hex(0x31282a), crack * 0.75);
    colour = lerp3(
      colour,
      lerp3(hex(0x5d534e), hex(0x7c7169), rand(p.id, 4, 181)),
      smooth(0.1, 0.5, pebble) * 0.7,
    );
    return { height, colour };
  },
};

// The cliffs: beds of rock lying on one another, some standing out and some worn back, each broken into blocks by
// fractures that lean, its face split into planes as weather leaves it.
const rock: Surface = {
  name: 'rock',
  flat: true,
  metres: 5,
  shade: 1.1,
  wear: 1.1,
  crevice: hex(0x2c2425),
  light: hex(0xa99a8b),
  at(u, v) {
    const roll = (fbm(u, v, 3, 201, 3) - 0.5) * 0.16;
    const wu = u + (fbm(u, v, 7, 203, 5) - 0.5) * 0.09;
    const wv = v + roll + (fbm(u, v, 14, 205, 4) - 0.5) * 0.035;
    const a = courses(wu, wv, 6, 2, 4, 211);
    const b = courses(wu + 0.031, wv + 0.017, 17, 4, 9, 221);
    const row = Math.floor(a.id / 64);
    const out = rand(row, 9, 213);
    const plane = (c: Cell, s: number, k: number) =>
      c.dx * (rand(c.id, 1, s) - 0.5) * k + c.dy * (rand(c.id, 2, s) - 0.5) * k + rand(c.id, 3, s) * k * 0.4;
    // Split faces: folds of the noise, sharp where they turn.
    const split = Math.abs(fbm(u, v, 9, 231, 4, 5) - 0.5) * 2;
    const fine = fbm(u, v, 36, 241, 4);
    const grain = fbm(u, v, 20, 245, 3, 70);
    // Some joints are open, most are only a line.
    const open = 0.25 + 0.75 * smooth(0.45, 0.65, fbm(u, v, 5, 247, 3));
    const height =
      out * 0.11 +
      plane(a, 213, 0.13) +
      plane(b, 223, 0.05) +
      smooth(0, 0.1, a.edge) * 0.075 * open +
      smooth(0, 0.12, b.edge) * 0.018 * open +
      smooth(0, 0.22, split) * 0.035 +
      (fine - 0.5) * 0.024 +
      (grain - 0.5) * 0.02;
    const tone =
      0.8 +
      rand(row, 4, 213) * 0.22 +
      rand(a.id, 4, 213) * 0.1 +
      rand(b.id, 4, 223) * 0.1 +
      (fine - 0.5) * 0.24 +
      (grain - 0.5) * 0.14;
    let colour = lerp3(hex(0x6c6059), hex(0x746c6b), rand(row, 5, 213)).map((k) => k * tone) as Vec3;
    colour = lerp3(colour, hex(0x7b6656), smooth(0.55, 0.8, fbm(u, v, 5, 251, 4, 9)) * 0.35);
    return { height, colour };
  },
};

/** A separable box blur that wraps, run three times (near a Gaussian). */
function blur(src: Float32Array, radius: number): Float32Array {
  let from = src;
  for (let pass = 0; pass < 3; pass++)
    for (const dx of [1, 0]) {
      const to = new Float32Array(from.length);
      for (let line = 0; line < SIZE; line++) {
        const at = (k: number) => {
          const t = mod(k, SIZE);
          return dx ? line * SIZE + t : t * SIZE + line;
        };
        let sum = 0;
        for (let k = -radius; k <= radius; k++) sum += from[at(k)] as number;
        for (let k = 0; k < SIZE; k++) {
          to[at(k)] = sum / (2 * radius + 1);
          sum += (from[at(k + radius + 1)] as number) - (from[at(k - radius)] as number);
        }
      }
      from = to;
    }
  return from;
}

async function bake(surface: Surface): Promise<string> {
  const height = new Float32Array(SIZE * SIZE);
  const colour = new Float32Array(SIZE * SIZE * 3);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const t = surface.at((x + 0.5) / SIZE, (y + 0.5) / SIZE);
      height[y * SIZE + x] = t.height;
      colour.set(t.colour, (y * SIZE + x) * 3);
    }
  const near = blur(height, Math.max(1, Math.round((3 * SIZE) / 1024)));
  const wide = blur(height, Math.max(2, Math.round((14 * SIZE) / 1024)));
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const h of height) [lo, hi] = [Math.min(lo, h), Math.max(hi, h)];
  const texel = surface.metres / SIZE;
  const rgb = Buffer.alloc(SIZE * SIZE * 3);
  const nh = Buffer.alloc(SIZE * SIZE * 3);
  const at = (x: number, y: number) => height[mod(y, SIZE) * SIZE + mod(x, SIZE)] as number;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const h = height[i] as number;
      const gx = (at(x + 1, y) - at(x - 1, y)) / (2 * texel);
      const gy = (at(x, y + 1) - at(x, y - 1)) / (2 * texel);
      const len = Math.hypot(gx, gy, 1);
      nh[i * 3] = Math.round((0.5 - (gx / len) * 0.5) * 255);
      nh[i * 3 + 1] = Math.round((0.5 - (gy / len) * 0.5) * 255);
      nh[i * 3 + 2] = Math.round(((h - lo) / (hi - lo)) * 255);
      // Hollows darken toward a cool brown, edges catch the light: a painter's hand, kept mild under the real light.
      const hollow = clamp(
        ((wide[i] as number) - h) * 16 * surface.shade + ((near[i] as number) - h) * 34 * surface.shade,
      );
      const edge = clamp((h - (near[i] as number)) * 60 * surface.wear);
      let c: Vec3 = [colour[i * 3] as number, colour[i * 3 + 1] as number, colour[i * 3 + 2] as number];
      c = lerp3(c, surface.crevice, hollow * 0.8);
      c = lerp3(c, surface.light, edge * 0.5);
      for (let k = 0; k < 3; k++) rgb[i * 3 + k] = Math.round(clamp(c[k] as number) * 255);
    }
  const raw = { width: SIZE, height: SIZE, channels: 3 } as const;
  const a = await sharp(rgb, { raw })
    .webp({ quality: 82, effort: 6 })
    .toFile(join(OUT, `${surface.name}.webp`));
  // The walls wear the cliffs' own face (cliff-face.ts): of the rock only the colour is read, on bare tops.
  if (surface.flat) return `${surface.name}: colour ${Math.round(a.size / 1024)} kB`;
  const b = await sharp(nh, { raw })
    .webp({ quality: 86, effort: 6, smartSubsample: true })
    .toFile(join(OUT, `${surface.name}_nh.webp`));
  return `${surface.name}: colour ${Math.round(a.size / 1024)} kB, normal and height ${Math.round(b.size / 1024)} kB`;
}

/** Four seamless noises in one small file: broad stains, soft clouds, streaks along x (the wind), fine grain. */
async function bakeNoise(): Promise<string> {
  const n = 256;
  const out = Buffer.alloc(n * n * 3);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [u, v] = [(x + 0.5) / n, (y + 0.5) / n];
      const stain = smooth(0.25, 0.75, fbm(u, v, 5, 301, 5));
      const cloud = smooth(0.3, 0.7, fbm(u, v, 3, 311, 4));
      const wind = smooth(
        0.28,
        0.78,
        fbm(u + (fbm(u, v, 4, 321, 3) - 0.5) * 0.12, v + (fbm(u, v, 4, 323, 3) - 0.5) * 0.08, 3, 331, 4, 14),
      );
      out[(y * n + x) * 3] = Math.round(stain * 255);
      out[(y * n + x) * 3 + 1] = Math.round(cloud * 255);
      out[(y * n + x) * 3 + 2] = Math.round(wind * 255);
    }
  const f = await sharp(out, { raw: { width: n, height: n, channels: 3 } })
    .webp({ quality: 90, smartSubsample: true })
    .toFile(join(OUT, 'noise.webp'));
  return `noise: ${Math.round(f.size / 1024)} kB`;
}

const SURFACES: Record<string, () => Promise<string>> = {
  flagstone: () => bake(flagstone),
  ash: () => bake(ash),
  rock: () => bake(rock),
  noise: bakeNoise,
};

mkdirSync(OUT, { recursive: true });
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--'));
for (const name of asked.length ? asked : Object.keys(SURFACES)) {
  const make = SURFACES[name];
  if (!make) throw new Error(`no ground texture '${name}': ${Object.keys(SURFACES).join(', ')}`);
  console.log(await make());
}
