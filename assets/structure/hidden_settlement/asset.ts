// The hidden settlement, simple (docs/game/compendium/ashen-marches.md#hidden-settlement, card M2.B1): the "Now"
// of its entry. The last camp of survivors in a ruin: three small huts of stone with cloth roofs and a cloth
// awning on two poles each, turned to a ring of stones in the middle where a `glow_discovery` fire burns low
// on crossed logs (the `fire` node: where the client draws the column of light, M2.C3), a few crates, a
// broken wall at its back. The side towards the camera's corner (+x, +z) is left open, so the fire shows.
// `wake`: the fire rises, overshoots and settles tall.
import { box, cone, cylinder, defineAsset, type PolyMesh, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';

/** The fire's foot in the ring. */
const FIRE: Vec3 = [0, 0.1, 0];
/** The huts: where each stands and its turn to face the fire (yaw from +z towards the centre). */
const HUTS: [x: number, z: number, yaw: number][] = [
  [-2.3, -2, 0.855],
  [2.4, -1.8, -0.927],
  [-2.4, 2, 2.266],
];
/** The fire low (at rest), and risen. */
const low = { scale: 1, translate: [0, 0, 0] as Vec3 };
const risen = { scale: [1.35, 2.3, 1.35] as Vec3, translate: [0, 0.04, 0] as Vec3 };
const settled = { scale: [1.25, 2, 1.25] as Vec3, translate: [0, 0.03, 0] as Vec3 };

export default defineAsset({
  id: 'hidden_settlement',
  category: 'structure',
  size: [8, 3, 8],
  slots: ['ruin', 'cloth', 'dead_wood', 'glow_discovery'],
  nodes: { fire: FIRE },
  clips: {
    wake: {
      fire: [
        { t: 0, ...low },
        { t: 0.45, ...risen, ease: 'out-back' },
        { t: 0.75, ...settled },
        { t: 1, ...settled },
      ],
    },
  },
  build({ m, rng }) {
    const wear = rng.fork('wear');

    // The huts, each built facing +z, then turned to the fire and set in its place.
    for (const [x, z, yaw] of HUTS) {
      const place = (poly: PolyMesh) => poly.rotate(yaw).translate([x, 0, z]);
      // Low stone walls, the cloth roof as a flat pyramid, a dark doorway gap in the front wall.
      m.part(place(box([1.9, 1.15, 1.7]).translate([0, 0.575, 0]).jitter(wear, [0.03, 0, 0.03])), {
        slot: 'ruin',
      });
      m.part(
        place(
          cone(1.4, 0.85, 4)
            .rotate(Math.PI / 4)
            .scale([1, 1, 0.9])
            .translate([0, 1.15, 0]),
        ),
        { slot: 'cloth' },
      );
      // The awning over the door: a cloth sheet sloping from the roof's edge down to two poles.
      m.part(place(box([1.6, 0.06, 0.95]).rotate(0, 0.28, 0).translate([0, 1.25, 1.25])), { slot: 'cloth' });
      for (const px of [-0.72, 0.72])
        m.part(place(cylinder(0.06, 0.05, 1.15, 5).translate([px, 0, 1.65])), { slot: 'dead_wood' });
    }

    // The ring of stones round the fire, and the crossed logs in it.
    const stones = rng.fork('stones');
    const RING = 8;
    for (let i = 0; i < RING; i++) {
      const a = (Math.PI * 2 * i) / RING;
      m.part(
        box([0.32, stones.range(0.18, 0.28), 0.26])
          .rotate(a + stones.range(-0.2, 0.2))
          .ground()
          .translate([0.8 * dsin(a), 0, 0.8 * dcos(a)]),
        { slot: 'ruin' },
      );
    }
    for (const yaw of [0.6, -0.6])
      m.part(box([0.95, 0.14, 0.16]).rotate(yaw).translate([0, 0.07, 0]), { slot: 'dead_wood' });

    // The fire: a tall flame and a smaller one leaning off it.
    m.part(cone(0.32, 0.6, 5).translate(FIRE), { slot: 'glow_discovery', node: 'fire' });
    m.part(cone(0.18, 0.4, 5).rotate(0, 0.25, 0.3).translate([0.15, FIRE[1], 0.08]), {
      slot: 'glow_discovery',
      node: 'fire',
    });

    // Crates by the huts, one stacked; a broken wall at the camp's back.
    for (const [cx, cy, cz, s, yaw] of [
      [2.9, 0, 0.6, 0.6, 0.3],
      [2.95, 0.6, 0.6, 0.45, 0.7],
      [0.4, 0, -2.75, 0.55, -0.2],
    ] as const)
      m.part(
        box([s, s, s])
          .rotate(yaw)
          .translate([cx, cy + s / 2, cz]),
        { slot: 'dead_wood' },
      );
    m.part(box([2.6, 0.9, 0.4]).rotate(0.1).translate([0.2, 0.45, -3.6]).jitter(wear, [0.03, 0, 0.03]), {
      slot: 'ruin',
    });
    m.part(box([0.9, 0.5, 0.4]).rotate(0.1, 0, 0.3).translate([-1.6, 0.4, -3.5]), { slot: 'ruin' });
  },
});
