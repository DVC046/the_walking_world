// The fallen statue, imported (docs/game/compendium/ashen-marches.md#fallen-statue, ADR 0027, card M5.B4): the AI draft
// (`draft/props/fallen_statue.glb`), a broken colossus kneeling with its own head in its lap, carved and baked
// (docs/systems/reworks.md#carving) by `pnpm rework fallen_statue`, on a plinth from code that lifts it over the cliffs.
// A landmark (docs/game/01-world.md#landmarks) on a map's `L` anchor.
import { bevelBox, defineAsset } from '@ww/assetkit';

/** The plinth's steps, from the ground: half sides and height, in m. */
const STEPS = [
  [1.7, 0.45],
  [1.52, 1.0],
  [1.64, 0.22],
] as const;
const TOP = STEPS.reduce((sum, [, h]) => sum + h, 0);

export default defineAsset({
  id: 'fallen_statue',
  category: 'structure',
  size: [3.4, 5.6, 3.4],
  slots: ['stone', 'ruin'],
  build({ m }) {
    let y = 0;
    for (const [half, h] of STEPS) {
      m.part(bevelBox([half * 2 - 0.02, h, half * 2 - 0.02], 0.05).translate([0, y + h / 2, 0]), {
        slot: 'ruin',
      });
      y += h;
    }
  },
  import: {
    slot: 'stone',
    shift: [0, TOP - 0.02, 0],
    triangles: 6_000,
    texture: 1024,
    carve: { voxel: 0.025 },
  },
});
