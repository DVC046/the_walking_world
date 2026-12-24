// The clips at game distance (docs/systems/assets.md#the-sheet): each clip as six moments of 64 px in
// black and white, because a state must be told by its outline and its light, never by its colour.
// Ported from underkeep's pipeline.
import type { BuiltAsset } from '@ww/assetkit';
import { drawText } from './font';
import { Image } from './image';
import type { SheetLooks } from './looks';
import { poseAt } from './pose';
import { VIEWS } from './raster';
import { renderView } from './view';

export const STATE_PX = 64;
/** The moments shown, both ends included: where a clip hands over to the next must match. */
export const STATE_TIMES = [0, 0.2, 0.4, 0.6, 0.8, 1] as const;

/**
 * How far the glow slots are lit in a clip, by its name (docs/game/11-art-direction.md#motion): rising
 * over a wind-up (`*_wind`), fading as it dies, is spent or falls, full otherwise (the sheet shows where
 * the glows are).
 */
export function stateGlow(clip: string, t: number): number {
  if (clip.endsWith('_wind')) return t;
  if (clip === 'die' || clip === 'spent' || clip === 'fall') return 1 - t;
  return 1;
}

/** One moment of a clip in black and white, at the game's angle. */
export function renderState(built: BuiltAsset, clip: string, t: number, looks: SheetLooks): Image {
  const pose = poseAt(built, clip, t);
  return renderView(built, VIEWS.game, STATE_PX, looks, 'solid', false, {
    pose,
    glow: stateGlow(clip, t),
  }).grayscale();
}

const LABEL = 20;
const GAP = 8;
const COLUMNS = 2;
const ROW = LABEL + STATE_PX + GAP;

/** The strip's height for an asset (0 without clips). */
export const statesHeight = (built: BuiltAsset): number =>
  built.info.clips.length ? GAP + Math.ceil(built.info.clips.length / COLUMNS) * ROW : 0;

/** Every clip's moments, two clips a row. */
export function drawStates(built: BuiltAsset, looks: SheetLooks, width: number): Image {
  const strip = new Image(width, statesHeight(built), looks.ui.panel);
  built.info.clips.forEach((clip, i) => {
    const x = GAP + (i % COLUMNS) * Math.floor(width / COLUMNS);
    const y = GAP + Math.floor(i / COLUMNS) * ROW;
    drawText(strip, x, y, clip, looks.ui.label, 2);
    STATE_TIMES.forEach((t, k) => {
      strip.blit(renderState(built, clip, t, looks), x + k * (STATE_PX + GAP), y + LABEL);
    });
  });
  return strip;
}
