// The ruined wall, imported (docs/game/compendium/ashen-marches.md#ruined-wall, ADR 0027, card M5.B4): the AI
// draft (`draft/props/ruin_wall.glb`) made into `source/ruin_wall.glb` by `pnpm rework ruin_wall`. The
// legend's `w` cell (docs/game/06-maps.md#the-legend): one wall along a pair of them. Its texture carries
// the dark stone the simple one had on `ruin_dark`.
import { defineAsset } from '@ww/assetkit';

export default defineAsset({
  id: 'ruin_wall',
  category: 'prop',
  size: [2, 2, 0.6],
  slots: ['ruin'],
  import: { slot: 'ruin' },
});
