import { describe, expect, it } from 'vitest';
import { buildAsset } from './build';
import { bakeClips, type ClipSpec, EASINGS, ease, eulerToQuat } from './clips';
import { readGlb, toGlb } from './glb';
import { box } from './kernel/primitives';
import { rotate, type Vec3 } from './kernel/vec';
import { sample } from './sample';
import { type AssetSpec, defineAsset } from './spec';

/** Rotates p by the quaternion q = [x, y, z, w]. */
function turn(p: Vec3, [x, y, z, w]: number[]): Vec3 {
  const [px, py, pz] = p;
  // t = 2 (q × p); p' = p + w t + q × t
  const tx = 2 * ((y as number) * pz - (z as number) * py);
  const ty = 2 * ((z as number) * px - (x as number) * pz);
  const tz = 2 * ((x as number) * py - (y as number) * px);
  return [
    px + (w as number) * tx + ((y as number) * tz - (z as number) * ty),
    py + (w as number) * ty + ((z as number) * tx - (x as number) * tz),
    pz + (w as number) * tz + ((x as number) * ty - (y as number) * tx),
  ];
}

/** A vent with a lid and its three clips; each test changes one thing. */
const vent = (over: Partial<AssetSpec> = {}): AssetSpec => ({
  id: 'test_vent',
  category: 'prop',
  size: [1, 0.2, 1],
  slots: ['metal'],
  nodes: { lid: [0, 0.1, 0] },
  clips: {
    idle: {},
    active: { lid: [{ t: 0.5, translate: [0, 0.05, 0], ease: 'out-back' }] },
    cooldown: {
      lid: [
        { t: 0, translate: [0, 0.05, 0] },
        { t: 1, translate: [0, 0, 0] },
      ],
    },
  },
  build: ({ m }) => {
    m.part(box([1, 0.1, 1]).translate([0, 0.05, 0]), { slot: 'metal' });
    m.part(box([0.6, 0.05, 0.6]).translate([0, 0.125, 0]), { slot: 'metal', node: 'lid' });
  },
  ...over,
});
const refusal = (spec: AssetSpec): string => {
  try {
    defineAsset(spec);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('it was not refused');
};

describe('the easings', () => {
  it('start at 0 and end at 1; out-back overshoots, bounce touches down where it says', () => {
    for (const kind of EASINGS) {
      expect(ease(kind, 0)).toBeCloseTo(0, 12);
      expect(ease(kind, 1)).toBeCloseTo(1, 12);
    }
    expect(ease('step', 0.99)).toBe(0);
    expect(ease('linear', 0.25)).toBe(0.25);
    expect(
      Math.max(...Array.from({ length: 99 }, (_, i) => ease('out-back', (i + 1) / 100))),
    ).toBeGreaterThan(1.09);
    expect(ease('bounce', 1 / 2.75)).toBeCloseTo(1, 12);
    expect(ease('bounce', 1.5 / 2.75)).toBeCloseTo(0.75, 12);
  });
});

describe('eulerToQuat', () => {
  it('turns a point as the kernel’s rotate(yaw, pitch, roll) does', () => {
    const p: Vec3 = [0.3, -0.7, 1.1];
    for (const angles of [
      [0.4, 0, 0],
      [0, -1.9, 0],
      [0, 0, 2.5],
      [1.2, -0.6, 0.9],
      [-3, 2, -1],
    ] as Vec3[]) {
      const q = eulerToQuat(angles);
      expect(Math.hypot(...q)).toBeCloseTo(1, 6);
      const a = turn(p, q);
      const b = rotate(p, ...angles);
      for (const k of [0, 1, 2]) expect(a[k]).toBeCloseTo(b[k] as number, 6);
    }
  });
});

describe('bakeClips', () => {
  const nodes: Record<string, Vec3> = { lid: [0, 0.5, 0], arm: [0.2, 0, 0] };
  const at = (clip: ClipSpec, node = 'lid', path = 'translation') => {
    const [baked] = bakeClips(nodes, { clip });
    const channel = baked?.channels.find((c) => c.node === node && c.path === path);
    if (!channel) throw new Error('no channel');
    return { times: Array.from(channel.times), values: Array.from(channel.values) };
  };

  it('starts every channel at rest at 0 and holds the last key to 1, from the pivot', () => {
    const { times, values } = at({ lid: [{ t: 0.5, translate: [0, 0.2, 0] }] });
    expect(times).toEqual([0, 0.5, 1]);
    expect(values).toEqual([0, 0.5, 0, 0, 0.7, 0, 0, 0.7, 0].map(Math.fround));
  });

  it('holds a step until just before its key, then jumps', () => {
    const { times, values } = at({
      lid: [
        { t: 0.2, translate: [0, 0.1, 0] },
        { t: 0.6, translate: [0, 0.3, 0], ease: 'step' },
      ],
    });
    expect(times).toEqual([0, 0.2, 0.599, 0.6, 1].map(Math.fround));
    expect(values.filter((_, i) => i % 3 === 1)).toEqual([0.5, 0.6, 0.6, 0.8, 0.8].map(Math.fround));
  });

  it('bakes a curve into linear keys that pass through it, out-back past its target', () => {
    const { times, values } = at({ lid: [{ t: 1, translate: [0, 1, 0], ease: 'out-back' }] });
    expect(times.length).toBe(17);
    const ys = values.filter((_, i) => i % 3 === 1);
    expect(Math.max(...ys)).toBeGreaterThan(1.5 + 0.09);
    expect(ys.at(-1)).toBe(1.5);
    const bounce = at({ lid: [{ t: 1, translate: [0, 1, 0], ease: 'bounce' }] });
    expect(bounce.times).toContain(Math.fround(1 / 2.75));
  });

  it('cuts a long linear turn so that slerp follows it, and keeps one hemisphere', () => {
    const { times, values } = at({ lid: [{ t: 1, rotate: [2 * Math.PI, 0, 0] }] }, 'lid', 'rotation');
    expect(times.length).toBe(13);
    for (let i = 4; i < values.length; i += 4) {
      const dot = [0, 1, 2, 3].reduce(
        (s, k) => s + (values[i + k] as number) * (values[i - 4 + k] as number),
        0,
      );
      expect(dot).toBeGreaterThan(0.9);
    }
  });

  it('keys in every clip what any clip moves, so each clip makes a whole pose', () => {
    const baked = bakeClips(nodes, {
      a: { lid: [{ t: 1, rotate: [1, 0, 0] }] },
      b: { arm: [{ t: 1, scale: 2 }] },
      still: {},
    });
    for (const clip of baked)
      expect(clip.channels.map((c) => `${c.node}.${c.path}`)).toEqual(['lid.rotation', 'arm.scale']);
    expect(Array.from(baked[2]?.channels[1]?.values ?? [])).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it('holds every node at rest when no clip moves anything', () => {
    const [still] = bakeClips(nodes, { still: {} });
    expect(still?.channels.map((c) => [c.node, c.path, Array.from(c.values)])).toEqual([
      ['lid', 'translation', [0, 0.5, 0, 0, 0.5, 0].map(Math.fround)],
      ['arm', 'translation', [0.2, 0, 0, 0.2, 0, 0].map(Math.fround)],
    ]);
  });
});

describe('the spec', () => {
  it('takes a vent with its clips', () => {
    expect(buildAsset(defineAsset(vent())).info.clips).toEqual(['idle', 'active', 'cooldown']);
  });

  it('refuses wrong clips with a sentence each', () => {
    const clips = vent().clips ?? {};
    const one = (clip: ClipSpec) => refusal(vent({ clips: { ...clips, cooldown: clip } }));
    expect(one({ door: [{ t: 0, rotate: [0, 0, 0] }] })).toContain(
      "the clip 'cooldown' moves 'door', which is not a declared node",
    );
    expect(one({ lid: [] })).toContain("the clip 'cooldown' on 'lid' has no keys");
    expect(one({ lid: [{ t: 1.5, scale: 1 }] })).toContain('a key at t = 1.5: t runs from 0 to 1');
    expect(
      one({
        lid: [
          { t: 0.5, scale: 1 },
          { t: 0.505, scale: 2 },
        ],
      }),
    ).toContain('a key at t = 0.505 less than 0.01 after the one before');
    expect(
      one({
        lid: [
          { t: 0.5, scale: 1 },
          { t: 0.3, scale: 2 },
        ],
      }),
    ).toContain('a key at t = 0.3 less than');
    expect(one({ lid: [{ t: 0.5 }] })).toContain('a key at t = 0.5 that sets nothing');
    expect(one({ lid: [{ t: 0.5, rotate: [0, 1] as unknown as Vec3 }] })).toContain(
      'rotate at t = 0.5 is not [x, y, z]',
    );
    expect(one({ lid: [{ t: 0.5, scale: 1, ease: 'elastic' as 'linear' }] })).toContain(
      "'elastic' is not an easing (step, linear, out-back, bounce)",
    );
    expect(refusal(vent({ clips: { ...clips, Open: {} } }))).toContain(
      "the clip 'Open' is not a snake_case name",
    );
    expect(
      refusal({ ...vent(), category: 'prop', nodes: {}, clips: { open: {} }, build: vent().build }),
    ).toContain('it has clips but no nodes for them to move');
  });
});

describe('the sample’s three clips', () => {
  it('export as glTF animations whose keys read back exactly', async () => {
    const built = buildAsset(sample);
    const read = await readGlb(await toGlb(built));
    expect(read.animations).toEqual(built.animations);
    const open = read.animations.find((a) => a.name === 'open')?.channels[0];
    expect(open?.node).toBe('lid');
    expect(open?.path).toBe('rotation');
    expect(open?.times[0]).toBe(0);
    expect(open?.times.at(-1)).toBe(1);
    // The declared key, as it was written: the lid open at t = 1.
    expect(Array.from(open?.values.slice(-4) ?? [])).toEqual(eulerToQuat([0, -1.9, 0]).map(Math.fround));
  });
});
