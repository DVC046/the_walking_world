// The Resonance Fragment, simple (docs/game/compendium/ashen-marches.md#resonance-fragment, card M2.B2): the
// "Now" of its entry. A small elongated teal octahedron, all light, standing on its lower point; `spin`
// turns it and bobs it up a hand's width, the most restless of the four pickups (it is the commonest, and
// what drifts to the Wayfarer). Its soft light is the game's, by the slot.
import { defineAsset, lathe, type Vec3 } from '@ww/assetkit';
import { spinClip } from '../../lib/spin';

const HEIGHT = 0.25;
const RADIUS = 0.08;
/** Turns and bobs about its middle. */
const BODY: Vec3 = [0, HEIGHT / 2, 0];

export default defineAsset({
  id: 'resonance_fragment',
  category: 'pickup',
  size: [0.12, HEIGHT, 0.12],
  slots: ['glow_energy'],
  nodes: { body: BODY },
  clips: { spin: spinClip(['body'], 0.1) },
  build({ m }) {
    // Four sides: a point, a square girdle, a point; turned an eighth so a corner faces the camera.
    const shard = lathe(
      [
        [0, 0],
        [RADIUS, HEIGHT * 0.45],
        [0, HEIGHT],
      ],
      { segments: 4 },
    ).rotate(Math.PI / 4);
    m.part(shard, { slot: 'glow_energy', node: 'body' });
  },
});
