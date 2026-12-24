// The forgotten shrine, simple (docs/game/compendium/ashen-marches.md#forgotten-shrine, card M2.B1): the "Now"
// of its entry. A square stepped platform of the builders' stone, two broken pillars at its back (one standing
// near its full height, one snapped, its drum fallen on the platform), and an altar block at its heart with a
// muted-gold bowl holding a `glow_discovery` stone: the thing to find, at the top of the model so it shows
// over the ash. The client draws the tall column of light over the `glow` node (M2.C3). Front +z: the steps.
// `wake`: as the Wayfarer comes near, the altar grinds up a little and the stone lifts out of its bowl and
// swells (its light is the game's, by uniform); `spent`: from there the stone sinks back, small, an ember.
import { box, cylinder, defineAsset, lathe, type Vec3 } from '@ww/assetkit';

/** The platform's top: two steps. */
const TOP = 0.55;
/** The altar's foot on the platform, and the stone's seat in the bowl. */
const ALTAR: Vec3 = [0, TOP, -0.15];
const SEAT: Vec3 = [0, 1.72, -0.15];

/** The stone lifted and swollen: where `wake` ends and `spent` begins. */
const awake = { translate: [0, 0.32, 0] as Vec3, scale: 1.35, rotate: [0.6, 0, 0] as Vec3 };
const raised = { translate: [0, 0.06, 0] as Vec3 };
/** At rest, said outright (a key must set something). */
const still = { translate: [0, 0, 0] as Vec3, scale: 1, rotate: [0, 0, 0] as Vec3 };

export default defineAsset({
  id: 'forgotten_shrine',
  category: 'structure',
  size: [4, 4, 4],
  slots: ['ruin', 'ruin_dark', 'gold', 'glow_discovery'],
  nodes: { altar: ALTAR, glow: SEAT },
  clips: {
    wake: {
      altar: [
        { t: 0, translate: still.translate },
        { t: 0.35, ...raised, ease: 'out-back' },
        { t: 1, ...raised },
      ],
      glow: [
        { t: 0, ...still },
        { t: 0.15, ...still },
        { t: 0.7, ...awake, ease: 'out-back' },
        { t: 1, ...awake },
      ],
    },
    spent: {
      altar: [
        { t: 0, ...raised },
        { t: 0.6, translate: [0, -0.02, 0] },
        { t: 1, translate: [0, -0.02, 0] },
      ],
      glow: [
        { t: 0, ...awake },
        { t: 0.7, translate: [0, -0.12, 0], scale: 0.5, rotate: [0.9, 0, 0] },
        { t: 1, translate: [0, -0.12, 0], scale: 0.5, rotate: [0.9, 0, 0] },
      ],
    },
  },
  build({ m, rng }) {
    const wear = rng.fork('wear');
    // The two steps of the platform, the lower one dark and worn at its corners.
    m.part(box([3.9, 0.3, 3.9]).translate([0, 0.15, 0]).jitter(wear, [0.04, 0, 0.04]), { slot: 'ruin_dark' });
    m.part(box([3.5, 0.25, 3.4]).translate([0, 0.425, -0.15]), { slot: 'ruin' });
    // A cracked slab lifted at the front step's corner.
    m.part(box([0.7, 0.12, 0.5]).rotate(0.3, 0.12, 0.08).translate([1.3, 0.33, 1.6]), { slot: 'ruin' });

    // The pillars at the back corners on square bases: the left one tall, its top broken on a slant; the
    // right one snapped low, its drum fallen on the platform behind the altar.
    for (const x of [-1.45, 1.45])
      m.part(box([0.75, 0.3, 0.75]).translate([x, TOP + 0.15, -1.45]), { slot: 'ruin_dark' });
    m.part(cylinder(0.32, 0.28, 2.6, 8).translate([-1.45, TOP + 0.3, -1.45]), { slot: 'ruin' });
    m.part(
      cylinder(0.3, 0.27, 0.5, 8)
        .rotate(0, 0.25, -0.2)
        .translate([-1.43, TOP + 2.85, -1.45]),
      {
        slot: 'ruin',
      },
    );
    m.part(cylinder(0.32, 0.3, 1.1, 8).translate([1.45, TOP + 0.3, -1.45]), { slot: 'ruin' });
    m.part(
      cylinder(0.29, 0.29, 1, 8)
        .rotate(0.9, Math.PI / 2, 0)
        .translate([0.75, TOP + 0.29, -0.75]),
      { slot: 'ruin' },
    );

    // The altar: a block on a dark foot, a slab on top, and the gold bowl on the slab.
    const altar = (poly: Parameters<typeof m.part>[0], slot: 'ruin' | 'ruin_dark' | 'gold') =>
      m.part(poly.translate(ALTAR), { slot, node: 'altar' });
    altar(box([1.3, 0.2, 1]).translate([0, 0.1, 0]), 'ruin_dark');
    altar(box([1, 0.75, 0.75]).translate([0, 0.575, 0]), 'ruin');
    altar(box([1.35, 0.16, 1.05]).translate([0, 1.03, 0]), 'ruin_dark');
    altar(
      lathe(
        [
          [0.22, 0],
          [0.45, 0.14],
          [0.5, 0.2],
        ],
        { segments: 8 },
      ).translate([0, 1.11, 0]),
      'gold',
    );

    // The stone in the bowl: a tall cut crystal, sitting on its seat.
    m.part(
      lathe(
        [
          [0, 0],
          [0.36, 0.4],
          [0.27, 0.9],
          [0, 1.2],
        ],
        { segments: 6 },
      ).translate(SEAT),
      { slot: 'glow_discovery', node: 'glow' },
    );
  },
});
