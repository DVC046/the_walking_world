// The broken pillar, imported (docs/game/compendium/ashen-marches.md#broken-pillar, ADR 0027, card M5.B3): the
// AI draft (`draft/props/broken_pillar.glb`: a fluted column on a square plinth, its top drum slipped, a
// carved band of walking figures) made into `source/broken_pillar.glb` by `pnpm rework broken_pillar`.
// The legend's `w` cell alone (docs/game/06-maps.md#the-legend): a ruin cell with no ruin beside it to
// make a wall with. Its texture carries the dark stone the simple one had on `ruin_dark`.
import { defineAsset } from '@ww/assetkit';

export default defineAsset({
  id: 'broken_pillar',
  category: 'prop',
  size: [1, 2.2, 1],
  slots: ['ruin'],
  import: { slot: 'ruin' },
});
