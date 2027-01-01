// What each material slot looks like (docs/game/11-art-direction.md#material-slots): a colour from the scene
// palette or a mix of two, how rough and metallic it is, and for a glow slot the light it gives and how dark
// it goes when that light is out. No three here: the material library (`library.ts`) builds its TSL
// materials on these, and the asset sheets (`tools/pipeline/src/looks.ts`) draw in them, so a sheet shows
// what the game draws.
import type { MaterialSlot } from '@ww/shared/rules/assets';
import { SCENE } from '../palette';

export interface SlotLook {
  /** sRGB, as `0xrrggbb`. */
  color: number;
  roughness: number;
  metalness: number;
  /** A glow slot's light at full strength; the game scales it by the slot's uniform (0 = out, 1 = full). */
  emissive?: { color: number; strength: number };
  /** A glow slot's base colour when its light is out, as a share of `color`. */
  dim?: number;
}

/** Mixes two sRGB colours channel by channel: `t` = 0 is `a`, 1 is `b`. */
export function mix(a: number, b: number, t: number): number {
  const ch = (shift: number) =>
    Math.max(0, Math.min(255, Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t)));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

const solid = (color: number, roughness = 0.92, metalness = 0): SlotLook => ({ color, roughness, metalness });
const glow = (color: number, strength: number): SlotLook => ({
  color,
  roughness: 0.6,
  metalness: 0,
  emissive: { color, strength },
  dim: 0.4,
});

export const SLOT_LOOKS: Record<MaterialSlot, SlotLook> = {
  stone: solid(SCENE.stone, 0.95),
  stone_dark: solid(SCENE.stoneDark, 0.95),
  tissue: solid(SCENE.tissue, 0.7),
  root: solid(SCENE.root, 0.9),
  gold: solid(SCENE.gold, 0.5, 0.5),
  cloth: solid(SCENE.cloth, 0.95),
  leather: solid(SCENE.leather, 0.8),
  skin: solid(mix(SCENE.cloth, SCENE.tissue, 0.35), 0.75),
  metal: solid(mix(SCENE.road, SCENE.ground, 0.25), 0.45, 0.6),
  // Darker than the ash by a contrast of 1.4 or more, read without the hue in sunlight on a phone (M5.B2).
  hollow_flesh: solid(mix(SCENE.hollow, SCENE.ground, 0.78), 0.65),
  hollow_shell: solid(mix(SCENE.hollow, SCENE.ground, 0.88), 0.5),
  ash: solid(SCENE.ash, 1),
  road: solid(SCENE.road, 0.95),
  cliff: solid(mix(SCENE.stoneDark, SCENE.ash, 0.5), 1),
  ruin: solid(SCENE.ruin, 0.95),
  ruin_dark: solid(mix(SCENE.ruin, SCENE.ground, 0.45), 0.95),
  dead_wood: solid(mix(SCENE.root, SCENE.ash, 0.4), 0.95),
  dry_grass: solid(mix(SCENE.gold, SCENE.ash, 0.55), 1),
  ancient_metal: solid(mix(SCENE.gold, SCENE.stoneDark, 0.55), 0.4, 0.7),
  glow_energy: glow(SCENE.energy, 1.0),
  glow_core: glow(SCENE.core, 1.6),
  glow_resonator: glow(SCENE.resonator, 1.8),
  glow_hollow: glow(SCENE.hollow, 1.2),
  glow_eye: glow(SCENE.ember, 1.6),
  glow_discovery: glow(SCENE.discovery, 1.2),
  glow_ancient: glow(mix(SCENE.gold, SCENE.energy, 0.78), 1.1),
};

export type GlowSlot = Extract<MaterialSlot, `glow_${string}`>;

export function isGlow(slot: MaterialSlot): slot is GlowSlot {
  return SLOT_LOOKS[slot].emissive !== undefined;
}
