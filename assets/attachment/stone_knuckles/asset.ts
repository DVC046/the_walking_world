// Stone Knuckles, simple (docs/game/compendium/colossus.md#stone-knuckles, card M4.B1): the "Now" of its
// entry. An attachment stands on its socket with its +Y out of the surface (docs/systems/assets.md#sockets-and-attachments):
// on `arm_l`/`arm_r` that is out of the side of each fist, so the guard is a low ring of four blunt
// dark stone blocks round the knuckles' face, held by a thin gold band. Its width runs up the fist and its
// depth along it; the room is 1.8 × 1 × 2 (last_pilgrim's sockets).
import { bevelBox, box, defineAsset } from '@ww/assetkit';

/** The guard's width (up the fist) and depth (along it); the blocks' height out of the fist. */
const WIDE = 1.4;
const DEEP = 1.6;
const HIGH = 0.42;
/** Each block, and the gap between the four (the knuckles' seams). */
const BLOCK: [number, number] = [0.58, 0.68];
const GAP = 0.1;
const BAND = { at: 0.12, high: 0.12, thick: 0.05 };

export default defineAsset({
  id: 'stone_knuckles',
  category: 'attachment',
  size: [WIDE, HIGH, DEEP],
  slots: ['stone_dark', 'gold'],
  on: ['arm_l', 'arm_r'],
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
      // Blunt and chipped: each block its own height, its sides a little off true.
      const high = HIGH - wear.range(0, 0.08);
      const block = bevelBox([BLOCK[0], high, BLOCK[1]], 0.1).jitter(wear, [0.02, 0, 0.02]);
      m.part(block.translate([sx * x, high / 2, sz * z]), { slot: 'stone_dark' });
    }
    // The band: four thin gold straps round the blocks, low on them.
    const y = BAND.at + BAND.high / 2;
    const outX = x + BLOCK[0] / 2 + BAND.thick / 2;
    const outZ = z + BLOCK[1] / 2 + BAND.thick / 2;
    const gold = { slot: 'gold' } as const;
    m.part(box([2 * outX + BAND.thick, BAND.high, BAND.thick]).translate([0, y, outZ]), gold);
    m.part(box([2 * outX + BAND.thick, BAND.high, BAND.thick]).translate([0, y, -outZ]), gold);
    m.part(box([BAND.thick, BAND.high, 2 * outZ - BAND.thick]).translate([outX, y, 0]), gold);
    m.part(box([BAND.thick, BAND.high, 2 * outZ - BAND.thick]).translate([-outX, y, 0]), gold);
  },
});
