import { box, buildAsset, defineAsset } from '@ww/assetkit';
import { describe, expect, it } from 'vitest';
import { fitFrame, fitInfo, fitProblems, fittedTriangles } from './fit';
import { trianglesOf } from './raster';

/** A small character: a block with its hand out to the right, pointing forward. */
const hero = buildAsset(
  defineAsset({
    id: 'test_hero',
    category: 'character',
    size: [0.6, 1, 0.6],
    slots: ['cloth'],
    sockets: { hand_r: { at: [0.3, 0.5, 0], dir: [0, 0, 1], room: [0.2, 0.6, 0.2] } },
    build: ({ m }) => m.part(box([0.6, 1, 0.6]).translate([0, 0.5, 0]), { slot: 'cloth' }),
  }),
);
const stick = (id: string, long: number) =>
  buildAsset(
    defineAsset({
      id,
      category: 'weapon',
      size: [0.1, long, 0.1],
      slots: ['metal'],
      on: ['hand_r'],
      build: ({ m }) => m.part(box([0.1, long, 0.1]).translate([0, long / 2, 0]), { slot: 'metal' }),
    }),
  );

describe('fitting', () => {
  it('holds each attaching asset to every body of its category, and only those', () => {
    const fits = stick('test_short', 0.5);
    const long = stick('test_long', 0.9);
    const infos = [hero, fits, long].map(fitInfo);
    expect(fitProblems(infos)).toEqual([
      {
        id: 'test_long',
        error: expect.stringMatching(/^on test_hero: it is .* more than the room of 'hand_r'/),
      },
    ]);
    // A weapon goes on characters; with none, there is nothing to hold it to.
    expect(fitProblems([long].map(fitInfo))).toEqual([]);
  });

  it('turns the part from +Y to its socket and sets it there', () => {
    const tris = fittedTriangles(hero, stick('test_short', 0.5));
    expect(tris).toHaveLength(trianglesOf(stick('test_short', 0.5).nodes).length);
    const points = tris.flatMap((t) => t.p);
    const zs = points.map((p) => p[2]);
    // Along +Z from the hand, 0.5 long; across it, 0.1 round the hand's point.
    expect(Math.min(...zs)).toBeCloseTo(0);
    expect(Math.max(...zs)).toBeCloseTo(0.5);
    expect(Math.min(...points.map((p) => p[0]))).toBeCloseTo(0.25);
    expect(Math.max(...points.map((p) => p[1]))).toBeCloseTo(0.55);
    // Normals turn with it: the tip's face looks along +Z.
    expect(tris.some((t) => t.normal[2] > 0.99)).toBe(true);
  });

  it('frames the sockets it takes', () => {
    const { target, radius } = fitFrame(hero, stick('test_short', 0.5));
    expect(target).toEqual([0.3, 0.5, 0]);
    expect(radius).toBeGreaterThan(1.5);
  });
});
