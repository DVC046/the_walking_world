// What the canvas gives up when frames run long (docs/systems/client.md#frame-time, card M5.D6): a ladder, one rung
// down per window of frames averaging slower than 50 per second, one up only after a long run of quick frames, so
// it settles instead of swinging. The top rung is the device's pixel ratio (at most 2) with the sun's shadow drawn
// every frame; then the shadow every other frame (hardly seen: it is redrawn whenever the light moves); then the
// pixel ratio a quarter lower each rung, down to 1, the bloom shed on the way; last, no shadow at all. A window far over falls a rung for each
// 20 ms of its mean, so a slow phone is not slow for seconds; the next canvas starts where the last one stood
// (`level`). Pure.

/** Frames per judgement, and the thresholds in ms per frame. */
export const WINDOW = 30;
export const SLOW_MS = 20;
export const QUICK_MS = 12;
/** Quick windows in a row before the canvas climbs a rung again. */
export const QUICK_WINDOWS = 6;
export const STEP = 0.25;
/** The bloom is shed once the ratio falls to this. */
export const BLOOM_RATIO = 1.25;
/** A gap longer than this (a hidden tab, a breakpoint) is not a frame. */
export const IGNORE_MS = 250;

/** The sun's shadow drawn every frame (1), every other frame (2), or not at all (0). */
export type ShadowEvery = 0 | 1 | 2;

interface Rung {
  readonly ratio: number;
  readonly shadowEvery: ShadowEvery;
  readonly bloom: boolean;
}

export class FrameGovernor {
  readonly max: number;
  readonly min: number;
  private readonly rungs: readonly Rung[];
  private rung = 0;
  private sum = 0;
  private count = 0;
  private quick = 0;

  /** `start`: the rung to begin on (another canvas's `level`). */
  constructor(deviceRatio: number, min = 1, start = 0) {
    this.max = Math.max(min, Math.min(2, deviceRatio));
    this.min = Math.min(min, this.max);
    const rungs: Rung[] = [{ ratio: this.max, shadowEvery: 1, bloom: true }];
    for (let r = this.max; r > this.min; r = Math.max(this.min, r - STEP))
      rungs.push({ ratio: r, shadowEvery: 2, bloom: r > BLOOM_RATIO });
    rungs.push(
      { ratio: this.min, shadowEvery: 2, bloom: false },
      { ratio: this.min, shadowEvery: 0, bloom: false },
    );
    this.rungs = rungs;
    this.rung = Math.max(0, Math.min(rungs.length - 1, Math.floor(start)));
  }

  /** The rung it stands on: 0 the top. */
  get level(): number {
    return this.rung;
  }

  get ratio(): number {
    return this.at().ratio;
  }

  get shadowEvery(): ShadowEvery {
    return this.at().shadowEvery;
  }

  get bloom(): boolean {
    return this.at().bloom;
  }

  private at(): Rung {
    return this.rungs[this.rung] as Rung;
  }

  /** One frame's length in ms; true when the ratio or the shadow changes. */
  sample(ms: number): boolean {
    if (!(ms > 0) || ms > IGNORE_MS) return false;
    this.sum += ms;
    this.count++;
    if (this.count < WINDOW) return false;
    const mean = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    if (mean > SLOW_MS) {
      this.quick = 0;
      const last = this.rungs.length - 1;
      if (this.rung === last) return false;
      this.rung = Math.min(last, this.rung + Math.max(1, Math.floor(mean / SLOW_MS)));
      return true;
    }
    this.quick = mean < QUICK_MS ? this.quick + 1 : 0;
    if (this.quick >= QUICK_WINDOWS && this.rung > 0) {
      this.quick = 0;
      this.rung--;
      return true;
    }
    return false;
  }
}
