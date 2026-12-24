// The colours a sheet draws in (docs/systems/assets.md#the-sheet): the client's material library's looks,
// read from their home, apps/client/src/rendering/materials/looks.ts (one fact, one home), so a sheet shows
// what the game draws; the sheet's own chrome in the scene palette (apps/client/src/rendering/palette.ts).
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

const RENDERING = join(REPO, 'apps', 'client', 'src', 'rendering');
const PALETTE = join(RENDERING, 'palette.ts');
const MATERIALS = join(RENDERING, 'materials', 'looks.ts');
/** The files the looks come from: what the sheets are drawn in changes with them. */
export const LOOK_FILES = [PALETTE, MATERIALS];

/** The client's look of a slot (`SlotLook` in the material library). */
interface GameLook {
  color: Rgb;
  emissive?: { color: Rgb; strength: number };
  dim?: number;
}

/** The library's looks, read from their home, and the sheet's chrome in the palette. */
export async function loadSheetLooks(): Promise<SheetLooks> {
  const { SCENE } = (await import(pathToFileURL(PALETTE).href)) as { SCENE: Record<string, Rgb> };
  const { SLOT_LOOKS } = (await import(pathToFileURL(MATERIALS).href)) as {
    SLOT_LOOKS: Record<MaterialSlot, GameLook>;
  };
  const c = (name: string): Rgb => {
    const v = SCENE[name];
    if (v === undefined) throw new Error(`the palette has no '${name}'`);
    return v;
  };
  const slots = Object.fromEntries(
    Object.entries(SLOT_LOOKS).map(([slot, look]) => [
      slot,
      {
        color: look.color,
        ...(look.emissive ? { emissive: { ...look.emissive, glow: true } } : {}),
        ...(look.dim === undefined ? {} : { shade: look.dim }),
      },
    ]),
  ) as Record<MaterialSlot, SlotLook>;
  return {
    slots,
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
