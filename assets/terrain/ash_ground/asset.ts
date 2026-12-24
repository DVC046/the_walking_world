// Ash ground, simple (docs/game/compendium/ashen-marches.md#ash-ground, card M0.B5): the "Now" of its
// entry. A thin slab of ash whose inside is gently bumped while its edges stay at SURFACE, so that any
// two tiles, of any variant, meet without a step or a gap; tufts of dry grass, more on each variant.
import { cone, defineAsset, type PolyMesh } from '@ww/assetkit';
import type { Rng } from '@ww/shared';
import { heightTile, SURFACE } from '../../lib/ground';

/** A tuft of `blades` thin three-sided blades leaning out from (x, z), the tallest `height` high. */
function tuft(rng: Rng, x: number, z: number, blades: number, height: number): PolyMesh[] {
  return Array.from({ length: blades }, (_, k) => {
    const turn = (Math.PI * 2 * k) / blades + rng.range(-0.4, 0.4);
    const tall = height * (k === 0 ? 1 : rng.range(0.6, 0.9));
    return cone(0.025, tall, 3)
      .rotate(0, rng.range(0.15, 0.45))
      .rotate(turn)
      .translate([x, SURFACE - 0.01, z]);
  });
}

/** Per variant: the tufts as [x, z, blades, height]; the first is the plainest. */
const TUFTS: [number, number, number, number][][] = [
  [[0.22, -0.18, 3, 0.15]],
  [
    [-0.25, 0.2, 4, 0.2],
    [0.28, -0.3, 3, 0.13],
  ],
  [
    [0.05, 0.1, 4, 0.22],
    [-0.2, -0.05, 3, 0.18],
    [0.3, 0.32, 3, 0.15],
  ],
];

export default defineAsset({
  id: 'ash_ground',
  category: 'terrain',
  size: [1, 0.24, 1],
  slots: ['ash', 'dry_grass'],
  variants: TUFTS.length,
  build({ m, rng, variant }) {
    const bumps = rng.fork('bumps');
    m.part(
      heightTile(4, (_x, _z, onEdge) => (onEdge ? SURFACE : SURFACE + bumps.range(-0.012, 0.02))),
      { slot: 'ash' },
    );
    const grass = rng.fork('grass');
    for (const [x, z, blades, height] of TUFTS[variant] ?? [])
      for (const blade of tuft(grass, x, z, blades, height)) m.part(blade, { slot: 'dry_grass' });
  },
});
