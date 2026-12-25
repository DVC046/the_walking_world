// The spatial hash (docs/systems/hollow.md#the-spatial-hash): the Hollow by square buckets of `BUCKET` m, rebuilt
// when asked (a counting pass, no allocation after the first), so a body's neighbours are read from the buckets round
// it (`bucketRange`) and not from the whole table. Buckets and bodies are visited in index order: the result never depends on timing.
import type { HollowTable } from './table';

/** A bucket's side, in m (a cell's). */
export const BUCKET = 1;

export interface SpatialHash {
  readonly cols: number;
  readonly rows: number;
  /** The first body in each bucket, −1 for none; `next` chains the rest (higher slot first). */
  readonly head: Int32Array;
  readonly next: Int32Array;
  /**
   * The first and last column of each row holding a body (`cols` and −1 for none): a search narrows a row's columns to
   * them (`rowFrom`, `rowTo`), so it skips the empty buckets and visits the rest in the same order.
   */
  readonly rowFirst: Int32Array;
  readonly rowLast: Int32Array;
  /** The buckets filed at the last fill, so the next clears only those. */
  readonly filed: Int32Array;
  filedCount: number;
}

export function createSpatialHash(width: number, height: number, capacity: number): SpatialHash {
  const cols = Math.max(1, Math.ceil(width / BUCKET));
  const rows = Math.max(1, Math.ceil(height / BUCKET));
  return {
    cols,
    rows,
    head: new Int32Array(cols * rows).fill(-1),
    next: new Int32Array(capacity).fill(-1),
    rowFirst: new Int32Array(rows).fill(cols),
    rowLast: new Int32Array(rows).fill(-1),
    filed: new Int32Array(capacity),
    filedCount: 0,
  };
}

function bucketOf(grid: SpatialHash, x: number, z: number): number {
  const c = Math.min(Math.max(Math.floor(x / BUCKET), 0), grid.cols - 1);
  const r = Math.min(Math.max(Math.floor(z / BUCKET), 0), grid.rows - 1);
  return r * grid.cols + c;
}

/** Files every body in use by where it stands now. */
export function fillSpatialHash(grid: SpatialHash, table: HollowTable): void {
  const { head, rowFirst, rowLast, filed, cols } = grid;
  for (let k = 0; k < grid.filedCount; k++) {
    const b = filed[k] as number;
    head[b] = -1;
    const row = (b - (b % cols)) / cols;
    rowFirst[row] = cols;
    rowLast[row] = -1;
  }
  let count = 0;
  for (let i = 0; i < table.count; i++) {
    if (table.used[i] !== 1) continue;
    const b = bucketOf(grid, table.x[i] ?? 0, table.z[i] ?? 0);
    const first = head[b] as number;
    grid.next[i] = first;
    head[b] = i;
    if (first >= 0) continue;
    filed[count++] = b;
    const col = b % cols;
    const row = (b - col) / cols;
    if (col < (rowFirst[row] as number)) rowFirst[row] = col;
    if (col > (rowLast[row] as number)) rowLast[row] = col;
  }
  grid.filedCount = count;
}

/** The buckets a circle of `reach` m round (x, z) touches, into `out` (columns c0–c1, rows r0–r1). */
export function bucketRange(
  grid: SpatialHash,
  x: number,
  z: number,
  reach: number,
  out: { c0: number; c1: number; r0: number; r1: number },
): void {
  out.c0 = Math.max(Math.floor((x - reach) / BUCKET), 0);
  out.c1 = Math.min(Math.floor((x + reach) / BUCKET), grid.cols - 1);
  out.r0 = Math.max(Math.floor((z - reach) / BUCKET), 0);
  out.r1 = Math.min(Math.floor((z + reach) / BUCKET), grid.rows - 1);
}

/** The first column of `row` to search within `out`, narrowed to the bodies filed in it. */
export function rowFrom(grid: SpatialHash, row: number, out: { c0: number }): number {
  const first = grid.rowFirst[row] as number;
  return first > out.c0 ? first : out.c0;
}

/** The last column of `row` to search within `out`, narrowed to the bodies filed in it (below `rowFrom`: none). */
export function rowTo(grid: SpatialHash, row: number, out: { c1: number }): number {
  const last = grid.rowLast[row] as number;
  return last < out.c1 ? last : out.c1;
}
