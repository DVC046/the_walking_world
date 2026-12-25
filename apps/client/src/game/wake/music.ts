// The music's thinning hook (card M2.C1, docs/game/12-audio.md): when the Wayfarer's band changes, a cue says how
// thin the music should grow (`musicThin`, look.ts). The game's audio (audio/game.ts, M5.C1) listens here and thins
// the music playing; the last cue is kept for the dev handle and the e2e (`lastMusicCue`). No three and no DOM.
import type { WakeBand } from '@ww/game-core';
import { musicThin } from './look';

export interface MusicCue {
  band: WakeBand;
  /** 0 the whole theme … 1 the thinnest. */
  thin: number;
  /** The simulation's step the band changed on. */
  step: number;
}

type Listener = (cue: MusicCue) => void;

const listeners = new Set<Listener>();
let last: MusicCue | null = null;

/** Listens for the cues; returns the way to stop. */
export function listenMusic(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The last cue given (null before any, and after `resetMusic`). */
export function lastMusicCue(): MusicCue | null {
  return last;
}

/** A new session starts from the whole theme. */
export function resetMusic(): void {
  last = null;
}

/**
 * Watches the band frame by frame and cues the music when it changes (the first band seen counts as a change, so a
 * session starting far from the colossus is heard so).
 */
export class BandWatch {
  private band: WakeBand | null = null;

  /** Returns whether the band changed (and a cue went out). */
  update(band: WakeBand, step: number): boolean {
    if (band === this.band) return false;
    this.band = band;
    const cue: MusicCue = { band, thin: musicThin(band), step };
    last = cue;
    for (const l of listeners) l(cue);
    return true;
  }
}
