// The Black Gate (docs/game/compendium/ashen-marches.md#the-black-gate, cards M3.B2, M5), the end of the Ashen Marches,
// imported (ADR 0027): the AI draft (`draft/environment/black_gate.glb`), two towers of black stone and between them
// corroded bronze doors under an arch carved with a walking giant, the Hollow's violet in every crack, carved and baked
// (docs/systems/reworks.md#carving) by `pnpm rework black_gate`. The draft's arch is shut above its doors, and the
// colossus is 7 m wide and 14 m high: the whole middle, doors, arch and frieze, is drawn out to the road's width and
// split down its seam into two slabs, so the way between the towers is 8.8 m wide and open to the sky.
//
// Origin at the centre of the threshold, front +Z: the client turns it to face the colossus's approach (the south),
// standing across the route at its gate module's `X` row. `open`: the slabs swing back on their outer edges, away from
// the front, and the threshold's teal line (from code, with the sill) shows between them.
import { box, defineAsset, type Vec3 } from '@ww/assetkit';

/** Half the way between the towers. */
const HALF = 4.4;
/** The hinges, near the slabs' front face: swung back, a slab's depth goes into its tower, not into the way. */
const HINGE_L: Vec3 = [-HALF, 0.15, 0.6];
const HINGE_R: Vec3 = [HALF, 0.15, 0.6];

const turned = (by: number) => ({ rotate: [by, 0, 0] as Vec3 });
/** Shut, a first shudder as the seal gives, then swung back 87°: yaw > 0 takes the left slab's inner edge to −z. */
const swing = (s: number) => [
  { t: 0, ...turned(0) },
  { t: 0.12, ...turned(0.04 * s) },
  { t: 0.2, ...turned(0) },
  { t: 0.9, ...turned(1.52 * s) },
  { t: 1, ...turned(1.52 * s) },
];

export default defineAsset({
  id: 'black_gate',
  category: 'structure',
  size: [16, 14, 4],
  slots: ['stone', 'ruin_dark', 'glow_ancient'],
  nodes: { door_l: HINGE_L, door_r: HINGE_R },
  clips: { open: { door_l: swing(1), door_r: swing(-1) } },
  build({ m }) {
    m.part(box([HALF * 2, 0.15, 3.2]).translate([0, 0.075, 0]), { slot: 'ruin_dark' });
    m.part(box([HALF * 2 - 0.2, 0.05, 0.22]).translate([0, 0.17, 0]), { slot: 'glow_ancient' });
  },
  import: {
    slot: 'stone',
    triangles: 11_900,
    texture: 2048,
    carve: {
      voxel: 0.05,
      normal: 1024,
      warp: {
        x: [
          [0, -7.95],
          [0.285, -HALF],
          [0.5, 0],
          [0.719, HALF],
          [1, 7.95],
        ],
        y: [
          [0, 0.02],
          [1, 13.95],
        ],
        z: [
          [0, -1.95],
          [1, 1.95],
        ],
      },
    },
    regions: {
      door_l: { min: [-HALF, -1, -2.1], max: [0, 15, 2.1] },
      door_r: { min: [0, -1, -2.1], max: [HALF, 15, 2.1] },
    },
  },
});
