// The Crystal Turret, simple (docs/game/compendium/colossus.md#crystal-turret, card M4.B1): the "Now" of
// its entry. It stands on `back_1` or `back_2`, its +Y up and its front the colossus's +Z
// (docs/systems/assets.md#sockets-and-attachments): a short `ancient_metal` drum with a gold band, a
// swivelling `head` (a turntable and a gold yoke) and a long teal `crystal` prism held in the yoke, pointing
// +Z. Head and crystal turn about the same upright axis, so `aim` turns both alike; `fire` flashes the
// crystal and kicks it back; `idle` lets the head look a little to each side. The room is 1.6 × 2.4 × 1.2.
import { box, cylinder, defineAsset, lathe, type Vec3 } from '@ww/assetkit';

const BASE = { bottom: 0.5, top: 0.42, high: 0.6 };
const TURNTABLE = { radius: 0.38, high: 0.22 };
/** The yoke's two uprights either side of the crystal, and the bar across their tops. */
const YOKE = { x: 0.37, wide: 0.1, deep: 0.26, top: 1.9, bar: 0.1 };
const HEAD: Vec3 = [0, BASE.high, 0];
const CRYSTAL: Vec3 = [0, 1.38, 0];
/** The prism: its radius and its length along z, from the back point to the front point. */
const PRISM = { radius: 0.16, back: 0.46, front: 0.58 };

/** Both turn alike: the crystal rides the head. */
const turn = (yaw: number) => ({ rotate: [yaw, 0, 0] as Vec3 });

export default defineAsset({
  id: 'crystal_turret',
  category: 'attachment',
  size: [1.2, 2, 1.2],
  slots: ['ancient_metal', 'gold', 'glow_energy'],
  on: ['back_1', 'back_2'],
  nodes: { head: HEAD, crystal: CRYSTAL },
  clips: {
    // Turns to its target (the client turns it the rest of the way).
    aim: {
      head: [
        { t: 0, ...turn(0) },
        { t: 1, ...turn(0.5), ease: 'out-back' },
      ],
      crystal: [
        { t: 0, ...turn(0) },
        { t: 1, ...turn(0.5), ease: 'out-back' },
      ],
    },
    // The crystal flashes (it swells) and kicks back, then settles.
    fire: {
      crystal: [
        { t: 0, scale: 1, translate: [0, 0, 0] },
        { t: 0.15, scale: 1.25, translate: [0, 0, -0.1] },
        { t: 1, scale: 1, translate: [0, 0, 0], ease: 'out-back' },
      ],
    },
    // At rest it looks a little to one side, then the other.
    idle: {
      head: [
        { t: 0, ...turn(0) },
        { t: 0.3, ...turn(0.25) },
        { t: 0.7, ...turn(-0.25) },
        { t: 1, ...turn(0) },
      ],
      crystal: [
        { t: 0, ...turn(0) },
        { t: 0.3, ...turn(0.25) },
        { t: 0.7, ...turn(-0.25) },
        { t: 1, ...turn(0) },
      ],
    },
  },
  build({ m }) {
    const metal = { slot: 'ancient_metal' } as const;
    const gold = { slot: 'gold' } as const;
    m.part(cylinder(BASE.bottom, BASE.top, BASE.high), metal);
    m.part(cylinder(BASE.top + 0.05, BASE.top + 0.05, 0.08).translate([0, BASE.high - 0.18, 0]), gold);

    const head = { node: 'head' } as const;
    m.part(cylinder(TURNTABLE.radius, TURNTABLE.radius * 0.9, TURNTABLE.high).translate(HEAD), {
      ...metal,
      ...head,
    });
    const from = BASE.high + TURNTABLE.high;
    const upright = YOKE.top - YOKE.bar - from;
    for (const side of [-1, 1])
      m.part(box([YOKE.wide, upright, YOKE.deep]).translate([side * YOKE.x, from + upright / 2, 0]), {
        ...gold,
        ...head,
      });
    m.part(box([2 * YOKE.x + YOKE.wide, YOKE.bar, YOKE.deep]).translate([0, YOKE.top - YOKE.bar / 2, 0]), {
      ...gold,
      ...head,
    });

    // The crystal: a six-sided prism with a point at each end, laid along +Z.
    const prism = lathe(
      [
        [0, -PRISM.back],
        [PRISM.radius, -PRISM.back + 0.16],
        [PRISM.radius, PRISM.front - 0.24],
        [0, PRISM.front],
      ],
      { segments: 6 },
    ).rotate(0, Math.PI / 2);
    m.part(prism.translate(CRYSTAL), { slot: 'glow_energy', node: 'crystal' });
  },
});
