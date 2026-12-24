// A module as placed: flipped east–west or not (docs/game/06-maps.md#modules: side modules are mirrored to face the
// route; seeded maps mirror route modules by a coin, M2.A6). The module's text is read through this, never directly.
import { type Door, type MapModule, MODULE_SIZE } from '@ww/shared/schemas';

export interface Placement {
  readonly module: MapModule;
  readonly mirrored: boolean;
}

const FLIP: Record<Door, Door> = { n: 'n', s: 's', e: 'w', w: 'e' };

/** The letter at (x, y) of the placed module, y counted from its north edge as in its text. */
export function markAt(p: Placement, x: number, y: number): string {
  const row = p.module.cells[y] ?? '';
  return row[p.mirrored ? MODULE_SIZE - 1 - x : x] ?? '#';
}

export function doorsOf(p: Placement): Door[] {
  return p.mirrored ? p.module.doors.map((d) => FLIP[d]) : [...p.module.doors];
}

/** The route as (x, y) from the s edge (y 24) to the n edge (y 0), flipped with the module. */
export function routeOf(p: Placement): [number, number][] {
  return (p.module.route ?? []).map(([x, y]) => [p.mirrored ? MODULE_SIZE - x : x, y]);
}
