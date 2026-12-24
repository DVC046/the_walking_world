// The colours a sheet draws in (docs/systems/assets.md#the-sheet), from the scene palette's home,
// apps/client/src/rendering/palette.ts (one fact, one home): each material slot as a palette colour or a
// mix of two, the glow slots lit by how far the state lights them. A stand-in until the client's material
// library (M0.C1) exports its looks; then the sheets read those.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { MaterialSlot } from '@ww/shared/rules/assets';
import { mix, type Rgb } from './image';
import { REPO } from './paths';

export interface SlotLook {
  color: Rgb;
  emissive?: { color: Rgb; strength: number; glow?: boolean };
  /** A glow slot's base colour when it is dark, as a share of `color`. */
  shade?: number;
}

export interface SheetLooks {
  slots: Record<MaterialSlot, SlotLook>;
  ui: {
    background: Rgb;
    panel: Rgb;
    text: Rgb;
    label: Rgb;
    grid: Rgb;
    size: Rgb;
    socket: Rgb;
    pivot: Rgb;
    ok: Rgb;
    problem: Rgb;
  };
}

const PALETTE = join(REPO, 'apps', 'client', 'src', 'rendering', 'palette.ts');
/** The files the looks come from: what the sheets are drawn in changes with them. */
export const LOOK_FILES = [PALETTE];

type Scene = Record<string, Rgb>;

/** Each slot in the palette's colours: a solid slot, or a glow that lights by the state. */
export function slotLooks(c: (name: string) => Rgb): Record<MaterialSlot, SlotLook> {
  const solid = (color: Rgb): SlotLook => ({ color });
  const glow = (color: Rgb): SlotLook => ({
    color,
    emissive: { color, strength: 1.5, glow: true },
    shade: 0.4,
  });
  return {
    stone: solid(c('stone')),
    stone_dark: solid(c('stoneDark')),
    tissue: solid(c('tissue')),
    root: solid(c('root')),
    gold: solid(c('gold')),
    cloth: solid(c('cloth')),
    leather: solid(c('leather')),
    skin: solid(mix(c('cloth'), c('tissue'), 0.35)),
    metal: solid(mix(c('road'), c('ground'), 0.25)),
    hollow_flesh: solid(mix(c('hollow'), c('ground'), 0.6)),
    hollow_shell: solid(mix(c('hollow'), c('ground'), 0.8)),
    ash: solid(c('ash')),
    road: solid(c('road')),
    cliff: solid(mix(c('stoneDark'), c('ash'), 0.5)),
    ruin: solid(c('ruin')),
    ruin_dark: solid(mix(c('ruin'), c('ground'), 0.45)),
    dead_wood: solid(mix(c('root'), c('ash'), 0.4)),
    dry_grass: solid(mix(c('gold'), c('ash'), 0.55)),
    ancient_metal: solid(mix(c('gold'), c('stoneDark'), 0.55)),
    glow_energy: glow(c('energy')),
    glow_core: glow(c('core')),
    glow_resonator: glow(c('resonator')),
    glow_hollow: glow(c('hollow')),
    glow_eye: glow(c('ember')),
    glow_discovery: glow(c('discovery')),
    glow_ancient: glow(mix(c('gold'), c('energy'), 0.5)),
  };
}

/** The palette, read from its home, and the looks made of it. */
export async function loadSheetLooks(): Promise<SheetLooks> {
  const { SCENE } = (await import(pathToFileURL(PALETTE).href)) as { SCENE: Scene };
  const c = (name: string): Rgb => {
    const v = SCENE[name];
    if (v === undefined) throw new Error(`the palette has no '${name}'`);
    return v;
  };
  return {
    slots: slotLooks(c),
    ui: {
      background: c('ground'),
      panel: mix(c('ground'), c('ashDark'), 0.5),
      text: c('cloth'),
      label: c('road'),
      grid: mix(c('ashDark'), c('ash'), 0.5),
      size: c('sun'),
      socket: c('hollow'),
      pivot: c('energy'),
      ok: c('discovery'),
      problem: c('ember'),
    },
  };
}
