// Where a cue is heard from (docs/systems/audio.md#in-the-game): its loudness by the distance from the Wayfarer and its
// pan by where it lies across the screen, and how many cues may start at once. Pure: the game's audio (game.ts) and the
// tests read it. The colossus's footfalls fade as the Wayfarer strays, so distance is heard (12-audio.md#rules).
import type { SoundCue } from '@ww/shared/schemas';
import { YAW } from '../rendering/camera/framing';

/** Heard whole within this many metres of the Wayfarer; past it the loudness falls as 1 / (1 + (d − near) / FALL). */
export const NEAR = 6;
export const FALL = 18;
/** A cue's last quarter of its range fades to nothing, so it never stops at a hard edge. */
const EDGE = 0.25;
/** The pan at its widest, and the metres across the screen at which it is reached. */
export const PAN_MAX = 0.7;
const PAN_SPAN = 24;

/** The screen's right on the ground: the follow camera looks along −(sin YAW, cos YAW). */
const RIGHT_X = Math.cos(YAW);
const RIGHT_Z = -Math.sin(YAW);

export interface Placed {
  gain: number;
  pan: number;
}

/** A cue's loudness (0 to 1) at `d` m from the hearer, inside its range. */
export function distanceGain(d: number, range: SoundCue['range']): number {
  let g = 1 / (1 + Math.max(d - NEAR, 0) / FALL);
  if (range) {
    const from = range.from ?? 0;
    if (d < from || d > range.to) return 0;
    const edge = (range.to - from) * EDGE;
    if (edge > 0) g *= Math.min((range.to - d) / edge, 1);
  }
  return g;
}

/** A sound `dx`, `dz` m from the hearer: its loudness and its pan (−1 left … 1 right of the screen). */
export function place(dx: number, dz: number, range: SoundCue['range']): Placed {
  const d = Math.hypot(dx, dz);
  const across = dx * RIGHT_X + dz * RIGHT_Z;
  const pan = Math.max(-1, Math.min(1, across / PAN_SPAN)) * PAN_MAX;
  return { gain: distanceGain(d, range), pan };
}

/**
 * How many cues start: one id at most once in `gap` s (sixty Hollow dying in a frame are one sound, not sixty), and at
 * most `perFrame` in a frame, though a warning is never held back by that count (07-fairness.md: every attack is heard as it warns).
 */
export class Throttle {
  private readonly last = new Map<string, number>();
  private started = 0;

  readonly gap: number;
  readonly perFrame: number;

  constructor(gap = 0.06, perFrame = 8) {
    this.gap = gap;
    this.perFrame = perFrame;
  }

  /** A new frame: its count starts again. */
  frame(): void {
    this.started = 0;
  }

  /** Whether the cue may start at `now` (s); if so it is counted. */
  admit(cue: SoundCue, now: number): boolean {
    const before = this.last.get(cue.id);
    if (before !== undefined && now - before < this.gap) return false;
    if (!cue.warning && this.started >= this.perFrame) return false;
    this.last.set(cue.id, now);
    this.started++;
    return true;
  }

  reset(): void {
    this.last.clear();
    this.started = 0;
  }
}
