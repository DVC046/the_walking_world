// The ruined wall, simple (docs/game/compendium/ashen-marches.md#ruined-wall, card M0.B5): the "Now" of its
// entry. Two blocks of a broken wall along x, the left one standing with a dark band across it and a
// broken course on top, the right one leaning away; dark rubble at their feet. The legend's `w` cell
// (docs/game/06-maps.md#the-legend): one wall along a pair of them.
import { bevelBox, box, defineAsset } from '@ww/assetkit';

export default defineAsset({
  id: 'ruin_wall',
  category: 'prop',
  size: [2, 2, 0.6],
  slots: ['ruin', 'ruin_dark'],
  build({ m, rng }) {
    const wear = rng.fork('wear');
    // The standing block, its stones a little worn (x and z only: it still stands on the floor).
    m.part(bevelBox([0.95, 1.7, 0.5], 0.05).translate([-0.5, 0.85, 0]).jitter(wear, [0.02, 0, 0.02]), {
      slot: 'ruin',
    });
    // A broken course on top, set askew.
    m.part(bevelBox([0.7, 0.26, 0.44], 0.04).rotate(0.12, 0, 0.1).translate([-0.58, 1.8, 0.01]), {
      slot: 'ruin',
    });
    // The carved band across it, front and back.
    m.part(box([0.99, 0.16, 0.55]).translate([-0.5, 1.15, 0]), { slot: 'ruin_dark' });
    // The leaning block, tipped away to +x about its foot, then set back on the floor.
    m.part(
      bevelBox([0.78, 1.25, 0.46], 0.05)
        .translate([0, 0.625, 0])
        .rotate(0, 0.03, -0.13)
        .translate([0.43, 0, 0])
        .ground(),
      { slot: 'ruin' },
    );
    // Rubble at their feet.
    const rubble = rng.fork('rubble');
    for (const [x, z, s] of [
      [0.12, 0.13, 0.18],
      [-0.12, -0.15, 0.15],
      [0.82, -0.14, 0.13],
    ] as const)
      m.part(
        box([s, s * 0.7, s * 0.9])
          .rotate(rubble.range(0, 1.5), 0, rubble.range(-0.3, 0.3))
          .translate([x, s * 0.3, z])
          .ground(),
        { slot: 'ruin_dark' },
      );
  },
});
