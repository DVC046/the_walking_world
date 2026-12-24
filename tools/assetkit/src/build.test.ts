import { COLOSSUS_SOCKETS } from '@ww/shared/rules/assets';
import { describe, expect, it } from 'vitest';
import { AssetBuildError, budgetOf, buildAsset } from './build';
import { box, cylinder, plate } from './kernel/primitives';
import type { Vec3 } from './kernel/vec';
import { sample } from './sample';
import { type AssetSpec, defineAsset } from './spec';

/** A 1 m slab of ruin on the floor: right as it is; each test breaks one thing. */
const slab = (over: Partial<AssetSpec> = {}): AssetSpec => ({
  id: 'test_slab',
  category: 'prop',
  size: [1, 0.1, 1],
  slots: ['ruin'],
  build: ({ m }) => m.part(plate(1, 1, 0.1), { slot: 'ruin' }),
  ...over,
});
const refusal = (spec: AssetSpec): string => {
  try {
    buildAsset(defineAsset(spec));
  } catch (error) {
    if (error instanceof AssetBuildError) return error.message;
    throw error;
  }
  throw new Error('it was not refused');
};

describe('defineAsset', () => {
  it('takes a right spec', () => {
    expect(buildAsset(defineAsset(slab())).problems).toEqual([]);
  });

  it('refuses a wrong spec with a sentence naming what is wrong', () => {
    expect(() => defineAsset(slab({ id: 'Test Slab' }))).toThrow("the id 'Test Slab' is not snake_case");
    expect(() => defineAsset(slab({ category: 'floor' as 'prop' }))).toThrow(
      "'floor' is not a category (colossus, attachment",
    );
    expect(() => defineAsset(slab({ size: [1, 0, 1] }))).toThrow('its size is not three positive numbers');
    expect(() => defineAsset(slab({ size: [1, 1] as unknown as Vec3 }))).toThrow(
      'its size is not three positive numbers',
    );
    expect(() => defineAsset(slab({ slots: ['marble' as 'ruin'] }))).toThrow(
      "'marble' is not a material slot of the library",
    );
    expect(() => defineAsset(slab({ slots: [] }))).toThrow('it declares no material slots');
    expect(() => defineAsset(slab({ slots: ['ruin', 'ruin'] }))).toThrow("it declares the slot 'ruin' twice");
    expect(() => defineAsset(slab({ nodes: { Lid: [0, 0, 0] } }))).toThrow(
      "the node 'Lid' is not a snake_case name",
    );
    expect(() => defineAsset(slab({ sockets: { hand: [0, 0] as unknown as Vec3 } }))).toThrow(
      "the socket 'hand' is not at a point [x, y, z]",
    );
    expect(() => defineAsset(slab({ nodes: { lid: [0, 0, 0] }, sockets: { lid: [0, 0, 0] } }))).toThrow(
      "'lid' is both a node and a socket",
    );
  });

  it('says every problem at once', () => {
    expect(() => defineAsset(slab({ id: 'Bad', slots: [] }))).toThrow(
      "Bad: the id 'Bad' is not snake_case; it declares no material slots",
    );
  });

  it('a colossus declares every socket an upgrade may name (ADR 0015)', () => {
    const giant = (sockets: AssetSpec['sockets']) =>
      slab({ id: 'test_giant', category: 'colossus', size: [1, 1, 1], sockets });
    expect(() => defineAsset(giant({ back_1: [0, 0.5, 0] }))).toThrow(
      "a colossus declares every socket an upgrade may name; it lacks 'back_2', 'back_shrine', 'shoulder_l'",
    );
    const all = Object.fromEntries(
      COLOSSUS_SOCKETS.map((name) => [name, { at: [0, 0.1, 0] as Vec3, dir: [0, 2, 0] as Vec3 }]),
    );
    expect(defineAsset(giant(all)).sockets.crown).toEqual({ at: [0, 0.1, 0], dir: [0, 1, 0] });
  });
});

