// Rubble on the ash (docs/game/compendium/ashen-marches.md#ash-rubble): what lies at the foot of a cliff and round a
// ruin: a few stones of different sizes, each a low faceted lump half sunk in the ash, and a shard of paving tipped
// among them. Scenery the client strews over the ground (apps/client, rendering/map/pieces.ts): low enough to walk
// through, never an obstacle. Each variant is its own throw of the same stones.
import { defineAsset, lathe, type PolyMesh, prism, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';

const SIZE: Vec3 = [1, 0.42, 1];
/** How far down each stone sits, so its foot is never seen. */
const SUNK = 0.05;

export default defineAsset({
  id: 'ash_rubble',
  category: 'prop',
  size: SIZE,
  slots: ['ruin', 'road'],
  variants: 5,
  build({ m, rng, variant }) {
    const throwOf = rng.fork('throw');
    const wear = rng.fork('wear');
    const stones = 4 + (variant % 3);
    const spin = throwOf.range(0, Math.PI * 2);
    for (let i = 0; i < stones; i++) {
      // The first is the big one, near the middle; the rest lie round it, smaller the further they rolled.
      const out = i === 0 ? throwOf.range(0, 0.1) : throwOf.range(0.2, 0.36);
      const a = spin + (i / stones) * Math.PI * 2 + throwOf.range(-0.5, 0.5);
      const r = i === 0 ? throwOf.range(0.2, 0.26) : throwOf.range(0.05, 0.12);
      const h = r * (i === 0 ? throwOf.range(1.25, 1.6) : throwOf.range(1, 1.6));
      const stone: PolyMesh = lathe(
        [
          [r * 0.85, 0],
          [r, h * 0.35],
          [r * 0.72, h * 0.8],
          [r * 0.25, h],
        ],
        { segments: 5 },
      )
        .jitter(wear, [r * 0.16, h * 0.1, r * 0.16])
        .ground()
        .rotate(throwOf.range(0, 6));
      m.part(clip(stone.translate([dsin(a) * out, -SUNK * (i === 0 ? 1 : 0.5), dcos(a) * out])), {
        slot: 'ruin',
      });
    }
    // The shard: a broken corner of a paving slab, one side up.
    const w = throwOf.range(0.16, 0.22);
    const shard = prism(
      [
        [-w, -w * 0.7],
        [w * 0.9, -w * 0.8],
        [w * 0.55, w * 0.35],
        [-w * 0.35, w * 0.8],
      ],
      0.07,
    );
    const a = spin + throwOf.range(2, 4);
    m.part(
      clip(
        shard
          .rotate(throwOf.range(0, 6), throwOf.range(0.15, 0.4), throwOf.range(-0.3, 0.3))
          .translate([dsin(a) * 0.24, 0.02, dcos(a) * 0.24]),
      ),
      { slot: 'road' },
    );
  },
});

/** Nothing under the ground or past the box. */
function clip(mesh: PolyMesh): PolyMesh {
  return mesh.map(([x, y, z]) => [
    Math.min(0.5, Math.max(-0.5, x)),
    Math.min(SIZE[1], Math.max(0, y)),
    Math.min(0.5, Math.max(-0.5, z)),
  ]);
}
