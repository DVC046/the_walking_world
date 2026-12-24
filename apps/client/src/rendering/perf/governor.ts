// The pixel ratio that falls when frames run long (docs/systems/client.md#frame-time): the canvas starts at
// the device's ratio (at most 2), steps down by a quarter while frames average slower than 50 per second,
// and steps back up only after a long run of quick frames, so it settles instead of swinging. Pure.

/** Frames per judgement, and the thresholds in ms per frame. */
export const WINDOW = 30;
export const SLOW_MS = 20;
export const QUICK_MS = 12;
/** Quick windows in a row before the ratio rises again. */
export const QUICK_WINDOWS = 6;
export const STEP = 0.25;
/** A gap longer than this (a hidden tab, a breakpoint) is not a frame. */
export const IGNORE_MS = 250;

export class PixelRatioGovernor {
  readonly max: number;
  readonly min: number;
  ratio: number;
  private sum = 0;
  private count = 0;
  private quick = 0;

  constructor(deviceRatio: number, min = 1) {
    this.max = Math.max(min, Math.min(2, deviceRatio));
    this.min = Math.min(min, this.max);
    this.ratio = this.max;
  }

  /** One frame's length in ms; returns the new ratio when it changes. */
  sample(ms: number): number | undefined {
    if (!(ms > 0) || ms > IGNORE_MS) return undefined;
    this.sum += ms;
    this.count++;
    if (this.count < WINDOW) return undefined;
    const mean = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    if (mean > SLOW_MS && this.ratio > this.min) {
      this.quick = 0;
      this.ratio = Math.max(this.min, this.ratio - STEP);
      return this.ratio;
    }
    this.quick = mean < QUICK_MS ? this.quick + 1 : 0;
    if (this.quick >= QUICK_WINDOWS && this.ratio < this.max) {
      this.quick = 0;
      this.ratio = Math.min(this.max, this.ratio + STEP);
      return this.ratio;
    }
    return undefined;
  }
}