describe('buildAsset refuses what breaks the contract or the budget', () => {
  it('a slot it uses but does not declare, and one it declares but does not use', () => {
    expect(refusal(slab({ build: ({ m }) => m.part(plate(1, 1, 0.1), { slot: 'ash' }) }))).toBe(
      "test_slab: a part is on the slot 'ash', which the spec does not declare (ruin); it declares the slot 'ruin' but no part is on it",
    );
  });

  it('a part outside the library is refused at once', () => {
    expect(() =>
      buildAsset(defineAsset(slab({ build: ({ m }) => m.part(box([1, 1, 1]), { slot: 'lava' as 'ruin' }) }))),
    ).toThrow("'lava' is not a material slot of the library");
  });

  it('a build that adds nothing', () => {
    expect(refusal(slab({ build: () => {} }))).toBe('test_slab: build() added no parts');
  });

  it('a model bigger than its size, or far smaller', () => {
    expect(refusal(slab({ size: [0.8, 0.1, 1] }))).toBe(
      'test_slab: it reaches from -0.5 m to 0.5 m on x: outside its declared size 0.8 m × 0.1 m × 1 m',
    );
    expect(refusal(slab({ size: [1, 0.5, 1] }))).toBe(
      'test_slab: it is 0.1 m tall, less than half its declared 0.5 m: the declared size is wrong',
    );
  });

  it('a model made facing +X is told its front is +Z', () => {
    expect(
      refusal(slab({ size: [0.4, 0.1, 1], build: ({ m }) => m.part(plate(1, 0.4, 0.1), { slot: 'ruin' }) })),
    ).toMatch(/it would fit turned a quarter: its front is \+Z$/);
  });

  it('a model that floats or sinks', () => {
    const lifted = (lift: number) =>
      slab({ build: ({ m }) => m.part(plate(1, 1, 0.1 - lift).translate([0, lift, 0]), { slot: 'ruin' }) });
    expect(refusal(lifted(0.05))).toBe(
      'test_slab: its lowest point is at y = 0.05 m: it floats; the origin is on the floor',
    );
    expect(refusal(lifted(-0.02))).toMatch(/reaches from -0.02 m to 0.1 m on y: outside its declared size/);
  });

  it('over the triangle budget and over the slots of its category', () => {
    const drum = (segments: number, detailed?: boolean) =>
      slab({
        size: [0.5, 0.5, 0.5],
        ...(detailed && { detailed }),
        build: ({ m }) => m.part(cylinder(0.25, 0.25, 0.5, segments), { slot: 'ruin' }),
      });
    expect(refusal(drum(64))).toBe("test_slab: 252 triangles > 250, a prop's budget");
    const three = slab({
      slots: ['ruin', 'ash', 'dead_wood'],
      build: ({ m }) =>
        m
          .part(plate(1, 1, 0.1), { slot: 'ruin' })
          .part(box([0.2, 0.05, 0.2]).translate([0, 0.025, 0]), { slot: 'ash' })
          .part(box([0.2, 0.05, 0.2]).translate([0.3, 0.025, 0]), { slot: 'dead_wood' }),
    });
    expect(refusal(three)).toBe("test_slab: 3 material slots > 2, a prop's budget");
  });

  it('the detailed version is held to REWORK_BUDGET instead, its slots to the same count', () => {
    const drum = (segments: number, detailed?: boolean) =>
      slab({
        size: [0.5, 0.5, 0.5],
        ...(detailed && { detailed }),
        build: ({ m }) => m.part(cylinder(0.25, 0.25, 0.5, segments), { slot: 'ruin' }),
      });
    const detailed = buildAsset(defineAsset(drum(64, true)));
    expect(detailed.problems).toEqual([]);
    expect(detailed.info.detailed).toBe(true);
    expect(buildAsset(defineAsset(drum(8))).info).not.toHaveProperty('detailed');
    expect(refusal(drum(400, true))).toBe("test_slab: 1596 triangles > 1500, a detailed prop's budget");
    expect(budgetOf('prop', true)).toEqual({ triangles: 1_500, materials: 2 });
  });

  it('a node with no parts, a part on an undeclared node, a socket outside the size', () => {
    expect(refusal(slab({ nodes: { lid: [0, 0.1, 0] } }))).toBe("test_slab: the node 'lid' has no parts");
    expect(refusal(slab({ build: ({ m }) => m.part(plate(1, 1, 0.1), { slot: 'ruin', node: 'lid' }) }))).toBe(
      "test_slab: a part names the node 'lid', which the spec does not declare",
    );
    expect(refusal(slab({ sockets: { top: [0, 0.5, 0] } }))).toBe(
      "test_slab: the socket 'top' at [0, 0.5, 0] is outside the declared size",
    );
  });

  it('with strict off it builds and lists the problems instead', () => {
    const built = buildAsset(defineAsset(slab({ size: [1, 0.5, 1] })), { strict: false });
    expect(built.problems).toHaveLength(1);
    expect(built.nodes).toHaveLength(1);
  });
});

