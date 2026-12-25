// The map as text (docs/systems/worldgen.md#printing): a line per row of cells, north at the top, in the modules'
// own legend (docs/game/06-maps.md#the-legend), with the route drawn as `+` and the Wayfarer's start as `@`. For
// snapshots and for reading a map in a terminal.
import type { Vec2 } from '@ww/shared';
import { floorAt, routeAt, type WalkMap } from './map';

/** The legend's marks per floor; a landmark's footprint prints as `o` round its `L`. */
const FLOOR_MARKS = ['.', '=', '~', '#', 'w', 't', 'o'] as const;

export function printMap(map: WalkMap): string {
  const out = Array.from({ length: map.height }, (_, row) =>
    Array.from({ length: map.width }, (_, x) => FLOOR_MARKS[floorAt(map, x, map.height - 1 - row)] as string),
  );
  const draw = (p: Vec2, mark: string) => {
    const x = Math.min(map.width - 1, Math.floor(p.x));
    const z = Math.min(map.height - 1, Math.floor(p.z));
    const line = out[map.height - 1 - z];
    if (line && x >= 0) line[x] = mark;
  };
  for (let d = 0; d <= map.length * 2; d++) draw(routeAt(map, d / 2), '+');
  for (const s of map.spawns) draw(s.at, 'e');
  for (const l of map.landmarks) draw(l, 'L');
  if (map.boss) draw(map.boss, 'B');
  if (map.gate) draw(map.gate, 'X');
  for (const s of map.sites) {
    draw(s.at, 'S');
    if (s.post) draw(s.post, 'g');
  }
  draw(map.start, '@');
  return out.map((line) => line.join('')).join('\n');
}
