// The cliff, simple (docs/game/compendium/ashen-marches.md#cliff, card M0.B5): the "Now" of its entry. A
// block of dark rock in three strata, each a little narrower at its top, so that a wall of cliffs shows
// ledges and joints; on it a cap of ash to the tile's edges with a jagged top, so that a mass of cliffs
// reads as one plateau; a spur or two of rock through the ash. Each variant splits the strata differently.
import { cone, defineAsset } from '@ww/assetkit';
import { ASSET_CONTRACT } from '@ww/shared/rules/assets';
import { frustum, heightTile } from '../../lib/ground';

const HEIGHT = ASSET_CONTRACT.cliffHeight;
/** Per variant: the strata's heights, bottom to top. */
const STRATA = [
  [0.95, 0.8, 0.7],
  [1.15, 0.6, 0.7],
  [0.7, 1.0, 0.75],
];
/** How far each stratum's top is drawn in from the tile's edge. */
const LEDGE = 0.035;
const CAP = 0.12;

export default defineAsset({
  id: 'cliff',
  category: 'terrain',
  size: [1, HEIGHT, 1],
  slots: ['cliff', 'ash'],
  variants: STRATA.length,
  build({ m, rng, variant }) {
    const rock = rng.fork('rock');
    const strata = STRATA[variant] ?? [0.8, 0.8, 0.8];
    let y = 0;
    for (const height of strata) {
      const inset = LEDGE * rock.range(0.6, 1.4);
      m.part(frustum(0.5, 0.5 - inset, height).translate([0, y, 0]), { slot: 'cliff' });
      y += height;
    }
    // The cap: its edges a little ragged, its inside gently heaped, so that a mass of cliffs is one plateau.
    const cap = rng.fork('cap');
    m.part(heightTile(3, (_x, _z, onEdge) => CAP + cap.range(0, onEdge ? 0.06 : 0.16)).translate([0, y, 0]), {
      slot: 'ash',
    });
    // A spur or two of rock through the ash, up to the cliff's full height.
    const spurs = rng.fork('spurs');
    for (let k = 0; k < 1 + (variant % 2); k++) {
      const [x, z] = [spurs.range(-0.25, 0.25), spurs.range(-0.25, 0.25)];
      const tall = HEIGHT - y - spurs.range(0, 0.1);
      m.part(cone(spurs.range(0.14, 0.2), tall, 4).rotate(spurs.range(0, 1.5)).translate([x, y, z]), {
        slot: 'cliff',
      });
    }
  },
});
