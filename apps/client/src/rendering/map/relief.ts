// The ground as one sculpted surface (docs/systems/terrain.md): the map's cells read as a height field, in chunks of
// `CHUNK` m. Open ground is flat where the simulation walks (never above `GROUND_TOP`, under every ring and warning drawn
// on it); a mass of cliff cells rises in broken beds that lean back from its edge, so a wall shows ledges and catches the
// light, and its top rolls. Rounded and warped by noises of the map's own name, never past a cell's edge by more than
// `OUT` m, so what blocks is what stands. Each vertex carries what the material reads (`Terrain.tsx`): how much road, how
// deep into the rock, how much drift, how shut in. No three here.
import { Rng } from '@ww/shared';
import { FLOOR } from '@ww/worldgen';
import type { GroundMap } from './pieces';

/** A chunk's side in m, and its vertices per m. */
export const CHUNK = 12;
export const DENSITY = 4;
/** The highest open ground stands, in m: the marks drawn on the ground lie above it (effects, from 0.05). */
export const GROUND_TOP = 0.035;
/** How far a wall's foot may stand out of its cells, in m: less than the Wayfarer's radius. */
export const OUT = 0.25;
/** Past this depth a cliff is a plateau: distances are not measured further. */
const DEEP = 3;

export interface Chunk {
  /** Its south-west corner. */
  readonly x: number;
  readonly z: number;
  readonly position: Float32Array;
  readonly normal: Float32Array;
  /** Per vertex: road 0–1; into the cliff in m (negative outside it, from −`DEEP`); drift 0–1; open to the sky 0–1. */
  readonly surf: Float32Array;
  readonly index: Uint16Array;
  /** Its highest point, in m. */
  readonly top: number;
}

/** Smooth noise on the plane, 0 to 1, from a table of its own. */
function makeNoise(rng: Rng): (x: number, z: number) => number {
  const table = Float32Array.from({ length: 4096 }, () => rng.range(0, 1));
  const at = (i: number, j: number) => table[((i & 63) << 6) | (j & 63)] as number;
  return (x, z) => {
    const [i, j] = [Math.floor(x), Math.floor(z)];
    const [fx, fz] = [x - i, z - j];
    const [sx, sz] = [fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)];
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx;
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
    return a + (b - a) * sz;
  };
}

