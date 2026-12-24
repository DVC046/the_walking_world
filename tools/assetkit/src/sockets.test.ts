import { WebIO } from '@gltf-transform/core';
import { COLOSSUS_SOCKETS } from '@ww/shared/rules/assets';
import { describe, expect, it } from 'vitest';
import { buildAsset } from './build';
import { readGlb, toGlb } from './glb';
import { box } from './kernel/primitives';
import type { Vec3 } from './kernel/vec';
import { AttachmentError, checkFit, directionOf, fitOn, type SocketSpec, socketRotation } from './sockets';
import { type AssetSpec, defineAsset } from './spec';

const ROOM: Vec3 = [0.6, 0.6, 0.6];
/** A small test colossus: a block with a fist on a moving arm; every socket of the contract, each with its room. */
const giantSpec = (over: Partial<AssetSpec> = {}): AssetSpec => {
  const sockets: Record<string, SocketSpec> = Object.fromEntries(
    COLOSSUS_SOCKETS.map((name) => [name, { at: [0, 1, 0] as Vec3, dir: [0, 1, 0] as Vec3, room: ROOM }]),
  );
  // The back: two flat places on top; the left fist: pointing out to the left and moving with the arm.
  sockets.back_1 = { at: [0, 1, -0.4], dir: [0, 1, 0], room: ROOM };
  sockets.back_2 = { at: [0, 1, 0.4], dir: [0, 1, 0], room: ROOM };
  sockets.arm_l = { at: [-1, 0.3, 0.6], dir: [-2, 0, 0], node: 'fore_l', room: [0.5, 0.4, 0.5] };
  sockets.chest = { at: [0, 0.5, 1], dir: [0, 0, 1], room: ROOM };
  sockets.crown = { at: [0, 1, 0], dir: [0, -1, 0], room: ROOM };
  return {
    id: 'test_giant',
    category: 'colossus',
    size: [2, 1, 2],
    slots: ['stone'],
    nodes: { fore_l: [-0.8, 0.6, 0.6] },
    sockets,
    clips: { swing: { fore_l: [{ t: 1, rotate: [0, 0.4, 0] }] } },
    build: ({ m }) => {
      m.part(box([1.6, 1, 1.6]).translate([0, 0.5, 0]), { slot: 'stone' });
      m.part(box([0.4, 0.6, 0.4]).translate([-0.8, 0.3, 0.6]), { slot: 'stone', node: 'fore_l' });
    },
    ...over,
  };
};
/** A test attachment: a block of `size` standing on its origin, going `on` the sockets given. */
const partSpec = (id: string, on: string[], size: Vec3, lift = 0): AssetSpec => ({
  id,
  category: 'attachment',
  size: [size[0], size[1] + lift, size[2]],
  slots: ['gold'],
  on,
  build: ({ m }) => m.part(box(size).translate([0, size[1] / 2 + lift, 0]), { slot: 'gold' }),
});
const giant = buildAsset(defineAsset(giantSpec())).info;
const knuckles = buildAsset(defineAsset(partSpec('test_knuckles', ['arm_l', 'arm_r'], [0.4, 0.3, 0.4]))).info;
const turret = buildAsset(defineAsset(partSpec('test_turret', ['back_1', 'back_2'], [0.5, 0.6, 0.5]))).info;

describe('a socket', () => {
  it('has a direction of unit length, up when a spec gives a bare point', () => {
    expect(giant.sockets.arm_l).toEqual({
      at: [-1, 0.3, 0.6],
      dir: [-1, 0, 0],
      node: 'fore_l',
      room: [0.5, 0.4, 0.5],
    });
    const plain = defineAsset({
      ...partSpec('test_plain', ['crown'], [0.2, 0.2, 0.2]),
      sockets: { top: [0, 0.2, 0] },
    });
    expect(plain.sockets.top).toEqual({ at: [0, 0.2, 0], dir: [0, 1, 0] });
  });

  it('turns +Y onto its direction by the shortest arc, keeping the front +Z when it points down', () => {
    for (const dir of [
      [0, 1, 0],
      [-1, 0, 0],
      [0, 0, 1],
      [0, -1, 0],
      [0.6, 0.8, 0],
    ] as Vec3[])
      expect(directionOf(socketRotation(dir))).toEqual(dir);
    expect(socketRotation([0, 1, 0])).toEqual([0, 0, 0, 1]);
    expect(socketRotation([0, -1, 0])).toEqual([0, 0, 1, 0]);
  });

  it('refuses a spec that breaks it, with a sentence for each problem', () => {
    const refuse = (sockets: Record<string, SocketSpec>) =>
      defineAsset({ ...giantSpec(), sockets: { ...giantSpec().sockets, ...sockets } });
    expect(() => refuse({ crown: [0, 1, 0] })).toThrow(
      "the socket 'crown' carries the contract's attachments: say its direction",
    );
    expect(() => refuse({ crown: { at: [0, 1, 0], dir: [0, 0, 0] } })).toThrow(
      "the socket 'crown' points nowhere",
    );
    expect(() => refuse({ crown: { at: [0, 1, 0], dir: [0, 1, 0], node: 'tail' } })).toThrow(
      "the socket 'crown' moves with 'tail', which is not a declared node",
    );
    expect(() => refuse({ crown: { at: [0, 1, 0], dir: [0, 1, 0], room: [1, 0, 1] } })).toThrow(
      "the socket 'crown' has a room that is not three positive numbers",
    );
    expect(() =>
      defineAsset({ ...partSpec('test_hero', [], [0.4, 1.7, 0.4]), category: 'character', on: undefined }),
    ).toThrow("a character declares every socket it holds things on; it lacks 'hand_r'");
  });
});

