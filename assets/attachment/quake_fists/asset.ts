// Quake Fists, simple (docs/game/compendium/colossus.md#quake-fists, card M4.B1): the "Now" of its entry,
// Stone Knuckles grown (the rank after them). On `arm_l`/`arm_r` its +Y runs out of the side of each fist
// (docs/systems/assets.md#sockets-and-attachments): four tall dark stone blocks, two gold bands, and between
// the blocks a cross of `glow_energy` seams on their own node (`glow`), which `charge` swells out of the
// stone through the Groundbreaker's wind-up. The room is 1.8 × 1 × 2 (last_pilgrim's sockets).
import { bevelBox, box, defineAsset, type Vec3 } from '@ww/assetkit';

/** The guard's width (up the fist), depth (along it) and the blocks' height out of the fist. */
const WIDE = 1.6;
const DEEP = 1.8;
const HIGH = 0.8;
/** Each block, and the seam between the four. */
const BLOCK: [number, number] = [0.64, 0.74];
const GAP = 0.14;
const BAND = { high: 0.1, thick: 0.05, at: [0.14, 0.46] };
/** The seams stop short of the blocks' tops; they swell from their base. */
const SEAM = HIGH - 0.12;
const GLOW: Vec3 = [0, 0, 0];

export default defineAsset({
  id: 'quake_fists',
  category: 'attachment',
  size: [WIDE, HIGH, DEEP],
  slots: ['stone_dark', 'gold', 'glow_energy'],
  on: ['arm_l', 'arm_r'],
  nodes: { glow: GLOW },
  clips: {
    // The seams brighten as the fists rise: they swell out between the blocks, hold, and sink back.
    charge: {
      glow: [
        { t: 0, scale: 1 },
        { t: 0.6, scale: [1.15, 1.25, 1.15], ease: 'out-back' },
        { t: 0.85, scale: [1.15, 1.25, 1.15] },
        { t: 1, scale: 1 },
      ],
    },
  },
  build({ m, rng }) {
    const wear = rng.fork('wear');
    const x = (BLOCK[0] + GAP) / 2;
    const z = (BLOCK[1] + GAP) / 2;
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      const high = HIGH - wear.range(0, 0.1);
      const block = bevelBox([BLOCK[0], high, BLOCK[1]], 0.12).jitter(wear, [0.02, 0, 0.02]);
      m.part(block.translate([sx * x, high / 2, sz * z]), { slot: 'stone_dark' });
    }
    // Two gold bands round the blocks.
    const outX = x + BLOCK[0] / 2 + BAND.thick / 2;
    const outZ = z + BLOCK[1] / 2 + BAND.thick / 2;
    const gold = { slot: 'gold' } as const;
    for (const at of BAND.at) {
      const y = at + BAND.high / 2;
      m.part(box([2 * outX + BAND.thick, BAND.high, BAND.thick]).translate([0, y, outZ]), gold);
      m.part(box([2 * outX + BAND.thick, BAND.high, BAND.thick]).translate([0, y, -outZ]), gold);
      m.part(box([BAND.thick, BAND.high, 2 * outZ - BAND.thick]).translate([outX, y, 0]), gold);
      m.part(box([BAND.thick, BAND.high, 2 * outZ - BAND.thick]).translate([-outX, y, 0]), gold);
    }
    // The seams: a cross of thin light between the blocks, from the fist out.
    const glow = { slot: 'glow_energy', node: 'glow' } as const;
    m.part(box([GAP * 0.6, SEAM, 2 * z + BLOCK[1] - 0.1]).translate([0, SEAM / 2, 0]), glow);
    m.part(box([2 * x + BLOCK[0] - 0.1, SEAM, GAP * 0.6]).translate([0, SEAM / 2, 0]), glow);
  },
});
