// Quake Fists, imported (docs/game/compendium/colossus.md#quake-fists, ADR 0027, card M5.B6): the AI draft, a pair of
// stone gauntlets cracked with teal light and strapped in bronze, made into `source/quake_fists.glb` by
// `pnpm rework quake_fists`: one of the pair (`crop`), laid along the outer side of each fist on `arm_l`/`arm_r`
// (its +Y out of it, docs/systems/assets.md#sockets-and-attachments), pointing forward. Its glowing seams are on their
// own node (`glow`), which `charge` swells out of the stone through the Groundbreaker's wind-up. The room is
// 1.8 × 1 × 2 (last_pilgrim's sockets).
import { defineAsset, type Vec3 } from '@ww/assetkit';

const GLOW: Vec3 = [0, 0, 0];

export default defineAsset({
  id: 'quake_fists',
  category: 'attachment',
  size: [1, 0.95, 1.9],
  slots: ['stone_dark', 'glow_energy'],
  on: ['arm_l', 'arm_r'],
  nodes: { glow: GLOW },
  clips: {
    // The seams brighten as the fists rise: they swell out between the blocks, hold, and sink back.
    charge: {
      glow: [
        { t: 0, scale: 1 },
        { t: 0.6, scale: [1.08, 1.15, 1.04], ease: 'out-back' },
        { t: 0.85, scale: [1.08, 1.15, 1.04] },
        { t: 1, scale: 1 },
      ],
    },
  },
  import: {
    draft: 'props/quake_fists.glb',
    // The draft's right gauntlet of the two.
    crop: { min: [0.01, -1, -1], max: [1, 1, 1] },
    slot: 'stone_dark',
    glow: { slot: 'glow_energy', hues: [150, 205], node: 'glow' },
    texture: 512,
  },
});
