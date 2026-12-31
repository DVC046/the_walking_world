// The ancient workshop, imported (docs/game/compendium/ashen-marches.md#ancient-workshop, ADR 0027, card M5.B9): the
// AI draft (`draft/environment/ancient_workshop.glb`: a stone house of the Keepers under a broken gabled roof, a bronze
// door in a round arch, a timber porch over a bench of gears and lenses, rubble round it) made into
// `source/ancient_workshop.glb` by `pnpm rework ancient_workshop`; the hidden workshop's model too
// (`discoveries/hidden_workshop.json`). Its two teal lamps, either side of the door, are its light (`glow_ancient`,
// a few hundred of the draft's two million triangles, locked through the simplifier): the one by the door on `glow`,
// where the client draws the column of light (M2.C3), the other on `lamp`, each grown whole about its back. Front +z:
// the door. `open`: the door slides
// into the wall and the lamps flare; `spent`: the door stays open and the lamps sink to embers.
import { defineAsset, type Vec3 } from '@ww/assetkit';

/** The door's foot in its arch (it slides along −x into the wall), and the two lamps' backs on the wall (the draft's, fitted). */
const DOOR: Vec3 = [-0.4, 0, -0.6];
const LAMP_BY_DOOR: Vec3 = [0.46, 1.47, -0.45];
const LAMP_LEFT: Vec3 = [-1.45, 1.3, -0.33];
/**
 * The lamps grown whole (bronze, panes and heart): the draft's are 0.25 m wide, a few pixels from the game's camera;
 * grown, the large lamp the contract asks for, ~0.7 m wide (sites.test: a site's light shows, here with a little to spare).
 */
const LAMP_GROWN = 2.9;

/** The door slid into the wall; the lamps flared, then dimmed. */
const slid = { translate: [-0.85, 0, 0] as Vec3 };
const shut = { translate: [0, 0, 0] as Vec3 };
const lit = { scale: 1, translate: [0, 0, 0] as Vec3 };
const flared = { scale: 1.3, translate: [0, 0.03, 0] as Vec3 };
const ember = { scale: 0.55, translate: [0, -0.04, 0] as Vec3 };

/** A lamp's keys: flaring as the door opens, sinking to an ember once spent. */
const flare = [
  { t: 0, ...lit },
  { t: 0.5, ...flared, ease: 'out-back' as const },
  { t: 1, ...flared },
];
const sink = [
  { t: 0, ...flared },
  { t: 0.7, ...ember },
  { t: 1, ...ember },
];

export default defineAsset({
  id: 'ancient_workshop',
  category: 'structure',
  size: [6, 4, 5],
  slots: ['ruin', 'glow_ancient'],
  nodes: { door: DOOR, glow: LAMP_BY_DOOR, lamp: LAMP_LEFT },
  clips: {
    open: {
      door: [
        { t: 0, ...shut },
        { t: 0.1, ...shut },
        { t: 0.75, ...slid, ease: 'out-back' },
        { t: 1, ...slid },
      ],
      glow: flare,
      lamp: flare,
    },
    spent: {
      door: [
        { t: 0, ...slid },
        { t: 1, ...slid },
      ],
      glow: sink,
      lamp: sink,
    },
  },
  import: {
    slot: 'ruin',
    glow: { slot: 'glow_ancient', hues: [160, 205] },
    // The lamps (boxes clear of the wall behind them), then the door in its arch; a stray glint stays on the body.
    regions: {
      glow: { min: [0.33, 1.28, -0.48], max: [0.6, 1.7, -0.1], scale: LAMP_GROWN },
      lamp: { min: [-1.6, 1.05, -0.35], max: [-1.3, 1.58, 0], scale: LAMP_GROWN },
      door: { min: [-0.8, 0.02, -0.95], max: [0.02, 1.85, -0.45] },
    },
  },
});
