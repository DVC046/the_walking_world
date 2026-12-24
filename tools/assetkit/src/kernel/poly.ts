// The modelling mesh (docs/systems/assets.md#the-kernel): positions and polygon faces, counter-clockwise
// seen from outside. Primitives make one, the transforms below shape it in place, `toMesh` triangulates
// it with flat normals for export. Ported from underkeep's kit (itself from Verdant Crown's).
import type { Rng } from '@ww/shared';
import { add, cross, dot, normalize, rotate, sub, type Vec3 } from './vec';

export type Axis = 0 | 1 | 2;
const AXIS_OF = { x: 0, y: 1, z: 2 } as const;
export type AxisName = keyof typeof AXIS_OF;

export class PolyMesh {
  positions: Vec3[];
  faces: number[][];

  constructor(positions: Vec3[] = [], faces: number[][] = []) {
    this.positions = positions;
    this.faces = faces;
  }

  clone(): PolyMesh {
    return new PolyMesh(
      this.positions.map((p) => [p[0], p[1], p[2]] as Vec3),
      this.faces.map((f) => f.slice()),
    );
  }

  /** Applies `fn` to every position, in place; returns this. */
  map(fn: (p: Vec3, index: number) => Vec3): this {
    this.positions = this.positions.map(fn);
    return this;
  }

  translate(offset: Vec3): this {
    return this.map((p) => add(p, offset));
  }

  /** Scales about the origin; a negative product turns the faces so they still face out. */
  scale(s: number | Vec3): this {
    const k: Vec3 = typeof s === 'number' ? [s, s, s] : s;
    this.map((p) => [p[0] * k[0], p[1] * k[1], p[2] * k[2]]);
    if (k[0] * k[1] * k[2] < 0) this.faces = this.faces.map((f) => f.slice().reverse());
    return this;
  }

  /** Yaw about +Y, then pitch about +X, then roll about +Z, in radians (deterministic math). */
  rotate(yaw = 0, pitch = 0, roll = 0): this {
    return this.map((p) => rotate(p, yaw, pitch, roll));
  }

  /** Reflects through the plane across `axis` at 0 (x: left ↔ right), faces kept outward. */
  mirror(axis: AxisName = 'x'): this {
    const k: Vec3 = [1, 1, 1];
    k[AXIS_OF[axis]] = -1;
    return this.scale(k);
  }

  /** Adds a reflected copy of itself: model one side, get both (a symmetric body). */
  symmetric(axis: AxisName = 'x'): this {
    return this.merge(this.clone().mirror(axis));
  }

  /** Adds another mesh's geometry (welding is separate). */
  merge(other: PolyMesh): this {
    const base = this.positions.length;
    for (const p of other.positions) this.positions.push([p[0], p[1], p[2]]);
    for (const f of other.faces) this.faces.push(f.map((i) => i + base));
    return this;
  }

  /**
   * Moves every vertex by up to `amount` metres per axis, drawn in order from `rng` (pass a named
   * fork: `rng.fork('rubble')`). Welded vertices move together, so the surface stays closed: worn
   * stone, a crooked plank. A Vec3 amount limits each axis on its own.
   */
  jitter(rng: Rng, amount: number | Vec3): this {
    const a: Vec3 = typeof amount === 'number' ? [amount, amount, amount] : amount;
    return this.map((p) => [
      p[0] + rng.range(-a[0], a[0]),
      p[1] + rng.range(-a[1], a[1]),
      p[2] + rng.range(-a[2], a[2]),
    ]);
  }

  /** Merges vertices closer than `epsilon` and drops faces that collapse. Order-stable. */
  weld(epsilon = 1e-5): this {
    const inv = 1 / epsilon;
    const keyOf = (p: Vec3) =>
      `${Math.round(p[0] * inv)},${Math.round(p[1] * inv)},${Math.round(p[2] * inv)}`;
    const seen = new Map<string, number>();
    const remap: number[] = [];
    const positions: Vec3[] = [];
    for (const p of this.positions) {
      const key = keyOf(p);
      let index = seen.get(key);
      if (index === undefined) {
        index = positions.length;
        seen.set(key, index);
        positions.push(p);
      }
      remap.push(index);
    }
    this.positions = positions;
    this.faces = this.faces
      .map((f) => f.map((i) => remap[i] as number).filter((v, k, arr) => v !== arr[(k + 1) % arr.length]))
      .filter((f) => f.length >= 3);
    return this;
  }

  /** The face's normal by Newell's method (robust for slightly bent quads). */
  faceNormal(face: number[]): Vec3 {
    let n: Vec3 = [0, 0, 0];
    for (let i = 0; i < face.length; i++) {
      const a = this.positions[face[i] as number] as Vec3;
      const b = this.positions[face[(i + 1) % face.length] as number] as Vec3;
      n = add(n, [
        (a[1] - b[1]) * (a[2] + b[2]),
        (a[2] - b[2]) * (a[0] + b[0]),
        (a[0] - b[0]) * (a[1] + b[1]),
      ]);
    }
    return normalize(n);
  }

  faceCenter(face: number[]): Vec3 {
    let c: Vec3 = [0, 0, 0];
    for (const i of face) c = add(c, this.positions[i] as Vec3);
    return [c[0] / face.length, c[1] / face.length, c[2] / face.length];
  }

  /** The axis-aligned bounds. */
  bounds(): { min: Vec3; max: Vec3 } {
    const min: Vec3 = [Infinity, Infinity, Infinity];
    const max: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (const p of this.positions) {
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k] as number, p[k] as number);
        max[k] = Math.max(max[k] as number, p[k] as number);
      }
    }
    return { min, max };
  }

  /** Enclosed volume (positive when faces wind outward); meaningful for closed meshes. */
  volume(): number {
    let v = 0;
    for (const f of this.faces) {
      const a = this.positions[f[0] as number] as Vec3;
      for (let i = 1; i + 1 < f.length; i++) {
        const b = this.positions[f[i] as number] as Vec3;
        const c = this.positions[f[i + 1] as number] as Vec3;
        v += dot(a, cross(b, c)) / 6;
      }
    }
    return v;
  }

  /** Closed and consistently oriented: every directed edge appears once and its reverse once. */
  isWatertight(): boolean {
    const edges = new Map<string, number>();
    for (const f of this.faces) {
      for (let i = 0; i < f.length; i++) {
        const key = `${f[i]}>${f[(i + 1) % f.length]}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    for (const [key, count] of edges) {
      if (count !== 1) return false;
      const [a, b] = key.split('>');
      if (edges.get(`${b}>${a}`) !== 1) return false;
    }
    return edges.size > 0;
  }

  /** Every face's normal points away from `center` (true for convex primitives). */
  facesPointAwayFrom(center: Vec3): boolean {
    return this.faces.every((f) => dot(this.faceNormal(f), sub(this.faceCenter(f), center)) > 0);
  }

  /** Rests the mesh on the floor: its lowest point moves to y = 0 (the contract's origin). */
  ground(): this {
    const minY = this.bounds().min[1];
    return Number.isFinite(minY) ? this.translate([0, -minY, 0]) : this;
  }

  /** Triangles after triangulating every face. */
  get triangleCount(): number {
    return this.faces.reduce((n, f) => n + f.length - 2, 0);
  }
}

/** One mesh from several (copies; the inputs are left as they are). */
export function merge(...meshes: PolyMesh[]): PolyMesh {
  const out = new PolyMesh();
  for (const m of meshes) out.merge(m);
  return out;
}
