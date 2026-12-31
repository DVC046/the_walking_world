// The dead tree, imported (docs/game/compendium/ashen-marches.md#dead-tree, ADR 0027, card M5.B4): the AI
// draft (`draft/props/dead_tree.glb`) made into `source/dead_tree.glb` by `pnpm rework dead_tree`.
import { defineAsset } from '@ww/assetkit';

export default defineAsset({
  id: 'dead_tree',
  category: 'prop',
  size: [3.2, 3.6, 2.5],
  slots: ['dead_wood'],
  import: { slot: 'dead_wood' },
});
