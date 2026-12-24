// The broken aqueduct, simple (docs/game/compendium/ashen-marches.md#broken-aqueduct, card M3.B3): the "Now" of
// its entry. A stretch of the builders' aqueduct along x: two whole piers carrying an arch, its channel and a
// small upper tier, then a third pier broken at half its height, the span to it snapped and leaning, one of its
// blocks fallen in the ash. The arch is 2 m wide and over 4 m high: the Wayfarer walks under it. A landmark
// (docs/game/01-world.md#landmarks): it stands on a map's `L` anchor, 7 m high so it shows over the cliffs.
import { box, defineAsset } from '@ww/assetkit';

export default defineAsset({
  id: 'broken_aqueduct',
  category: 'prop',
  size: [7, 7, 2],
  slots: ['ruin', 'ruin_dark'],
  build({ m, rng }) {
    const wear = rng.fork('wear');
    // The piers on their dark footings: two whole, the third broken.
    for (const [x, h] of [
      [-2.85, 4.6],
      [0, 4.6],
      [2.85, 2.5],
    ] as const) {
      m.part(box([1.25, 0.5, 1.5]).translate([x, 0.25, 0]), { slot: 'ruin_dark' });
      m.part(
        box([0.9, h - 0.5, 1.1])
          .translate([x, 0.5 + (h - 0.5) / 2, 0])
          .jitter(wear, [0.03, 0, 0.03]),
        {
          slot: 'ruin',
        },
      );
    }
    // The arch between the whole piers: a corbel in each upper corner and the span over them.
    for (const x of [-2.25, -0.65])
      m.part(
        box([0.8, 0.8, 1.1])
          .rotate(0, 0, Math.PI / 4)
          .translate([x, 4.3, 0]),
        { slot: 'ruin' },
      );
    m.part(box([3.8, 0.8, 1.1]).translate([-1.45, 5, 0]), { slot: 'ruin' });
    // The channel on top, and the small upper tier: two short piers under a cap.
    m.part(box([4, 0.45, 1.3]).translate([-1.45, 5.62, 0]), { slot: 'ruin_dark' });
    for (const x of [-2.85, 0]) m.part(box([0.55, 0.95, 1]).translate([x, 6.32, 0]), { slot: 'ruin' });
    m.part(box([3.7, 0.25, 1.15]).translate([-1.45, 6.87, 0]), { slot: 'ruin_dark' });
    // The span to the broken pier, snapped and leaning down to it.
    m.part(box([2.1, 0.7, 1.05]).rotate(0, 0, -0.42).translate([1.25, 4.15, 0]), { slot: 'ruin' });
    // A fallen block and chips of stone in the ash beside the broken pier.
    const rubble = rng.fork('rubble');
    m.part(box([1.1, 0.7, 0.9]).rotate(0.5, 0.1, 0.15).ground().translate([1.75, 0, 0.25]), { slot: 'ruin' });
    for (const [x, z, s] of [
      [2.3, -0.55, 0.35],
      [-1.4, 0.55, 0.28],
    ] as const)
      m.part(
        box([s, s * 0.7, s * 0.9])
          .rotate(rubble.range(0, 1.5), 0, rubble.range(-0.3, 0.3))
          .ground()
          .translate([x, 0, z]),
        { slot: 'ruin_dark' },
      );
  },
});
