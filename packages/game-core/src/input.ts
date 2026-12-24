// The one input boundary (ADR 0004): devices → InputState → one InputFrame per step → `step`. A frame is
// small whole numbers only, so a log of frames replays to the same bits everywhere (ADR 0002). The axes are
// the map's: x east (world +x), y north (world +z); the client turns its camera's view into them.

/** The most a move or aim axis holds; a full stick is 127. */
export const AXIS_MAX = 127;
/** The aim offset counts half metres from the Wayfarer: ±63.5 m at most. */
export const AIM_UNIT = 0.5;

/** The buttons, as bits of `InputFrame.buttons`. */
export const Button = {
  dash: 1,
  burst: 2,
  mark: 4,
  interact: 8,
  recall: 16,
  pause: 32,
} as const;
export type ButtonName = keyof typeof Button;
export const BUTTON_MASK = 63;

/** No boon chosen in this frame (the choice is `choose: 0..2` while an offer stands). */
export const NO_CHOICE = -1;

export interface InputFrame {
  /** The move direction and its strength, −127..127 each; the length is clamped to 127. */
  readonly x: number;
  readonly y: number;
  /** The aim offset from the Wayfarer in half metres, −127..127 each (0, 0: no aim, the skills pick). */
  readonly ax: number;
  readonly ay: number;
  /** Held buttons, bits of `Button`. */
  readonly buttons: number;
  /** A boon picked from the offer, 0..2, or `NO_CHOICE`. */
  readonly choose: number;
}

export const NEUTRAL_FRAME: InputFrame = Object.freeze({
  x: 0,
  y: 0,
  ax: 0,
  ay: 0,
  buttons: 0,
  choose: NO_CHOICE,
});

/** Rounds half away from zero (the same both ways round), clamps to ±127, never −0. */
function axis(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const m = Math.min(Math.round(Math.abs(value)), AXIS_MAX);
  return m === 0 ? 0 : value < 0 ? -m : m;
}

/**
 * A frame the simulation can trust: whole numbers in their limits, unknown buttons dropped, the move no
 * longer than a full stick. `step` applies it to every frame, so a broken adapter cannot break determinism.
 */
export function sanitizeFrame(frame: InputFrame): InputFrame {
  let x = axis(frame.x);
  let y = axis(frame.y);
  const len2 = x * x + y * y;
  if (len2 > AXIS_MAX * AXIS_MAX) {
    // Truncated, so the result is never longer than a full stick and sanitizing twice changes nothing.
    const k = AXIS_MAX / Math.sqrt(len2);
    x = Math.trunc(x * k) || 0;
    y = Math.trunc(y * k) || 0;
  }
  const buttons = Number.isFinite(frame.buttons) ? frame.buttons & BUTTON_MASK : 0;
  const choose = frame.choose === 0 || frame.choose === 1 || frame.choose === 2 ? frame.choose : NO_CHOICE;
  return { x, y, ax: axis(frame.ax), ay: axis(frame.ay), buttons, choose };
}

/**
 * The move part of a frame from a direction in map axes (x east, z north). A vector longer than 1 counts as a
 * full stick in its direction; shorter ones keep their strength (the adapters own dead zones).
 */
export function quantizeMove(dx: number, dz: number): { x: number; y: number } {
  const len = Math.sqrt(dx * dx + dz * dz);
  if (!(len > 0)) return { x: 0, y: 0 };
  const k = len > 1 ? AXIS_MAX / len : AXIS_MAX;
  const f = sanitizeFrame({ ...NEUTRAL_FRAME, x: dx * k, y: dz * k });
  return { x: f.x, y: f.y };
}

/** The aim part of a frame from an offset in metres from the Wayfarer (clamped per axis to ±63.5 m). */
export function quantizeAim(dx: number, dz: number): { ax: number; ay: number } {
  return { ax: axis(dx / AIM_UNIT), ay: axis(dz / AIM_UNIT) };
}

/** The move of a frame as a direction in map axes with a strength 0..1. */
export function frameMove(frame: InputFrame): { x: number; z: number; strength: number } {
  const len = Math.sqrt(frame.x * frame.x + frame.y * frame.y);
  if (len === 0) return { x: 0, z: 0, strength: 0 };
  return { x: frame.x / len, z: frame.y / len, strength: len >= AXIS_MAX ? 1 : len / AXIS_MAX };
}

/** The aim of a frame as an offset in metres from the Wayfarer. */
export function frameAim(frame: InputFrame): { x: number; z: number } {
  return { x: frame.ax * AIM_UNIT, z: frame.ay * AIM_UNIT };
}

export function frameButtons(...names: ButtonName[]): number {
  let bits = 0;
  for (const n of names) bits |= Button[n];
  return bits;
}

/**
 * A sanitized frame as one safe integer (41 bits): the log stores runs of equal packed frames and the hash
 * reads it. Fields: x, y, ax, ay as 8 bits offset by 127, buttons 6 bits, choose + 1 as 3 bits.
 */
export function packFrame(frame: InputFrame): number {
  const f = sanitizeFrame(frame);
  // Multiplication, not shifts: the result passes 32 bits.
  let n = f.choose + 1;
  n = n * 64 + f.buttons;
  n = n * 256 + (f.ay + AXIS_MAX);
  n = n * 256 + (f.ax + AXIS_MAX);
  n = n * 256 + (f.y + AXIS_MAX);
  n = n * 256 + (f.x + AXIS_MAX);
  return n;
}

export function unpackFrame(packed: number): InputFrame {
  let n = packed;
  const take = (size: number) => {
    const v = n % size;
    n = (n - v) / size;
    return v;
  };
  const x = take(256) - AXIS_MAX;
  const y = take(256) - AXIS_MAX;
  const ax = take(256) - AXIS_MAX;
  const ay = take(256) - AXIS_MAX;
  const buttons = take(64);
  const choose = take(8) - 1;
  return sanitizeFrame({ x, y, ax, ay, buttons, choose });
}

export function framesEqual(a: InputFrame, b: InputFrame): boolean {
  return packFrame(a) === packFrame(b);
}

/** What the simulation knows of the input after the input system ran this step. */
export interface InputState {
  /** This step's frame, sanitized. */
  frame: InputFrame;
  /** Buttons held now, pressed this step (down now, up the step before) and released this step. */
  held: number;
  pressed: number;
  released: number;
}

export function createInputState(): InputState {
  return { frame: NEUTRAL_FRAME, held: 0, pressed: 0, released: 0 };
}

/** The input system: the first in the step's order. */
export function applyFrame(state: InputState, frame: InputFrame): void {
  const before = state.held;
  state.frame = frame;
  state.held = frame.buttons;
  state.pressed = frame.buttons & ~before;
  state.released = before & ~frame.buttons;
}
