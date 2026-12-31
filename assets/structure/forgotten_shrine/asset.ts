// The forgotten shrine, imported (docs/game/compendium/ashen-marches.md#forgotten-shrine, ADR 0027, card M5.B4): the
// AI draft (`draft/environment/forgotten_shrine.glb`: worn steps, two columns carved with standing figures, an altar
// with a gold bowl) made into `source/forgotten_shrine.glb` by `pnpm rework forgotten_shrine`. The bowl's gold is the
// light (`glow_discovery`, on the `glow` node): the thing to find, a bowl of light, where the client draws its column
// (M2.C3); the altar under it on `altar`. Front +z: the steps. `wake`: as the Wayfarer comes near, the altar grinds
// up a little and the bowl lifts and swells (its light is the game's, by uniform); `spent`: it sinks back, small.
import { defineAsset, type Vec3 } from '@ww/assetkit';

/** The platform's top. */
const TOP = 0.58;
/** The altar's foot on the platform, and the bowl's on the altar (the draft's, fitted to 4 m deep). */
const ALTAR: Vec3 = [0, TOP, -0.37];
const SEAT: Vec3 = [0, 1.1, -0.37];
/** The stone lifted and swollen: where `wake` ends and `spent` begins. */
const awake = { translate: [0, 0.32, 0] as Vec3, scale: 1.35, rotate: [0.6, 0, 0] as Vec3 };
const raised = { translate: [0, 0.06, 0] as Vec3 };
/** At rest, said outright (a key must set something). */
const still = { translate: [0, 0, 0] as Vec3, scale: 1, rotate: [0, 0, 0] as Vec3 };

export default defineAsset({
  id: 'forgotten_shrine',
  category: 'structure',
  size: [4, 4, 4],
  slots: ['ruin', 'glow_discovery'],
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
  import: {
    slot: 'ruin',
    glow: { slot: 'glow_discovery', hues: [15, 60] },
    // Seen a few hundred pixels wide at most: half the budget's texture, a quarter of the download.
    texture: 1024,
    // The bowl, then the altar block under it; the rest (platform, steps, columns) on the body.
    regions: {
      glow: { min: [-0.6, 1.1, -0.9], max: [0.6, 1.6, 0.3] },
      altar: { min: [-0.62, TOP, -0.9], max: [0.62, 1.1, 0.12] },
    },
  },
});
