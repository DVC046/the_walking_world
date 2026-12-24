// Ashstone, simple (docs/game/compendium/ashen-marches.md#ashstone, card M2.B2): the "Now" of its entry. A
// dark faceted lump of the colossus's own stone, six-sided and squat, with an amber seam round its widest
// band (a ring a hair proud of the stone, so it shows from every side and from above). `spin` turns it
// slowly with a small bob: a stone, not a spark.
import { defineAsset, lathe, type Vec3 } from '@ww/assetkit';
import { spinClip } from '../../lib/spin';

/** The lump's profile, [radius, height] from the floor up: a wide waist low down, a blunt top. */
const LUMP: [number, number][] = [
  [0.13, 0],
  [0.175, 0.085],
  [0.11, 0.19],
  [0, 0.22],
];
const BODY: Vec3 = [0, 0.11, 0];

export default defineAsset({
  id: 'ashstone',
  category: 'pickup',
  size: [0.35, 0.22, 0.35],
  slots: ['stone_dark', 'glow_ancient'],
  nodes: { body: BODY },
  clips: { spin: spinClip(['body'], 0.04) },
  build({ m }) {
    const on = (slot: 'stone_dark' | 'glow_ancient') => ({ slot, node: 'body' });
    m.part(lathe(LUMP, { segments: 6 }).scale([1, 1, 0.9]), on('stone_dark'));
    // The seam: an open band round the waist, just outside the facets it crosses.
    const seam = lathe(
      [
        [0.168, 0.06],
        [0.182, 0.085],
        [0.16, 0.11],
      ],
      { segments: 6, caps: false },
    ).scale([1, 1, 0.9]);
    m.part(seam, on('glow_ancient'));
  },
});
