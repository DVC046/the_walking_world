// The Crystal Turret, imported (docs/game/compendium/colossus.md#crystal-turret, ADR 0027, card M5.B6): the AI draft, an
// ancient bronze astrolabe, two carved arcs and a ring round a teal crystal lens on a stepped pedestal, made into
// `source/crystal_turret.glb` by `pnpm rework crystal_turret`. It stands on `back_1` or `back_2`, its +Y up and its front the
// colossus's +Z (docs/systems/assets.md#sockets-and-attachments). The arcs and the ring are its `head`, the crystal its
// own node; both turn about the same upright axis, so `aim` turns both alike; `fire` flashes the crystal and kicks it
// back; `idle` lets the head look a little to each side. The room is 1.6 × 2.4 × 1.2.
import { defineAsset, type Vec3 } from '@ww/assetkit';

/** Where the head turns (over the pedestal) and the crystal swells (the ring's centre). */
const HEAD: Vec3 = [0, 0.55, 0];
const CRYSTAL: Vec3 = [0, 0.9, 0];

/** Both turn alike: the crystal rides the head. */
const turn = (yaw: number) => ({ rotate: [yaw, 0, 0] as Vec3 });

export default defineAsset({
  id: 'crystal_turret',
  category: 'attachment',
  size: [1.2, 1.4, 1.2],
  slots: ['ancient_metal', 'glow_energy'],
  on: ['back_1', 'back_2'],
  nodes: { head: HEAD, crystal: CRYSTAL },
  clips: {
    // Turns to its target (the client turns it the rest of the way).
    aim: {
      head: [
        { t: 0, ...turn(0) },
        { t: 1, ...turn(0.5), ease: 'out-back' },
      ],
      crystal: [
        { t: 0, ...turn(0) },
        { t: 1, ...turn(0.5), ease: 'out-back' },
      ],
    },
    // The crystal flashes (it swells) and kicks back, then settles.
    fire: {
      crystal: [
        { t: 0, scale: 1, translate: [0, 0, 0] },
        { t: 0.15, scale: 1.25, translate: [0, 0, -0.1] },
        { t: 1, scale: 1, translate: [0, 0, 0], ease: 'out-back' },
      ],
    },
    // At rest it looks a little to one side, then the other.
    idle: {
      head: [
        { t: 0, ...turn(0) },
        { t: 0.3, ...turn(0.25) },
        { t: 0.7, ...turn(-0.25) },
        { t: 1, ...turn(0) },
      ],
      crystal: [
        { t: 0, ...turn(0) },
        { t: 0.3, ...turn(0.25) },
        { t: 0.7, ...turn(-0.25) },
        { t: 1, ...turn(0) },
      ],
    },
  },
  import: {
    draft: 'props/crystal_turret.glb',
    slot: 'ancient_metal',
    glow: { slot: 'glow_energy', hues: [160, 205] },
    // The crystal in its ring, then the rings and arcs over the pedestal that turn with it.
    regions: {
      crystal: { min: [-0.16, 0.62, -0.16], max: [0.16, 1.2, 0.16] },
      head: { min: [-1, 0.55, -1], max: [1, 2, 1] },
    },
    texture: 512,
  },
});
