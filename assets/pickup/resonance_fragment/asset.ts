// The Resonance Fragment, imported (docs/game/compendium/ashen-marches.md#resonance-fragment, ADR 0027, card M5.B4):
// the AI draft (`draft/props/resonance_fragment.glb`) made into `source/resonance_fragment.glb` by `pnpm rework
// resonance_fragment`. All light, on `glow_energy`; `spin` turns it and bobs it up a hand's width, the most
// restless of the four pickups (it is the commonest, and what drifts to the Wayfarer).
import { defineAsset, type Vec3 } from '@ww/assetkit';
import { spinClip } from '../../lib/spin';

const HEIGHT = 0.25;
/** Turns and bobs about its middle. */
const BODY: Vec3 = [0, HEIGHT / 2, 0];

export default defineAsset({
  id: 'resonance_fragment',
  category: 'pickup',
  size: [0.12, HEIGHT, 0.12],
  slots: ['glow_energy'],
  nodes: { body: BODY },
  clips: { spin: spinClip(['body'], 0.1) },
  import: { slot: 'glow_energy', node: 'body' },
});
