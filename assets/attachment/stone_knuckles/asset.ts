// Stone Knuckles, imported (docs/game/compendium/colossus.md#stone-knuckles, ADR 0027, card M5.B6): the AI draft, a
// heavy knuckle-duster of dark stone, four rings and a grip inlaid with gold runes, made into
// `source/stone_knuckles.glb` by `pnpm rework stone_knuckles`. An attachment stands on its socket with its +Y out of the
// surface (docs/systems/assets.md#sockets-and-attachments): on `arm_l`/`arm_r` out of the side of each fist, so the
// draft, drawn leaning, is laid flat against it, its rings in a row along the fist (its depth) and the grip up it (its
// width). The room is 1.8 × 1 × 2 (last_pilgrim's sockets).
import { defineAsset } from '@ww/assetkit';

export default defineAsset({
  id: 'stone_knuckles',
  category: 'attachment',
  size: [1.5, 0.3, 1.9],
  slots: ['stone_dark', 'gold'],
  on: ['arm_l', 'arm_r'],
  import: {
    draft: 'props/stone_knuckles.glb',
    slot: 'stone_dark',
    // The runes' bright gold on the gold slot (metal, not light: the slot is not a glow).
    glow: { slot: 'gold', hues: [30, 55] },
    // Drawn leaning 45° back; laid flat (its face up), then its rings turned along +Z.
    rotate: [-Math.PI / 4, 0, 0],
    turn: 1,
    texture: 512,
  },
});
