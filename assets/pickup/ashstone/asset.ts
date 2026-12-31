// Ashstone, imported (docs/game/compendium/ashen-marches.md#ashstone, ADR 0027, card M5.B3): the AI draft
// (`draft/props/ashstone.glb`: a low heap of dark stones split by amber cracks) made into
// `source/ashstone.glb` by `pnpm rework ashstone`. The cracks' amber goes on `glow_ancient`, which the
// game lights; the rest on `stone_dark`. All of it rides `body`, which `spin` turns slowly with a small
// bob: a stone, not a spark.
import { defineAsset, type Vec3 } from '@ww/assetkit';
import { spinClip } from '../../lib/spin';

const BODY: Vec3 = [0, 0.11, 0];

export default defineAsset({
  id: 'ashstone',
  category: 'pickup',
  size: [0.35, 0.22, 0.35],
  slots: ['stone_dark', 'glow_ancient'],
  nodes: { body: BODY },
  clips: { spin: spinClip(['body'], 0.04) },
  import: { slot: 'stone_dark', glow: { slot: 'glow_ancient', hues: [10, 50] }, node: 'body' },
});
