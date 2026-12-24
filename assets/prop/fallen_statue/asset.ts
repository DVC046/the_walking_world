// The fallen statue, simple (docs/game/compendium/ashen-marches.md#fallen-statue, card M3.B3): the "Now" of its
// entry. A statue of the kneeling Pilgrim on a sunken plinth, in the colossus's own stone: its shins along the
// plinth, its thighs rising, its broad back bowed forward over one arm braced on the ground, the other arm broken
// off; its head has fallen and lies by its knee. A landmark (docs/game/01-world.md#landmarks): it stands on a
// map's `L` anchor, 5.5 m high so it shows over the cliffs from afar. Front −z (the bowed face).
import { box, defineAsset } from '@ww/assetkit';

export default defineAsset({
  id: 'fallen_statue',
  category: 'prop',
  size: [3.4, 5.5, 3.4],
  slots: ['stone', 'stone_dark'],
  build({ m, rng }) {
    const wear = rng.fork('wear');
    // The plinth, sunk and tipped a little in the ash.
    m.part(box([3.1, 0.5, 3.1]).rotate(0.05, 0.03, -0.02).translate([0, 0.327, 0]), { slot: 'stone_dark' });
    // The shins along the plinth, knees forward.
    for (const x of [-0.6, 0.6])
      m.part(box([0.7, 0.7, 1.7]).translate([x, 0.85, 0.45]).jitter(wear, [0.03, 0, 0.03]), {
        slot: 'stone',
      });
    // The thighs rising from the knees, leaning back a little.
    for (const x of [-0.6, 0.6])
      m.part(box([0.78, 1.6, 0.85]).rotate(0, 0.18, 0).translate([x, 1.85, -0.25]), { slot: 'stone' });
    // The torso bowed forward over the knees, the back's hump on it.
    m.part(box([2, 2.1, 1.2]).rotate(0, -0.42, 0).translate([0, 3.55, -0.45]), { slot: 'stone' });
    m.part(box([1.6, 1.3, 0.8]).rotate(0, -0.55, 0).translate([0, 4.55, 0.1]), { slot: 'stone' });
    // The dark socket of the core on its chest, and the stump of the neck.
    m.part(box([0.7, 0.7, 0.3]).rotate(0, -0.42, 0).translate([0, 3.4, -1.08]), { slot: 'stone_dark' });
    m.part(box([0.62, 0.5, 0.62]).rotate(0, -0.5, 0).translate([0, 4.85, -0.95]), { slot: 'stone_dark' });
    // The left arm braced down to the plinth; the right broken off at the shoulder.
    m.part(box([0.55, 2.5, 0.55]).rotate(0, -0.12, 0.08).translate([-1.25, 1.85, -1.05]), { slot: 'stone' });
    m.part(box([0.85, 0.35, 0.7]).translate([-1.25, 0.68, -1.15]), { slot: 'stone' });
    m.part(box([0.55, 0.7, 0.6]).rotate(0, 0.2, -0.3).translate([1.2, 4.3, -0.55]), { slot: 'stone' });
    // The head fallen by the right knee, face up, and the broken arm in the ash before it.
    m.part(box([0.95, 0.85, 1]).rotate(0.5, 1.2, 0.2).ground().translate([1.05, 0.5, -0.85]), {
      slot: 'stone',
    });
    m.part(box([0.5, 0.5, 1.5]).rotate(0.25, 0.05, 0.1).ground().translate([0.1, 0.5, -0.75]), {
      slot: 'stone',
    });
    // Chips of stone at the plinth's corners.
    const rubble = rng.fork('rubble');
    for (const [x, z, s] of [
      [1.3, 1.25, 0.32],
      [-1.3, 1.2, 0.26],
    ] as const)
      m.part(
        box([s, s * 0.7, s * 0.9])
          .rotate(rubble.range(0, 1.5), 0, rubble.range(-0.3, 0.3))
          .ground()
          .translate([x, 0.5, z]),
        { slot: 'stone_dark' },
      );
  },
});
