import { describe, expect, it } from 'vitest';
import { simplifyTogether, wholePieces } from './carve';
import { warpPoints } from './rework';
import { distanceField, type Grid, gridAbout, surfaceNets, surfaceOf } from './solid';

/** A grid over ±1.2 m and the field of a shape on it. */
function shape(h: number, f: (x: number, y: number, z: number) => number): { g: Grid; field: Float32Array } {
  const g = gridAbout(Float32Array.of(-1.2, -1.2, -1.2, 1.2, 1.2, 1.2), h);
  const [nx, ny, nz] = g.n;
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        field[(k * ny + j) * nx + i] = f(g.min[0] + i * h, g.min[1] + j * h, g.min[2] + k * h);
  return { g, field };
}
const ball = (x: number, y: number, z: number, r = 1) => Math.hypot(x, y, z) - r;
const edges = (I: Uint32Array) => {
  const seen = new Map<string, number>();
  for (let t = 0; t < I.length; t += 3)
    for (let c = 0; c < 3; c++) {
      const [a, b] = [I[t + c] as number, I[t + ((c + 1) % 3)] as number];
      const key = `${Math.min(a, b)}/${Math.max(a, b)}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  return [...seen.values()];
};

describe('a draft carved', () => {
  it('draws a closed surface where the field says', () => {
    const { g, field } = shape(0.1, ball);
    const { positions, indices } = surfaceNets(field, g);
    expect(edges(indices).every((n) => n === 2)).toBe(true);
    for (let v = 0; v < positions.length; v += 3)
      expect(
        Math.abs(ball(positions[v] as number, positions[v + 1] as number, positions[v + 2] as number)),
      ).toBeLessThan(0.05);
  });

  it('finds the inside of a draft through a hole in it', () => {
    const { g, field } = shape(0.1, ball);
    const whole = surfaceNets(field, g);
    // One triangle short: the flood from outside must not run in.
    const s = surfaceOf(whole.positions, whole.indices.slice(3));
    const found = distanceField(s, g, 0.3).field;
    const middle = [0, 1, 2].map((k) => Math.round((0 - (g.min[k] as number)) / g.h)) as [
      number,
      number,
      number,
    ];
    expect(found[(middle[2] * g.n[1] + middle[1]) * g.n[0] + middle[0]]).toBeLessThan(0);
    expect(found[0]).toBeGreaterThan(0);
  });

  it('drops hollows shut inside the stone, and crumbs', () => {
    const { g, field } = shape(0.05, (x, y, z) =>
      Math.min(Math.max(ball(x, y, z, 0.8), -ball(x, y, z, 0.4)), ball(x - 1.05, y, z, 0.1)),
    );
    const { mesh, dropped } = wholePieces(surfaceNets(field, g), 0.05);
    expect(dropped.pieces).toBe(2);
    for (const v of mesh.indices)
      expect(Math.hypot(...[0, 1, 2].map((k) => mesh.positions[v * 3 + k] as number))).toBeGreaterThan(0.7);
  });

  it('simplifies two parts that share a cut as if each stood alone', async () => {
    const half = (s: number) => {
      const { g, field } = shape(0.05, (x, y, z) => Math.max(ball(x, y, z), s * x - 1e-4));
      return surfaceNets(field, g);
    };
    const { low, kept, error } = await simplifyTogether([half(1), half(-1)], 400);
    expect(low).toHaveLength(2);
    expect(kept).toBeLessThanOrEqual(400);
    expect(error).toBeLessThan(0.02);
  });

  it('is warped axis by axis, straight between the places given', () => {
    const P = Float32Array.of(0, 0, 0, 5, 1, 1, 10, 2, 2);
    const plain = [
      [0, 0],
      [1, 1],
    ] as const;
    warpPoints(P, {
      x: [
        [0, -8],
        [0.5, 4],
        [1, 8],
      ],
      y: plain,
      z: plain,
    });
    expect([...P]).toEqual([-8, 0, 0, 4, 0.5, 0.5, 8, 1, 1]);
  });
});