const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class Relief {
  private readonly map: GroundMap;
  private readonly broad: (x: number, z: number) => number;
  private readonly fine: (x: number, z: number) => number;

  constructor(map: GroundMap) {
    this.map = map;
    const rng = new Rng(`relief/${map.id}`);
    this.broad = makeNoise(rng.fork('broad'));
    this.fine = makeNoise(rng.fork('fine'));
  }

  private floor(x: number, z: number): number {
    const { width, height, cells } = this.map;
    return x < 0 || z < 0 || x >= width || z >= height ? FLOOR.cliff : (cells[z * width + x] as number);
  }

  /** How deep in the cliff (positive) or how far from it (negative) a point lies, in m, to the cells' own edges. */
  private depth(x: number, z: number): number {
    const [cx, cz] = [Math.floor(x), Math.floor(z)];
    const inside = this.floor(cx, cz) === FLOOR.cliff;
    let best = DEEP * DEEP;
    for (let j = -DEEP; j <= DEEP; j++)
      for (let i = -DEEP; i <= DEEP; i++) {
        if ((this.floor(cx + i, cz + j) === FLOOR.cliff) === inside) continue;
        const dx = Math.max(cx + i - x, 0, x - (cx + i + 1));
        const dz = Math.max(cz + j - z, 0, z - (cz + j + 1));
        best = Math.min(best, dx * dx + dz * dz);
      }
    return inside ? Math.sqrt(best) : -Math.sqrt(best);
  }

  /** The cliff's height `d` m in from its foot: three beds, each leaning back to a ledge, then the rolling top. */
  private cliff(d: number, x: number, z: number): number {
    const b = this.broad(x * 0.23 + 7.1, z * 0.23);
    const c = this.broad(x * 0.31, z * 0.31 + 40.3);
    const first = 0.75 + b * 0.75;
    const second = first + 0.55 + c * 0.6;
    const top = 2.75 + this.broad(x * 0.12 + 90, z * 0.12) * 0.75;
    const ledge1 = 0.2 + c * 0.34;
    const ledge2 = ledge1 + 0.3 + b * 0.36;
    let h = first * ease(0, 0.24, d);
    h += (second - first) * ease(ledge1, ledge1 + 0.22, d);
    h += (top - second) * ease(ledge2, ledge2 + 0.26, d);
    // Ledges slope a little and crumble; the top rolls.
    h += Math.min(d, 1) * 0.12 * (this.fine(x * 1.7, z * 1.7) - 0.3);
    h += ease(0.8, 2.4, d) * (this.fine(x * 0.55, z * 0.55 + 11) - 0.5) * 0.5;
    return h;
  }

  /** How high the ground stands at a point well inside a cliff, in m: where a stone on its top lies. */
  topAt(x: number, z: number): number {
    return this.cliff(Math.max(0, this.depth(x, z)), x, z);
  }

  /** The chunk `i`, `k` (its corner at `i`, `k` times `CHUNK`; beyond the map all is cliff, so any will do). */
  chunk(i: number, k: number): Chunk {
    const x0 = i * CHUNK;
    const z0 = k * CHUNK;
    const n = CHUNK * DENSITY;
    // Two rows beyond each side: the depths are blurred over one, the normals read the next.
    const pad = 2;
    const side = n + 1 + 2 * pad;
    const at = (a: number, b: number) => (b + pad) * side + a + pad;
    const raw = new Float32Array(side * side);
    for (let b = -pad; b <= n + pad; b++)
      for (let a = -pad; a <= n + pad; a++) raw[at(a, b)] = this.depth(x0 + a / DENSITY, z0 + b / DENSITY);
    const deep = new Float32Array(side * side);
    const height = new Float32Array(side * side);
    for (let b = 1 - pad; b <= n + pad - 1; b++)
      for (let a = 1 - pad; a <= n + pad - 1; a++) {
        let sum = 0;
        for (let j = -1; j <= 1; j++)
          for (let m = -1; m <= 1; m++)
            sum += (raw[at(a + m, b + j)] as number) * (m === 0 ? 2 : 1) * (j === 0 ? 2 : 1);
        const x = x0 + a / DENSITY;
        const z = z0 + b / DENSITY;
        const warp =
          (this.fine(x * 0.9, z * 0.9) - 0.5) * 0.34 + (this.fine(x * 2.3 + 5, z * 2.3) - 0.5) * 0.16;
        // The foot stands at a depth of −OUT at most.
        const d = sum / 16 + warp * 0.9 - 0.02;
        deep[at(a, b)] = d;
        const flat = GROUND_TOP - 0.05 * this.fine(x * 0.8 + 3, z * 0.8);
        height[at(a, b)] = d <= 0 ? flat : Math.max(flat, this.cliff(d, x, z));
      }

    const count = (n + 1) * (n + 1);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const surf = new Float32Array(count * 4);
    let top = 0;
    let v = 0;
    for (let b = 0; b <= n; b++)
      for (let a = 0; a <= n; a++, v++) {
        const x = x0 + a / DENSITY;
        const z = z0 + b / DENSITY;
        const y = height[at(a, b)] as number;
        top = Math.max(top, y);
        position.set([x, y, z], v * 3);
        const gx = ((height[at(a + 1, b)] as number) - (height[at(a - 1, b)] as number)) * (DENSITY / 2);
        const gz = ((height[at(a, b + 1)] as number) - (height[at(a, b - 1)] as number)) * (DENSITY / 2);
        const len = Math.hypot(gx, 1, gz);
        normal.set([-gx / len, 1 / len, -gz / len], v * 3);
        const d = deep[at(a, b)] as number;
        surf[v * 4] = this.share(x, z, FLOOR.road);
        surf[v * 4 + 1] = d;
        surf[v * 4 + 2] = this.share(x, z, FLOOR.drift);
        // Shut in at a wall's foot, opening over 1.6 m; a wall is darker low than high.
        surf[v * 4 + 3] = d < 0 ? 0.42 + 0.58 * ease(0, 1.6, -d) : 0.5 + 0.5 * ease(0.1, 2.4, y);
      }
    const index = new Uint16Array(n * n * 6);
    let o = 0;
    for (let b = 0; b < n; b++)
      for (let a = 0; a < n; a++) {
        const p = b * (n + 1) + a;
        const [p10, p01, p11] = [p + 1, p + n + 1, p + n + 2];
        // The diagonal that bends less, so a ridge runs along an edge and not across it.
        const h = (q: number) => position[q * 3 + 1] as number;
        if (Math.abs(h(p) - h(p11)) < Math.abs(h(p10) - h(p01))) index.set([p, p01, p11, p, p11, p10], o);
        else index.set([p, p01, p10, p10, p01, p11], o);
        o += 6;
      }
    return { x: x0, z: z0, position, normal, surf, index, top };
  }

  /** How much of the ground round a point (over 1 m) is `kind`, 0 to 1: the road's and the drifts' soft edges. */
  private share(x: number, z: number, kind: number): number {
    const [fx, fz] = [x - 0.5, z - 0.5];
    const [i, j] = [Math.floor(fx), Math.floor(fz)];
    const [tx, tz] = [fx - i, fz - j];
    const is = (a: number, b: number) => (this.floor(a, b) === kind ? 1 : 0);
    return (
      (is(i, j) * (1 - tx) + is(i + 1, j) * tx) * (1 - tz) +
      (is(i, j + 1) * (1 - tx) + is(i + 1, j + 1) * tx) * tz
    );
  }
}
