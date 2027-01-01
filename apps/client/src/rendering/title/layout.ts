// The title's painting as data (docs/systems/site.md#the-title): which of the two cuts a window takes, and the part of it
// that shows, as CSS `object-fit: cover` shows it, so the canvas draws the picture exactly where the page has it. No
// three here: the page's first picture reads it too.
import { type ArtId, artSources } from '../../ui/site/art';

export interface KeyArt {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  /** What stays in view when the window crops it: shares of the picture, as `object-position`. */
  readonly focus: { readonly x: number; readonly y: number };
}

const cut = (id: ArtId, focus: KeyArt['focus']): KeyArt => {
  const s = artSources(id);
  return { src: s.src, width: s.width, height: s.height, focus };
};

/** The giant to the right, the plain to the left for the words. */
const WIDE = cut('web_key_art', { x: 0.72, y: 0.42 });
/** The giant in the middle, the sky above for the name, the road below for the doors. */
const UPRIGHT = cut('web_key_art_portrait', { x: 0.55, y: 0.3 });

export const keyArtFor = (upright: boolean): KeyArt => (upright ? UPRIGHT : WIDE);

/** The part of a picture that covers a window: its near corner and its size, in shares of the picture. */
export function cover(
  width: number,
  height: number,
  art: Pick<KeyArt, 'width' | 'height' | 'focus'>,
): { x: number; y: number; width: number; height: number } {
  const window = width / Math.max(height, 1);
  const picture = art.width / art.height;
  const w = window < picture ? window / picture : 1;
  const h = window < picture ? 1 : picture / window;
  return { x: (1 - w) * art.focus.x, y: (1 - h) * art.focus.y, width: w, height: h };
}
