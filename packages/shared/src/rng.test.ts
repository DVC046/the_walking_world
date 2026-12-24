import { describe, expect, it } from 'vitest';
import { datan2, dcos, dsin, quantize, wrapAngle } from './math';
import { hashString, Rng } from './rng';

describe('Rng', () => {
  it('repeats a sequence for the same seed', () => {
    const a = new Rng('ashenwood');
    const b = new Rng('ashenwood');
    expect(Array.from({ length: 8 }, () => a.uint32())).toEqual(Array.from({ length: 8 }, () => b.uint32()));
  });

  it('pins the first values (a change here reshuffles every world and asset)', () => {
    const r = new Rng('the_walking_world');
    expect([r.uint32(), r.uint32(), r.uint32()]).toMatchInlineSnapshot(`
      [
        2579740481,
        1745437117,
        1767757957,
      ]
    `);
  });

  it('forks independently of how much the parent drew', () => {
    const a = new Rng('seed');
    const b = new Rng('seed');
    b.next();
    b.next();
    expect(a.fork('loot').next()).toBe(b.fork('loot').next());
    expect(a.fork('loot').next()).not.toBe(a.fork('scatter').next());
  });

  it('keeps int within bounds, both inclusive', () => {
    const r = new Rng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(r.int(1, 3));
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });

  it('weighs picks', () => {
    const r = new Rng('w');
    let heavy = 0;
    for (let i = 0; i < 1000; i++) if (r.weighted(['a', 'b'], [9, 1]) === 'a') heavy++;
    expect(heavy).toBeGreaterThan(850);
  });

  it('hashes strings stably', () => {
    expect(hashString('ashen_marches')).toBe(hashString('ashen_marches'));
    expect(hashString('a')).not.toBe(hashString('b'));
  });
});

describe('deterministic math', () => {
  it('approximates sine, cosine and atan2 closely', () => {
    for (let a = -7; a <= 7; a += 0.37) {
      expect(dsin(a)).toBeCloseTo(Math.sin(a), 6);
      expect(dcos(a)).toBeCloseTo(Math.cos(a), 6);
    }
    for (const [y, x] of [
      [1, 2],
      [-3, 1],
      [2, -5],
      [-1, -1],
      [0, -1],
    ] as const) {
      expect(datan2(y, x)).toBeCloseTo(Math.atan2(y, x), 4);
    }
  });

  it('wraps angles and quantizes without negative zero', () => {
    expect(wrapAngle(4)).toBeCloseTo(4 - 2 * Math.PI, 12);
    expect(Object.is(quantize(-0.0001, 0.01), 0)).toBe(true);
    expect(quantize(1.236, 0.01)).toBeCloseTo(1.24, 12);
  });
});
