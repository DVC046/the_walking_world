// The crystal lens, imported (docs/game/compendium/ashen-marches.md#crystal-lens, ADR 0027, card M5.B4): the AI
// draft (`draft/props/crystal_lens.glb`: a teal crystal disc in an engraved gold frame) made into
// `source/crystal_lens.glb` by `pnpm rework crystal_lens`; the relic carried in both hands to the colossus. Its
// teal goes on `glow_energy` (the strong glow), the frame on `gold`; the middle on its own node (`lens`).
// `spin` turns frame and lens as one about the vertical, with a small bob.
import { defineAsset, type Vec3 } from '@ww/assetkit';
import { spinClip } from '../../lib/spin';

const RADIUS = 0.25;
const CENTRE: Vec3 = [0, RADIUS, 0];
/** The crystal inside the frame. */
const INNER = 0.17;

export default defineAsset({
  id: 'crystal_lens',
  category: 'pickup',
  size: [0.5, 0.5, 0.1],
  slots: ['gold', 'glow_energy'],
  nodes: { body: CENTRE, lens: CENTRE },
  clips: { spin: spinClip(['body', 'lens'], 0.05) },
  import: {
    slot: 'gold',
    glow: { slot: 'glow_energy', hues: [150, 210] },
    node: 'body',
    regions: { lens: { min: [-INNER, RADIUS - INNER, -0.05], max: [INNER, RADIUS + INNER, 0.05] } },
  },
});
