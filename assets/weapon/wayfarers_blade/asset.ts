// The Wayfarer's blade, simple (docs/game/compendium/wayfarer.md#the-wayfarers-blade, card M0.B5): the
// "Now" of its entry. An attachment's +Y runs along its socket's direction (docs/systems/assets.md#sockets-and-attachments),
// so the blade points +Y from its pommel at the origin; the Wayfarer's `hand_r` turns it forward. A
// round pommel, a grip, a short guard, a long thin flat blade with a pointed tip, and a glowing line
// along it on its own node (`edge`), which `swing` stretches a little as the arm sweeps.
import { defineAsset, type Vec3 } from '@ww/assetkit';

const GRIP = 0.17;
const GUARD = 0.035;
const BLADE = 0.78;
const TIP = 0.11;
const WIDTH = 0.06;
const THIN = 0.014;
const EDGE_FROM = GRIP + GUARD + 0.04;
const EDGE_TO = GRIP + GUARD + BLADE - 0.02;
const EDGE_PIVOT: Vec3 = [0, (EDGE_FROM + EDGE_TO) / 2, 0];

export default defineAsset({
  id: 'wayfarers_blade',
  category: 'weapon',
  size: [0.16, GRIP + GUARD + BLADE + TIP, 0.06],
  slots: ['metal', 'glow_energy'],
  on: ['hand_r'],
  nodes: { edge: EDGE_PIVOT },
  clips: {
    // The glow runs out a little along the blade as it sweeps, and back.
    swing: {
      edge: [
        { t: 0, scale: 1 },
        { t: 0.4, scale: [1, 1.12, 1], ease: 'out-back' },
        { t: 1, scale: 1 },
      ],
    },
  },
  import: {
    slot: 'metal',
    // The draft leans to the right in its picture: stood up along +Y, the pommel on the floor.
    rotate: [0, 0, 0.607],
    glow: { slot: 'glow_energy', hues: [150, 200], node: 'edge' },
  },
});