describe('the sample', () => {
  it('builds within its contract: three slots, the lid and the gem on their pivots, a socket', () => {
    const built = buildAsset(sample);
    expect(built.info.slots).toEqual(['ruin', 'ancient_metal', 'glow_discovery']);
    expect(built.nodes.map((n) => [n.name, n.pivot, n.meshes.map((x) => x.slot)])).toEqual([
      [null, [0, 0, 0], ['ruin', 'ancient_metal']],
      ['lid', [0, 0.34, -0.21], ['ruin']],
      ['gem', [0, 0.24, 0.21], ['glow_discovery']],
    ]);
    expect(built.info.stats).toMatchObject({ triangles: 134, materials: 3, draws: 4 });
    expect(built.info.stats.bounds.min[1]).toBe(0);
    expect(built.info.sockets).toEqual({ relic: { at: [0, 0.4, 0], dir: [0, 1, 0] } });
  });
});

describe('variants', () => {
  /** Three slabs of the same contract, each a little different: a ground tile's looks. */
  const tiles = (over: Partial<AssetSpec> = {}) =>
    slab({
      variants: 3,
      build: ({ m, rng, variant }) => {
        m.part(plate(1, 1, 0.1).jitter(rng.fork('wear'), [0.02, 0, 0.02]), { slot: 'ruin' });
        // A stone on top, taller with each variant.
        const h = 0.05 * variant;
        if (h > 0) m.part(box([0.2, h, 0.2]).translate([0, 0.1 + h / 2, 0]), { slot: 'ruin' });
      },
      ...over,
    });

  it('builds each on its own stream, the first as an asset of one would be', async () => {
    const built = buildAsset(defineAsset(tiles({ size: [1.1, 0.4, 1.1] })), { strict: false });
    expect(built.info.variants).toBe(3);
    expect(built.variants.length).toBe(3);
    expect(built.variants[0]).toBe(built.nodes);
    const positions = built.variants.map((nodes) => nodes[0]?.meshes[0]?.mesh.positions);
    expect(positions[1]).not.toEqual(positions[0]);
    expect(positions[2]).not.toEqual(positions[1]);
    const one = buildAsset(defineAsset(tiles({ size: [1.1, 0.4, 1.1], variants: 1 })), { strict: false });
    expect(one.nodes[0]?.meshes[0]?.mesh.positions).toEqual(positions[0]);
  });

  it('holds every variant to the contract and says which one breaks it', () => {
    expect(refusal(tiles({ size: [1.1, 0.15, 1.1] }))).toContain(
      'variant 2: it reaches from 0 m to 0.2 m on y: outside its declared size',
    );
    expect(refusal(tiles({ size: [1.1, 0.15, 1.1] }))).not.toContain('variant 1:');
  });

  it('refuses a count out of range, and variants of an asset that moves', () => {
    expect(() => defineAsset(slab({ variants: 0 }))).toThrow(
      'it has 0 variants, not a whole number from 1 to 8',
    );
    expect(() => defineAsset(slab({ variants: 1.5 }))).toThrow('it has 1.5 variants');
    expect(() =>
      defineAsset(
        slab({
          variants: 2,
          nodes: { top: [0, 0.1, 0] },
          motion: { top: { kind: 'spin', period: 2 } },
        }),
      ),
    ).toThrow('it has 2 variants and clips or motion: an asset that moves has one look');
  });
});
