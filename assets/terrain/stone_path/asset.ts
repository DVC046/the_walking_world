// The ancient road, simple (docs/game/compendium/ashen-marches.md#ancient-road, card M0.B5): the "Now" of
// its entry. A bed of ash to the tile's edges, its top at the ground's surface, and four cut-cornered
// slabs on it, each a little tilted, with joints of ash between them as wide as those between two tiles.
// Each variant cracks a different slab in two and wears the slabs differently.
import { defineAsset, type Point2, prism } from '@ww/assetkit';
import { heightTile, SURFACE } from '../../lib/ground';

/** Half the joint between two slabs, and between a slab and the tile's edge. */
const JOINT = 0.02;
const SLAB = 0.5 - 2 * JOINT;
const THICK = 0.05;

/** A slab's outline: a square of side `w` × `d` with its corners cut by `cut`, centred on the origin. */
const outline = (w: number, d: number, cut: number): Point2[] => {
  const [x, z] = [w / 2, d / 2];
  return [
    [-x + cut, -z],
    [x - cut, -z],
    [x, -z + cut],
    [x, z - cut],
    [x - cut, z],
    [-x + cut, z],
    [-x, z - cut],
    [-x, -z + cut],
  ];
};

/** Per variant: which slab (0–3) is cracked in two, and along which axis. */
const CRACKED: [number, 'x' | 'z'][] = [
  [1, 'x'],
  [2, 'z'],
  [0, 'z'],
];

export default defineAsset({
  id: 'stone_path',
  category: 'terrain',
  size: [1, 0.1, 1],
  slots: ['road', 'ash'],
  variants: CRACKED.length,
  build({ m, rng, variant }) {
    m.part(
      heightTile(1, () => SURFACE),
      { slot: 'ash' },
    );
    const wear = rng.fork('wear');
    const [cracked, along] = CRACKED[variant] ?? [0, 'x'];
    for (let k = 0; k < 4; k++) {
      const cx = (k % 2 === 0 ? -1 : 1) * 0.25;
      const cz = (k < 2 ? -1 : 1) * 0.25;
      // Each slab sunk a little into the ash, tilted a hair, its corners worn.
      const sink = SURFACE - 0.015 + wear.range(0, 0.012);
      const tilt = () => wear.range(-0.035, 0.035);
      const cut = wear.range(0.03, 0.07);
      const pieces: [number, number, number, number][] =
        k !== cracked
          ? [[0, 0, SLAB, SLAB]]
          : along === 'x'
            ? [
                [0, -SLAB / 4 - 0.006, SLAB, SLAB / 2 - 0.012],
                [0, SLAB / 4 + 0.006, SLAB, SLAB / 2 - 0.012],
              ]
            : [
                [-SLAB / 4 - 0.006, 0, SLAB / 2 - 0.012, SLAB],
                [SLAB / 4 + 0.006, 0, SLAB / 2 - 0.012, SLAB],
              ];
      for (const [dx, dz, w, d] of pieces)
        m.part(
          prism(outline(w, d, Math.min(cut, w / 3, d / 3)), THICK)
            .translate([0, -THICK / 2, 0])
            .rotate(0, tilt(), tilt())
            .translate([cx + dx, sink + THICK / 2, cz + dz]),
          { slot: 'road' },
        );
    }
  },
});
