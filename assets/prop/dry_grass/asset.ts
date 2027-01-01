// A tuft of dry grass (docs/game/compendium/ashen-marches.md#dry-grass): blades leaning out from one root, the outer
// ones lower, each a thin three-sided spike. Scenery the client strews over the ash and bends before the wind (the
// higher the further: apps/client, rendering/map/Ground.tsx). Each variant is its own tuft.
import { cone, defineAsset, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';

const SIZE: Vec3 = [0.7, 0.55, 0.7];

export default defineAsset({
  id: 'dry_grass',
  category: 'prop',
  size: SIZE,
  slots: ['dry_grass'],
  variants: 4,
  build({ m, rng, variant }) {
    const grown = rng.fork('blades');
    const blades = 11 + variant * 2;
    for (let i = 0; i < blades; i++) {
      const k = i / (blades - 1);
      const a = i * 2.4 + grown.range(-0.3, 0.3);
      // From the middle, upright and tall, out to the rim, leaning and short.
      const lean = 0.03 + k * 0.24 + grown.range(0, 0.04);
      const h = 0.53 - k * 0.24 - grown.range(0, 0.08);
      const root = 0.02 + k * 0.05;
      const wide = grown.range(0.013, 0.02);
      const blade = cone(wide, h, 3)
        .rotate(a)
        .map(([x, y, z]) => {
          // It bows: further out the higher it is.
          const t = y / h;
          return [
            x + dsin(a) * (root + lean * t * t),
            y * (1 - 0.18 * k * t),
            z + dcos(a) * (root + lean * t * t),
          ];
        });
      m.part(blade, { slot: 'dry_grass' });
    }
  },
});
