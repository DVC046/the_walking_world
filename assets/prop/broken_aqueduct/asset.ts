// The broken aqueduct, imported (docs/game/compendium/ashen-marches.md#broken-aqueduct, ADR 0027, card M5.B4): the
// AI draft (`draft/props/broken_aqueduct.glb`) made into `source/broken_aqueduct.glb` by `pnpm rework
// broken_aqueduct`. A landmark (docs/game/01-world.md#landmarks) on a map's `L` anchor, its length along x.
import { defineAsset } from '@ww/assetkit';

export default defineAsset({
  id: 'broken_aqueduct',
  category: 'prop',
  size: [7, 7, 2],
  slots: ['ruin'],
  import: { slot: 'ruin' },
});
