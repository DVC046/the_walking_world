// The broken pillar, simple (docs/game/compendium/ashen-marches.md#broken-pillar, card M1.B2): the "Now" of its
// entry. A worn eight-sided shaft on a dark square plinth, its top drum slipped askew where it broke, chips of
// stone on the plinth. The legend's `w` cell alone (docs/game/06-maps.md#the-legend): a ruin cell with
// no ruin beside it to make a wall with.
import { bevelBox, box, cylinder, defineAsset } from '@ww/assetkit';

export default defineAsset({
  id: 'broken_pillar',
  category: 'prop',
  size: [1, 2.2, 1],
  slots: ['ruin', 'ruin_dark'],
  build({ m, rng }) {
    const wear = rng.fork('wear');
    // The plinth, a little worn on its sides.
    m.part(bevelBox([0.9, 0.26, 0.9], 0.04).translate([0, 0.13, 0]).jitter(wear, [0.015, 0, 0.015]), {
      slot: 'ruin_dark',
    });
    // The shaft, thinning a little to where it broke.
    m.part(cylinder(0.33, 0.3, 1.45, 8).translate([0, 0.26, 0]), { slot: 'ruin' });
    // The top drum, slipped and tipped where the break left it.
    m.part(cylinder(0.3, 0.27, 0.42, 8).rotate(0.4, 0.2, -0.16).translate([0.04, 1.72, -0.02]), {
      slot: 'ruin',
    });
    // A dark band where the drums meet.
    m.part(cylinder(0.315, 0.315, 0.08, 8).translate([0, 1.62, 0]), { slot: 'ruin_dark' });
    // Chips of stone on the plinth's corners.
    const rubble = rng.fork('rubble');
    for (const [x, y, z, s] of [
      [-0.3, 0.26, 0.3, 0.16],
      [0.32, 0.26, -0.31, 0.13],
    ] as const)
      m.part(
        box([s, s * 0.7, s * 0.9])
          .rotate(rubble.range(0, 1.5), 0, rubble.range(-0.3, 0.3))
          .ground()
          .translate([x, y, z]),
        { slot: 'ruin_dark' },
      );
  },
});
