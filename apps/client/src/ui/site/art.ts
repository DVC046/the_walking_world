// The website's and the loading screens' paintings as the page serves them (docs/systems/site.md#the-paintings):
// each cut by `pnpm -F @ww/client web-art` into widths under `/art/web/` (AVIF and WebP) or `/art/load/`
// (WebP, kept offline with the game), named by the hash of its master, with a blurred placeholder inline.
import manifest from './art.json';

export type ArtId = keyof typeof manifest.images;

export interface ArtSources {
  /** The largest WebP, for `src`. */
  src: string;
  /** A `srcset` per format; empty when the painting has none in it. */
  avif: string;
  webp: string;
  width: number;
  height: number;
  /** A 24 px wide WebP as a data URL, shown blurred until the painting arrives. */
  blur: string;
}

interface Entry {
  group: string;
  w: number;
  h: number;
  hash: string;
  widths: number[];
  formats: string[];
  blur: string;
}

const images: Record<string, Entry> = manifest.images;

const file = (id: string, e: Entry, width: number, ext: string) =>
  `/art/${e.group}/${id}-${width}.${e.hash}.${ext}`;

export function artSources(id: ArtId): ArtSources {
  const e = images[id] as Entry;
  const set = (ext: string) =>
    e.formats.includes(ext) ? e.widths.map((w) => `${file(id, e, w, ext)} ${w}w`).join(', ') : '';
  const largest = e.widths[e.widths.length - 1] ?? e.w;
  return {
    src: file(id, e, largest, 'webp'),
    avif: set('avif'),
    webp: set('webp'),
    width: e.w,
    height: e.h,
    blur: e.blur,
  };
}

/** Every painting the manifest has: a missing master leaves its id out. */
export const hasArt = (id: string): id is ArtId => id in images;

/** The loading screens' paintings, in the compendium's order (docs/game/compendium/website.md#the-loading-screens). */
export const LOADING_ART = Object.keys(images).filter((id) => images[id]?.group === 'load') as ArtId[];

/** The social card (1200×630 JPEG). */
export const SOCIAL_CARD = manifest.social ? `/art/${manifest.social}` : '';
