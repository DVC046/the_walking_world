// Helpers the Ashen ground kit shares (docs/game/compendium/ashen-marches.md): a slab whose top is a grid of
// heights, so that the inside of a tile can be bumped while its edges stay where its neighbours' are (one
// module of tiles has no gaps, terrain/module.test.ts), and a square frustum for strata and stones.
import { cylinder, PolyMesh, type Vec3 } from '@ww/assetkit';
import { dsin } from '@ww/shared';

const SQRT_HALF = dsin(Math.PI / 4);

/** The side of a tile (a map cell is 1 m: ASSET_CONTRACT). */
export const TILE = 1;
/** Where the ground's surface is above a tile's origin, at its edges: the client sets the tiles this much lower. */
export const SURFACE = 0.04;

/**
 * A closed slab `TILE` square standing on y = 0, its top a grid of `divisions`² cells whose corners
 * stand at `heightAt(x, z, onEdge)`. Each top cell is two triangles (a bent quad would get one normal),
 * each side one flat polygon through every point of its edge, so the slab stays watertight.
 */
export function heightTile(
  divisions: number,
  heightAt: (x: number, z: number, onEdge: boolean) => number,
): PolyMesh {
  const n = divisions;
  const half = TILE / 2;
  const step = TILE / n;
  const positions: Vec3[] = [];
  const at = (i: number, j: number) => j * (n + 1) + i;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = -half + i * step;
      const z = -half + j * step;
      positions.push([x, heightAt(x, z, i === 0 || j === 0 || i === n || j === n), z]);
    }
  const b = positions.length;
  positions.push([-half, 0, -half], [half, 0, -half], [-half, 0, half], [half, 0, half]);
  const [b00, b10, b01, b11] = [b, b + 1, b + 2, b + 3];
  const faces: number[][] = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [p00, p10, p01, p11] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
      // Alternate the diagonal, so the bumps do not all lean one way.
      if ((i + j) % 2 === 0) faces.push([p00, p01, p10], [p10, p01, p11]);
      else faces.push([p00, p01, p11], [p00, p11, p10]);
    }
  const row = (j: number) => Array.from({ length: n + 1 }, (_, i) => at(i, j));
  const column = (i: number) => Array.from({ length: n + 1 }, (_, j) => at(i, j));
  faces.push([b00, b10, b11, b01]); // bottom
  faces.push([b00, ...row(0), b10]); // −z
  faces.push([b11, ...row(n).reverse(), b01]); // +z
  faces.push([b01, ...column(0).reverse(), b00]); // −x
  faces.push([b10, ...column(n), b11]); // +x
  return new PolyMesh(positions, faces);
}

/** A square frustum standing on y = 0: half-sides `bottom` and `top`, of `height`. */
export const frustum = (bottom: number, top: number, height: number) =>
  cylinder(bottom / SQRT_HALF, top / SQRT_HALF, height, 4).rotate(Math.PI / 4);
