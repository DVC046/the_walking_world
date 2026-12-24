// Relic parts, simple (docs/game/compendium/ashen-marches.md#relic-parts, card M2.B2): the "Now" of its
// entry. A five-toothed gold cog lying flat and a short bronze rod laid across it, corner to corner: from
// the game camera the teeth read round the rod. `spin` turns it with a small bob.
import { cylinder, defineAsset, prism, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { spinClip } from '../../lib/spin';

const TEETH = 5;
const OUTER = 0.17;
const INNER = 0.125;
const THICK = 0.05;
const ROD = { radius: 0.032, length: 0.4 };
const BODY: Vec3 = [0, 0.06, 0];

/** The cog seen from above: a flat-topped tooth, a notch between, round (three points a tooth: the budget). */
const COG = Array.from({ length: TEETH * 3 }, (_, i): [number, number] => {
  const a = (Math.PI * 2 * (Math.floor(i / 3) + ([0, 0.25, 0.75][i % 3] as number))) / TEETH;
  const r = i % 3 === 0 ? INNER : OUTER;
  return [r * dsin(a), r * dcos(a)];
});

export default defineAsset({
  id: 'relic_parts',
  category: 'pickup',
  size: [0.4, 0.12, 0.4],
  slots: ['ancient_metal', 'gold'],
  nodes: { body: BODY },
  clips: { spin: spinClip(['body'], 0.04) },
  build({ m }) {
    m.part(prism(COG, THICK), { slot: 'gold', node: 'body' });
    // The rod lies along the diagonal, resting on the cog.
    const rod = cylinder(ROD.radius, ROD.radius, ROD.length, 5)
      .translate([0, -ROD.length / 2, 0])
      .rotate(Math.PI / 4, Math.PI / 2)
      .translate([0, THICK + ROD.radius * 0.8, 0]);
    m.part(rod, { slot: 'ancient_metal', node: 'body' });
  },
});