describe('an attachment', () => {
  it('names the sockets it goes on, when it is an attachment or a weapon', () => {
    expect(knuckles.on).toEqual(['arm_l', 'arm_r']);
    const spec = partSpec('test_part', ['back_1'], [0.4, 0.4, 0.4]);
    expect(() => defineAsset({ ...spec, on: undefined })).toThrow(
      'an attachment names the sockets it goes on',
    );
    expect(() => defineAsset({ ...spec, on: [] })).toThrow('it goes on 0 sockets, not 1 to 4');
    expect(() => defineAsset({ ...spec, on: ['back_1', 'back_1'] })).toThrow(
      "it names the socket 'back_1' twice",
    );
    expect(() => defineAsset({ ...spec, category: 'prop' })).toThrow('a prop goes on no socket');
    expect(defineAsset({ ...spec, category: 'weapon', on: ['hand_r'] }).on).toEqual(['hand_r']);
  });

  it('fits the body: its sockets are there, it is within their room, its origin on its base', () => {
    expect(checkFit(giant, knuckles)).toEqual([]);
    expect(checkFit(giant, turret)).toEqual([]);
    expect(() => fitOn(giant, turret)).not.toThrow();
  });

  it('is refused on a socket the body lacks', () => {
    const tail = buildAsset(defineAsset(partSpec('test_tail', ['tail', 'back_1'], [0.4, 0.4, 0.4]))).info;
    expect(checkFit(giant, tail)).toEqual(["test_giant has no socket 'tail'"]);
    expect(() => fitOn(giant, tail)).toThrow(AttachmentError);
    expect(() => fitOn(giant, tail)).toThrow("test_tail on test_giant: test_giant has no socket 'tail'");
  });

  it('is refused when it is bigger than a socket’s room', () => {
    // The turret fits the back's room, not the fist's (0.4 m high).
    const big = buildAsset(defineAsset(partSpec('test_big', ['back_1', 'arm_l'], [0.5, 0.6, 0.5]))).info;
    expect(checkFit(giant, big)).toEqual([
      "it is 0.5 m × 0.6 m × 0.5 m, more than the room of 'arm_l' on test_giant, 0.5 m × 0.4 m × 0.5 m",
    ]);
    const huge = buildAsset(defineAsset(partSpec('test_huge', ['back_1'], [1.2, 0.3, 0.3]))).info;
    expect(() => fitOn(giant, huge)).toThrow("more than the room of 'back_1'");
  });

  it('is refused on a socket without a room, or when its origin is not on its base', () => {
    const roomless = {
      ...giant,
      sockets: { ...giant.sockets, back_1: { at: [0, 1, 0] as Vec3, dir: [0, 1, 0] as Vec3 } },
    };
    expect(checkFit(roomless, turret)).toEqual([
      "the socket 'back_1' of test_giant declares no room: it takes no attachment",
    ]);
    const hanging = {
      ...knuckles,
      stats: { ...knuckles.stats, bounds: { min: [0.1, 0, 0.1] as Vec3, max: [0.5, 0.3, 0.5] as Vec3 } },
    };
    expect(checkFit(giant, hanging)).toEqual([
      'its origin lies outside its footprint: it would hang off the socket',
    ]);
    const raised = {
      ...knuckles,
      stats: { ...knuckles.stats, bounds: { min: [-0.2, 0.1, -0.2] as Vec3, max: [0.2, 0.4, 0.2] as Vec3 } },
    };
    expect(checkFit(giant, raised)[0]).toMatch(
      /^its base is at y = 0.1 m: its origin, which sits on the socket/,
    );
  });
});

describe('the glb', () => {
  it('writes each socket as an empty named node the client finds, turned to its direction', async () => {
    const bytes = await toGlb(buildAsset(defineAsset(giantSpec())));
    const doc = await new WebIO().readBinary(bytes);
    const named = (name: string) =>
      doc
        .getRoot()
        .listNodes()
        .filter((node) => node.getName() === name);
    for (const name of COLOSSUS_SOCKETS) {
      expect(named(name)).toHaveLength(1);
      expect(named(name)[0]?.getMesh()).toBeNull();
    }
    // The fist's socket rides the arm: a child of its node, at its point less the pivot.
    const arm = named('arm_l')[0];
    expect(arm?.getParentNode()?.getName()).toBe('fore_l');
    expect(arm?.getTranslation().map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([-0.2, -0.3, 0]);
    expect(named('crown')[0]?.getRotation()).toEqual([0, 0, 1, 0]);
  });

  it('is read back with the sockets’ transforms: point, direction and node', async () => {
    const built = buildAsset(defineAsset(giantSpec()));
    const read = await readGlb(await toGlb(built));
    expect(read.sockets).toEqual(built.info.sockets);
    expect(read.sockets.arm_l).toEqual({
      at: [-1, 0.3, 0.6],
      dir: [-1, 0, 0],
      node: 'fore_l',
      room: [0.5, 0.4, 0.5],
    });
    expect(read.sockets.chest?.dir).toEqual([0, 0, 1]);
    expect(read.info.sockets).toEqual(built.info.sockets);
    // An attachment says what it goes on in the file too.
    expect(
      (await readGlb(await toGlb(buildAsset(defineAsset(partSpec('test_k', ['arm_l'], [0.4, 0.3, 0.4]))))))
        .info.on,
    ).toEqual(['arm_l']);
  });
});
