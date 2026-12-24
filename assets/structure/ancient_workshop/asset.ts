// The ancient workshop, simple (docs/game/compendium/ashen-marches.md#ancient-workshop, card M2.B1): the "Now" of
// its entry, and the hidden workshop's model too (`discoveries/hidden_workshop.json`). A low stone room of the
// Keepers sunk in the ash: walls broken to uneven heights, half its roof still on, the rest fallen in as a slab
// leaning into the room; a tall stone arch at its front (+z) with a bronze door in it, a bronze wheel on the
// wall beside it, and a `glow_ancient` lamp hung in the doorway (the `glow` node: where the client draws the
// column of light, M2.C3). Inside, under the broken roof, a bench with a gear. `open`: the door slides into
// the wall and the lamp flares; `spent`: the door stays open and the lamp sinks to a dim ember.
import { box, cylinder, defineAsset, lathe, type PolyMesh, type Vec3 } from '@ww/assetkit';

/** The door's foot in the arch (it slides along −x into the wall), and the lamp's seat, hung from the lintel in front of the door. */
const DOOR: Vec3 = [0, 0.2, 2];
const LAMP: Vec3 = [0, 2.2, 2.28];

/** The door slid into the wall; the lamp flared, then dimmed. */
const slid = { translate: [-1.5, 0, 0] as Vec3 };
const shut = { translate: [0, 0, 0] as Vec3 };
const lit = { scale: 1, translate: [0, 0, 0] as Vec3 };
const flared = { scale: 1.3, translate: [0, 0.05, 0] as Vec3 };
const ember = { scale: 0.55, translate: [0, -0.1, 0] as Vec3 };

export default defineAsset({
  id: 'ancient_workshop',
  category: 'structure',
  size: [6, 4, 5],
  slots: ['ruin', 'ancient_metal', 'gold', 'glow_ancient'],
  nodes: { door: DOOR, glow: LAMP },
  clips: {
    open: {
      door: [
        { t: 0, ...shut },
        { t: 0.1, ...shut },
        { t: 0.75, ...slid, ease: 'out-back' },
        { t: 1, ...slid },
      ],
      glow: [
        { t: 0, ...lit },
        { t: 0.5, ...flared, ease: 'out-back' },
        { t: 1, ...flared },
      ],
    },
    spent: {
      door: [
        { t: 0, ...slid },
        { t: 1, ...slid },
      ],
      glow: [
        { t: 0, ...flared },
        { t: 0.7, ...ember },
        { t: 1, ...ember },
      ],
    },
  },
  build({ m, rng }) {
    const wear = rng.fork('wear');
    const stone = (poly: PolyMesh) => m.part(poly.jitter(wear, [0.025, 0, 0.025]), { slot: 'ruin' });

    // The floor, and the walls broken to uneven heights: lowest at the back, where the ash is deepest.
    m.part(box([5.6, 0.2, 4.4]).translate([0, 0.1, -0.1]), { slot: 'ruin' });
    stone(box([5.9, 1.7, 0.5]).translate([0, 0.85, -2.2]));
    stone(box([2.2, 0.6, 0.5]).translate([-1.6, 2, -2.2]));
    // The sides: the left whole to the fallen slab's height, the right broken low towards the front (the
    // game's camera looks in over it).
    stone(box([0.5, 2.3, 4]).translate([-2.7, 1.15, -0.25]));
    stone(box([0.5, 2.5, 2.1]).translate([2.7, 1.25, -1.2]));
    stone(box([0.5, 1.2, 1.9]).translate([2.7, 0.6, 0.8]));
    stone(box([0.45, 0.5, 0.7]).rotate(0, 0.5, 0).translate([2.7, 1.35, 0.25]));
    // The front wall either side of the arch.
    for (const x of [-1.85, 1.85]) stone(box([2.2, 2.7, 0.5]).translate([x, 1.35, 1.9]));

    // The arch: two jambs standing out of the wall, a lintel, and a keystone on its point.
    for (const x of [-0.95, 0.95]) stone(box([0.45, 3.1, 0.64]).translate([x, 1.55, 2.15]));
    stone(box([2.5, 0.5, 0.64]).translate([0, 3.3, 2.15]));
    m.part(
      box([0.5, 0.5, 0.66])
        .rotate(0, 0, Math.PI / 4)
        .translate([0, 3.6, 2.15]),
      { slot: 'ruin' },
    );

    // The roof: a slab still on over the back right, another fallen in, leaning from the left wall to the floor.
    stone(box([3, 0.3, 2.1]).rotate(0, 0.04, -0.05).translate([1.25, 2.6, -1.25]));
    stone(box([2.4, 0.25, 2.2]).rotate(0.15, 0, -0.62).translate([-1.35, 1.25, -0.3]));

    // The bronze door in the arch, banded.
    const door = (poly: PolyMesh, slot: 'ancient_metal' | 'gold') =>
      m.part(poly.translate(DOOR), { slot, node: 'door' });
    door(box([1.5, 2.8, 0.16]).translate([0, 1.4, 0]), 'ancient_metal');
    for (const y of [0.7, 2.1]) door(box([1.5, 0.14, 0.22]).translate([0, y, 0]), 'gold');

    // The bronze wheel on the front wall, right of the arch: a gold rim, a hub and four spokes.
    const wheel: Vec3 = [1.95, 1.55, 2.15];
    m.part(
      cylinder(0.78, 0.78, 0.14, 10)
        .rotate(0, Math.PI / 2, 0)
        .translate(wheel),
      { slot: 'gold' },
    );
    m.part(
      cylinder(0.2, 0.2, 0.22, 6)
        .rotate(0, Math.PI / 2, 0)
        .translate(wheel),
      { slot: 'ancient_metal' },
    );
    for (const a of [Math.PI / 4, -Math.PI / 4])
      m.part(
        box([1.4, 0.12, 0.08])
          .rotate(0, 0, a)
          .translate([wheel[0], wheel[1], wheel[2] + 0.15]),
        { slot: 'ancient_metal' },
      );

    // Inside, under the broken roof: a long bench along the back wall, a gear and a lens frame on it.
    stone(box([2.6, 0.75, 0.7]).translate([0.9, 0.575, -1.6]));
    m.part(cylinder(0.38, 0.38, 0.12, 8).translate([0.4, 0.95, -1.6]), { slot: 'gold' });
    m.part(box([0.12, 0.6, 0.5]).rotate(0.3, 0, 0).translate([1.5, 1.25, -1.6]), { slot: 'ancient_metal' });

    // The lamp in the doorway: a short bronze chain from the lintel, and the lantern on it.
    m.part(box([0.06, 0.26, 0.06]).translate([LAMP[0], 2.93, LAMP[2]]), { slot: 'ancient_metal' });
    m.part(
      lathe(
        [
          [0.1, 0],
          [0.21, 0.2],
          [0.19, 0.5],
          [0, 0.62],
        ],
        { segments: 6 },
      ).translate(LAMP),
      { slot: 'glow_ancient', node: 'glow' },
    );
  },
});
