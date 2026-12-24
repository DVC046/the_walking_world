// The crystal lens, simple (docs/game/compendium/ashen-marches.md#crystal-lens, card M2.B2): the "Now" of its
// entry, the relic carried in both hands to the colossus. A gold ring standing on its edge, facing +z, and a
// flat teal disc in it on its own node (`lens`, the strong glow); the largest pickup, the only one upright.
// `spin` turns ring and lens as one about the vertical, with a small bob.
import { cylinder, defineAsset, lathe, type Vec3 } from '@ww/assetkit';
import { spinClip } from '../../lib/spin';

const RADIUS = 0.25;
/** The ring's section: a triangle, inner edge to outer and back, `DEPTH` deep. */
const DEPTH = 0.07;
const RIM = 0.05;
const CENTRE: Vec3 = [0, RADIUS, 0];

/** A shape turned about +Y, stood up to face +z and centred on the ring's centre. */
const upright = (mesh: ReturnType<typeof lathe>, depth: number) =>
  mesh
    .translate([0, -depth / 2, 0])
    .rotate(0, Math.PI / 2)
    .translate(CENTRE);

export default defineAsset({
  id: 'crystal_lens',
  category: 'pickup',
  size: [0.5, 0.5, 0.1],
  slots: ['gold', 'glow_energy'],
  nodes: { body: CENTRE, lens: CENTRE },
  clips: { spin: spinClip(['body', 'lens'], 0.05) },
  build({ m }) {
    const ring = lathe(
      [
        [RADIUS - RIM, 0],
        [RADIUS, DEPTH / 2],
        [RADIUS - RIM, DEPTH],
        [RADIUS - RIM, 0],
      ],
      { segments: 8, caps: false },
    );
    m.part(upright(ring, DEPTH), { slot: 'gold', node: 'body' });
    m.part(upright(cylinder(RADIUS - RIM + 0.005, RADIUS - RIM + 0.005, 0.035, 8), 0.035), {
      slot: 'glow_energy',
      node: 'lens',
    });
  },
});
