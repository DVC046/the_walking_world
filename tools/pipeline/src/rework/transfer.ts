// A skinned draft's weights carried onto another draft of the same model (card M5.B5): an AI rig may rebuild the mesh
// it rigs into one a phone's budget cannot be simplified to (the Stalker's: torn into thousands of borders), while the
// draft it rigged is clean. Each vertex of the clean one takes the bones of the nearest vertex of the rigged one, the
// two fitted box to box (the rig may move and scale the model); the bones' places come along the same way.
import type { Vec3 } from '@ww/assetkit';
import { type Draft, INFLUENCES } from './draft';
import { boundsOf } from './mesh';

/** `draft` (static) skinned like `rigged`: its bones, its influences and each vertex's strongest bone. */
export function transferSkin(draft: Draft, rigged: Draft): Draft {
  if (!rigged.influences || !rigged.soup.bone) throw new Error('the skin draft has no skin');
  const to = boundsOf(draft.soup.positions);
  const from = boundsOf(rigged.soup.positions);
  // A point of the rigged draft's space in the draft's, box to box.
  const map = (p: Vec3): Vec3 =>
    [0, 1, 2].map((k) => {
      const span = (from.max[k] as number) - (from.min[k] as number) || 1;
      const t = ((p[k] as number) - (from.min[k] as number)) / span;
      return (to.min[k] as number) + t * ((to.max[k] as number) - (to.min[k] as number));
    }) as Vec3;
  const R = rigged.soup.positions;
  const n = R.length / 3;
  const points = new Float32Array(R.length);
  for (let v = 0; v < n; v++)
    points.set(map([R[v * 3] as number, R[v * 3 + 1] as number, R[v * 3 + 2] as number]), v * 3);

  // A grid of about 64 points a cell.
  const size = Math.max(...[0, 1, 2].map((k) => (to.max[k] as number) - (to.min[k] as number)));
  const cells = Math.max(1, Math.round(Math.cbrt(n / 64) * 2));
  const cell = size / cells || 1;
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const cellOf = (p: number, k: number) => Math.floor((p - (to.min[k] as number)) / cell);
  const grid = new Map<string, number[]>();
  for (let v = 0; v < n; v++) {
    const k = key(
      cellOf(points[v * 3] as number, 0),
      cellOf(points[v * 3 + 1] as number, 1),
      cellOf(points[v * 3 + 2] as number, 2),
    );
    const list = grid.get(k);
    if (list) list.push(v);
    else grid.set(k, [v]);
  }
  const nearest = (x: number, y: number, z: number): number => {
    const [cx, cy, cz] = [cellOf(x, 0), cellOf(y, 1), cellOf(z, 2)];
    let best = -1;
    let bestD = Infinity;
    for (let ring = 0; ring <= cells && (best < 0 || (ring - 1) * cell < Math.sqrt(bestD)); ring++)
      for (let i = cx - ring; i <= cx + ring; i++)
        for (let j = cy - ring; j <= cy + ring; j++)
          for (let k = cz - ring; k <= cz + ring; k++) {
            if (Math.max(Math.abs(i - cx), Math.abs(j - cy), Math.abs(k - cz)) !== ring) continue;
            for (const v of grid.get(key(i, j, k)) ?? []) {
              const d =
                ((points[v * 3] as number) - x) ** 2 +
                ((points[v * 3 + 1] as number) - y) ** 2 +
                ((points[v * 3 + 2] as number) - z) ** 2;
              if (d < bestD) [best, bestD] = [v, d];
            }
          }
    return best;
  };

  const P = draft.soup.positions;
  const count = P.length / 3;
  const bone = new Int32Array(count);
  const joints = new Int32Array(count * INFLUENCES);
  const weights = new Float32Array(count * INFLUENCES);
  for (let v = 0; v < count; v++) {
    const at = nearest(P[v * 3] as number, P[v * 3 + 1] as number, P[v * 3 + 2] as number);
    bone[v] = rigged.soup.bone[at] as number;
    joints.set(rigged.influences.joints.subarray(at * INFLUENCES, (at + 1) * INFLUENCES), v * INFLUENCES);
    weights.set(rigged.influences.weights.subarray(at * INFLUENCES, (at + 1) * INFLUENCES), v * INFLUENCES);
  }
  return {
    ...draft,
    soup: { ...draft.soup, bone },
    bones: rigged.bones.map((b) => ({ ...b, at: map(b.at) })),
    influences: { joints, weights },
  };
}
