// Relic parts, imported (docs/game/compendium/ashen-marches.md#relic-parts, ADR 0027, card M5.B4): the AI draft
// (`draft/props/relic_parts.glb`: a toothed bronze wheel, a small cog and a runed rod bound across it) made into
// `source/relic_parts.glb` by `pnpm rework relic_parts`. It stands on its edge, facing +z (the draft's way: the
// simple one lay flat); `spin` turns it with a small bob.
import { defineAsset, type Vec3 } from '@ww/assetkit';
import { spinClip } from '../../lib/spin';

const SIZE: Vec3 = [0.4, 0.38, 0.09];
const BODY: Vec3 = [0, SIZE[1] / 2, 0];

export default defineAsset({
  id: 'relic_parts',
  category: 'pickup',
  size: SIZE,
  slots: ['gold'],
  nodes: { body: BODY },
  clips: { spin: spinClip(['body'], 0.04) },
  import: { slot: 'gold', node: 'body' },
});
