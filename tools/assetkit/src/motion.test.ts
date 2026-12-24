import { describe, expect, it } from 'vitest';
import { buildAsset } from './build';
import { readGlb, toGlb } from './glb';
import { box } from './kernel/primitives';
import { bakeMotion, checkMotion, type Motion } from './motion';
import { type AssetSpec, defineAsset } from './spec';

const motion = (over: Partial<Motion>): Motion => ({
  kind: 'bob',
  period: 2,
  amount: 0.1,
  axis: 'y',
  ...over,
});
const keys = (m: Motion, pivot: [number, number, number] = [0, 1, 0]) => {
  const channel = bakeMotion('wisp', pivot, m).channels[0];
  if (!channel) throw new Error('no channel');
  return { ...channel, times: Array.from(channel.times), values: Array.from(channel.values) };
};

/** A prop with one node, a wisp floating above its base. */
const lamp = (over: Partial<AssetSpec> = {}): AssetSpec => ({
  id: 'test_lamp',
  category: 'prop',
  size: [0.4, 0.8, 0.4],
  slots: ['stone', 'glow_energy'],
  nodes: { wisp: [0, 0.6, 0] },
  motion: { wisp: { kind: 'bob', period: 2 } },
  build: ({ m }) => {
    m.part(box([0.4, 0.4, 0.4]).translate([0, 0.2, 0]), { slot: 'stone' });
    m.part(box([0.1, 0.1, 0.1]).translate([0, 0.6, 0]), { slot: 'glow_energy', node: 'wisp' });
  },
  ...over,
});

describe('motion', () => {
  it('fills in its defaults', () => {
    expect(checkMotion('wisp', { kind: 'spin', period: 4 }).motion).toEqual({
      kind: 'spin',
      period: 4,
      amount: 1,
      axis: 'y',
    });
    expect(checkMotion('wisp', { kind: 'slide', period: 1 }).motion?.axis).toBe('z');
    expect(checkMotion('wisp', { kind: 'sway', period: 3 }).motion).toEqual({
      kind: 'sway',
      period: 3,
      amount: 0.1,
      axis: 'x',
    });
  });

  it('loops over one period: its last key is its first', () => {
    for (const kind of ['pulse', 'bob', 'slide', 'sway'] as const) {
      const { times, values, path } = keys(motion({ kind }));
      expect(times[0]).toBe(0);
      expect(times.at(-1)).toBe(2);
      const size = kind === 'sway' ? 4 : 3;
      expect(values.slice(-size)).toEqual(values.slice(0, size));
      expect(path).toBe({ pulse: 'scale', sway: 'rotation' }[kind as string] ?? 'translation');
    }
  });

  it('bobs about its pivot, slides out from it along its axis, pulses its size', () => {
    const bob = keys(motion({ kind: 'bob' })).values.filter((_, i) => i % 3 === 1);
    expect(Math.max(...bob)).toBeCloseTo(1.1, 6);
    expect(Math.min(...bob)).toBeCloseTo(0.9, 6);
    const slide = keys(motion({ kind: 'slide', axis: 'x', amount: 0.3 })).values;
    expect(Math.max(...slide.filter((_, i) => i % 3 === 0))).toBeCloseTo(0.3, 6);
    expect(Math.min(...slide.filter((_, i) => i % 3 === 0))).toBe(0);
    expect(Math.max(...keys(motion({ kind: 'pulse', amount: 0.2 })).values)).toBeCloseTo(1.2, 6);
  });

  it('sways to each side of rest about its axis, and back', () => {
    const { values } = keys(motion({ kind: 'sway', amount: 0.2, axis: 'z' }));
    // A turn about z: only the quaternion's z and w move; sin(θ/2) peaks at sin(0.1) each way.
    const zs = values.filter((_, i) => i % 4 === 2);
    expect(values.filter((_, i) => i % 4 < 2).every((v) => v === 0)).toBe(true);
    expect(Math.max(...zs)).toBeCloseTo(Math.sin(0.1), 6);
    expect(Math.min(...zs)).toBeCloseTo(-Math.sin(0.1), 6);
  });

  it('spins whole turns, cut fine enough for slerp, one hemisphere', () => {
    const { values, path, times } = keys(motion({ kind: 'spin', amount: -2 }));
    expect(path).toBe('rotation');
    expect(times.length).toBe(33);
    for (let i = 4; i < values.length; i += 4) {
      const dot = [0, 1, 2, 3].reduce(
        (s, k) => s + (values[i + k] as number) * (values[i - 4 + k] as number),
        0,
      );
      expect(dot).toBeGreaterThan(0.95);
    }
  });

  it('exports as a looping animation, motion/<node>, that reads back exactly', async () => {
    const built = buildAsset(defineAsset(lamp()));
    expect(built.info.motion).toEqual({ wisp: { kind: 'bob', period: 2, amount: 0.05, axis: 'y' } });
    const read = await readGlb(await toGlb(built));
    expect(read.animations.map((a) => a.name)).toEqual(['motion/wisp']);
    expect(read.animations).toEqual(built.animations);
    expect(read.info).toEqual(built.info);
  });

  it('refuses a wrong motion with a sentence', () => {
    const wrong = (m: unknown) => () => defineAsset(lamp({ motion: { wisp: m as Motion } }));
    expect(wrong({ kind: 'wobble', period: 1 })).toThrow("the motion of 'wisp': 'wobble' is not a motion");
    expect(wrong({ kind: 'bob', period: 0 })).toThrow('its period is 0, not seconds from 0 to 60');
    expect(wrong({ kind: 'bob', period: 1, amount: 0 })).toThrow('its amount is 0');
    expect(wrong({ kind: 'pulse', period: 1, amount: -1 })).toThrow('a pulse of -1 shrinks it to nothing');
    expect(wrong({ kind: 'spin', period: 1, axis: 'w' })).toThrow("'w' is not an axis");
    expect(() => defineAsset(lamp({ motion: { ghost: { kind: 'bob', period: 1 } } }))).toThrow(
      "the motion of 'ghost' moves no declared node",
    );
    expect(() =>
      defineAsset(
        lamp({
          clips: { lit: { wisp: [{ t: 1, translate: [0, 0.1, 0] }] } },
          motion: { wisp: { kind: 'bob', period: 1 } },
        }),
      ),
    ).toThrow("'wisp' has the motion bob and a clip moves its translation: they would fight");
  });
});
