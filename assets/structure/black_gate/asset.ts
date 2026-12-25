// The Black Gate, simple (docs/game/compendium/ashen-marches.md#the-black-gate, card M3.B2): the "Now" of its entry,
// the end of the Ashen Marches. Two tall towers of dark stone, each on a wide foot with a bronze band at two-thirds of
// its height and a pyramid crown at 14 m, and between them a gate of two stone slabs 10 m high, banded in bronze, a
// bronze relief of the colossus walking on each, violet cracks across them (the Hollow's seal). Teal runes of the
// Keepers run up the towers' fronts and jambs, and a teal line lies on the threshold under the slabs. No lintel: the
// opening is 8.8 m wide and open to the sky, for the colossus (7 m wide, 14 m high) to walk through.
//
// Origin at the centre of the threshold, front +Z: the client turns it to face the colossus's approach (the south),
// standing across the route at its gate module's `X` row. `open`: the slabs swing back on their outer edges, away from
// the front, and the threshold's teal line shows between them.
import { box, cone, defineAsset, type PolyMesh, type Vec3 } from '@ww/assetkit';

/** A slab's width, height, thickness; the hinge on its outer edge, where it swings back. */
const SLAB = { w: 4.45, h: 10, d: 0.7 };
const HINGE_L: Vec3 = [-SLAB.w, 0.15, 0];
const HINGE_R: Vec3 = [SLAB.w, 0.15, 0];

const shut = { rotate: [0, 0, 0] as Vec3 };
/** Swung back 85°: yaw +½π takes the left slab's inner edge to −z, −½π the right one's. */
const swungL = { rotate: [1.48, 0, 0] as Vec3 };
const swungR = { rotate: [-1.48, 0, 0] as Vec3 };
/** A first shudder as the seal gives. */
const giveL = { rotate: [0.04, 0, 0] as Vec3 };
const giveR = { rotate: [-0.04, 0, 0] as Vec3 };

export default defineAsset({
  id: 'black_gate',
  category: 'structure',
  size: [16, 14, 4],
  slots: ['ruin_dark', 'ancient_metal', 'glow_hollow', 'glow_ancient'],
  nodes: { door_l: HINGE_L, door_r: HINGE_R },
  clips: {
    open: {
      door_l: [
        { t: 0, ...shut },
        { t: 0.12, ...giveL },
        { t: 0.2, ...shut },
        { t: 0.9, ...swungL },
        { t: 1, ...swungL },
      ],
      door_r: [
        { t: 0, ...shut },
        { t: 0.12, ...giveR },
        { t: 0.2, ...shut },
        { t: 0.9, ...swungR },
        { t: 1, ...swungR },
      ],
    },
  },
  build({ m, rng }) {
    const wear = rng.fork('wear');
    const stone = (poly: PolyMesh, node?: 'door_l' | 'door_r') =>
      m.part(poly.jitter(wear, [0.03, 0, 0.03]), { slot: 'ruin_dark', ...(node ? { node } : {}) });

    // The threshold between the towers, and the teal line on it, under the slabs.
    m.part(box([8.8, 0.15, 3.2]).translate([0, 0.075, 0]), { slot: 'ruin_dark' });
    m.part(box([8.6, 0.05, 0.4]).translate([0, 0.17, 0]), { slot: 'glow_ancient' });

    for (const s of [-1, 1]) {
      // A tower: a wide foot, the shaft, a bronze band, the upper storey, a pyramid crown to 14 m.
      stone(box([3.94, 1.2, 3.94]).translate([6 * s, 0.6, 0]));
      stone(box([3.54, 8, 3.54]).translate([6.2 * s, 5.2, 0]));
      m.part(box([3.9, 0.4, 3.9]).translate([6.05 * s, 9.4, 0]), { slot: 'ancient_metal' });
      stone(box([3.2, 3.4, 3.2]).translate([6.3 * s, 11.3, 0]));
      m.part(
        cone(2.1, 1, 4)
          .rotate(Math.PI / 4)
          .translate([6.3 * s, 13, 0]),
        { slot: 'ruin_dark' },
      );
      // The Keepers' runes: a column up the tower's front, and three on its jamb facing the opening.
      for (const y of [2.4, 4, 5.6, 7.2])
        m.part(box([0.55, 0.55, 0.06]).translate([6.2 * s, y, 1.82]), { slot: 'glow_ancient' });
      for (const y of [3, 5, 7])
        m.part(box([0.06, 0.6, 0.4]).translate([4.38 * s, y, 1.1]), { slot: 'glow_ancient' });
      // A violet crack climbing the tower's front from its foot.
      m.part(
        box([0.14, 2.6, 0.06])
          .rotate(0, 0, 0.35 * s)
          .translate([7.3 * s, 2.2, 1.82]),
        { slot: 'glow_hollow' },
      );
      m.part(
        box([0.12, 1.6, 0.06])
          .rotate(0, 0, -0.3 * s)
          .translate([7.1 * s, 4.1, 1.82]),
        { slot: 'glow_hollow' },
      );
    }

    // The slabs, each on its hinge node: stone, three bronze bands, the colossus walking in bronze relief, and the
    // violet cracks of the seal running across them to the seam.
    for (const [s, node] of [
      [-1, 'door_l'],
      [1, 'door_r'],
    ] as const) {
      const cx = (s * SLAB.w) / 2;
      const front = SLAB.d / 2;
      stone(box([SLAB.w, SLAB.h, SLAB.d]).translate([cx, 0.15 + SLAB.h / 2, 0]), node);
      for (const y of [1.2, 5.6, 9.6])
        m.part(box([SLAB.w, 0.3, SLAB.d + 0.1]).translate([cx, y, 0]), { slot: 'ancient_metal', node });
      // The relief: the colossus walking towards the seam, its stride long, head bowed.
      const relief = (size: Vec3, at: [number, number], roll = 0) =>
        m.part(
          box(size)
            .rotate(0, 0, -roll * s)
            .translate([cx - at[0] * s, at[1], front + 0.04]),
          { slot: 'ancient_metal', node },
        );
      relief([1.1, 1.5, 0.08], [0, 3.95]);
      relief([0.5, 0.45, 0.08], [0.45, 4.85]);
      relief([0.32, 1.2, 0.08], [-0.3, 2.6], 0.3);
      relief([0.32, 1.2, 0.08], [0.35, 2.6], -0.3);
      relief([0.26, 1.1, 0.08], [0.75, 3.9], 0.5);
      // The seal: a crack from the seam out across the slab, and a branch.
      const crack = (len: number, at: [number, number], roll: number) =>
        m.part(
          box([0.14, len, 0.06])
            .rotate(0, 0, roll * s)
            .translate([at[0] * s, at[1], front + 0.04]),
          { slot: 'glow_hollow', node },
        );
      crack(3, [0.6, 7.3], 0.9);
      crack(2.2, [1.9, 8.2], -0.5);
      crack(2.4, [0.5, 2.4], -0.7);
    }
  },
});
