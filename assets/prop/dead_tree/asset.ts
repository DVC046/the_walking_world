// The dead tree, simple (docs/game/compendium/ashen-marches.md#dead-tree, card M0.B5): the "Now" of its
// entry. A bent trunk of three five-sided sections, each starting where the one below ends and leaning a
// little the other way, thinning to the top; a root flare round its foot; three bare branches reaching
// out from it at different heights and turns.
import { add, cone, cylinder, defineAsset, rotate, type Vec3 } from '@ww/assetkit';

/** The trunk's sections, bottom to top: [bottom radius, top radius], height, lean [pitch, roll]. */
const TRUNK: { r: [number, number]; height: number; lean: [number, number] }[] = [
  { r: [0.2, 0.13], height: 1.55, lean: [0.08, 0.06] },
  { r: [0.12, 0.08], height: 1.25, lean: [-0.14, -0.16] },
  { r: [0.08, 0.035], height: 1.05, lean: [0.12, 0.12] },
];
/** The branches: on which section, how far up it, length, turn about +Y, how far from upright. */
const BRANCHES: { on: number; up: number; length: number; turn: number; out: number }[] = [
  { on: 1, up: 0.2, length: 1, turn: 0.6, out: 0.45 },
  { on: 1, up: 0.7, length: 0.9, turn: 3.6, out: 0.5 },
  { on: 2, up: 0.4, length: 0.7, turn: 2.0, out: 0.55 },
];
/** The foot of the trunk, a little above the floor so the leaning section does not dip under it. */
const FOOT: Vec3 = [0, 0.02, 0];

export default defineAsset({
  id: 'dead_tree',
  category: 'prop',
  size: [1, 4, 1],
  slots: ['dead_wood'],
  build({ m }) {
    // Each section from the top of the one below; pitch > 0 tips +Y towards +Z, roll > 0 towards −x.
    const starts: Vec3[] = [];
    let at = FOOT;
    for (const { r, height, lean } of TRUNK) {
      starts.push(at);
      m.part(cylinder(r[0], r[1], height, 5).rotate(0, lean[0], lean[1]).translate(at), {
        slot: 'dead_wood',
      });
      at = add(at, rotate([0, height, 0], 0, lean[0], lean[1]));
    }
    m.part(cylinder(0.3, 0.12, 0.3, 5).rotate(0.3), { slot: 'dead_wood' });
    for (const { on, up, length, turn, out } of BRANCHES) {
      const section = TRUNK[on] ?? TRUNK[0];
      const start = starts[on] ?? FOOT;
      if (!section) continue;
      const from = add(start, rotate([0, section.height * up, 0], 0, section.lean[0], section.lean[1]));
      m.part(cone(0.07, length, 4).rotate(turn, out).translate(from), { slot: 'dead_wood' });
    }
  },
});
