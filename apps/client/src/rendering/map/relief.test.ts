import { FLOOR } from '@ww/worldgen';
import { describe, expect, it } from 'vitest';
import { playSample } from '../../game/sample';
import { CHUNK, type Chunk, GROUND_TOP, OUT, Relief } from './relief';

const sample = playSample('?play=broken_causeway&layout=fixed');
if ('problems' in sample) throw new Error(sample.problems.join('; '));
const map = sample.options.map;
const relief = new Relief(map);
const all: Chunk[] = [];
for (let k = 0; k * CHUNK < map.height; k += 3)
  for (let i = -1; i * CHUNK <= map.width; i++) all.push(relief.chunk(i, k));

describe('the relief', () => {
  it('keeps what can be walked flat, under the marks drawn on it, but for a wall’s foot', () => {
    for (const c of all)
      for (let v = 0; v < c.position.length / 3; v++) {
        const [x, y, z] = [0, 1, 2].map((a) => c.position[v * 3 + a] as number) as [number, number, number];
        let near = false;
        for (const [dx, dz] of [
          [OUT, 0],
          [-OUT, 0],
          [0, OUT],
          [0, -OUT],
          [0, 0],
          [OUT, OUT],
          [-OUT, -OUT],
          [OUT, -OUT],
          [-OUT, OUT],
        ] as const) {
          const [cx, cz] = [Math.floor(x + dx), Math.floor(z + dz)];
          const outside = cx < 0 || cz < 0 || cx >= map.width || cz >= map.height;
          if (outside || map.cells[cz * map.width + cx] === FLOOR.cliff) near = true;
        }
        if (!near) expect(y).toBeLessThanOrEqual(GROUND_TOP + 1e-6);
      }
  });

  it('raises every cliff a metre in from its edge over a man’s height', () => {
    for (const c of all)
      for (let v = 0; v < c.position.length / 3; v++)
        if ((c.surf[v * 4 + 1] as number) > 1) expect(c.position[v * 3 + 1]).toBeGreaterThan(1.9);
  });

  it('meets its neighbours without a gap and is the same every time', () => {
    const a = relief.chunk(0, 0);
    const b = relief.chunk(1, 0);
    const edge = (c: typeof a, x: number) => {
      const out: number[] = [];
      for (let v = 0; v < c.position.length / 3; v++)
        if (c.position[v * 3] === x) out.push(c.position[v * 3 + 1] as number, c.normal[v * 3] as number);
      return out;
    };
    expect(edge(a, CHUNK)).toEqual(edge(b, CHUNK));
    expect(new Relief(map).chunk(0, 0)).toEqual(a);
  });
});
