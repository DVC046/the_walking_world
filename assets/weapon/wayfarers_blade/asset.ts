// The Wayfarer's blade, simple (docs/game/compendium/wayfarer.md#the-wayfarers-blade, card M0.B5): the
// "Now" of its entry. An attachment's +Y runs along its socket's direction (docs/systems/assets.md#sockets-and-attachments),
// so the blade points +Y from its pommel at the origin; the Wayfarer's `hand_r` turns it forward. A
// round pommel, a grip, a short guard, a long thin flat blade with a pointed tip, and a glowing line
// along it on its own node (`edge`), which `swing` stretches a little as the arm sweeps.
import { box, cylinder, defineAsset, prism, type Vec3 } from '@ww/assetkit';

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
  build({ m }) {
    const metal = { slot: 'metal' } as const;
    m.part(cylinder(0.03, 0.03, 0.04, 6), metal); // the pommel
    m.part(cylinder(0.018, 0.022, GRIP - 0.04, 6).translate([0, 0.04, 0]), metal);
    m.part(box([0.16, GUARD, 0.05]).translate([0, GRIP + GUARD / 2, 0]), metal);
    m.part(box([WIDTH, BLADE, THIN]).translate([0, GRIP + GUARD + BLADE / 2, 0]), metal);
    // The tip: a flat triangle (a prism's outline turned from the floor to stand along +Y).
    m.part(
      prism(
        [
          [-WIDTH / 2, 0],
          [WIDTH / 2, 0],
          [0, TIP],
        ],
        THIN,
      )
        .rotate(0, -Math.PI / 2)
        .translate([0, GRIP + GUARD + BLADE, THIN / 2]),
      metal,
    );
    m.part(box([0.014, EDGE_TO - EDGE_FROM, THIN + 0.006]).translate(EDGE_PIVOT), {
      slot: 'glow_energy',
      node: 'edge',
    });
  },
});
