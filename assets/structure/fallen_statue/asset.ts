// The fallen statue, imported (docs/game/compendium/ashen-marches.md#fallen-statue, ADR 0027, card M5.B4): the AI
// draft (`draft/props/fallen_statue.glb`) made into `source/fallen_statue.glb` by `pnpm rework fallen_statue`.
// A landmark (docs/game/01-world.md#landmarks) on a map's `L` anchor, 5.5 m high so it shows over the cliffs.
import { defineAsset } from '@ww/assetkit';

export default defineAsset({
  id: 'fallen_statue',
  category: 'structure',
  size: [3.4, 5.5, 3.4],
  slots: ['stone'],
  import: { slot: 'stone', triangles: 9_000, texture: 512 },
});
