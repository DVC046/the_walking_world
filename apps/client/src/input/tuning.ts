// The input's feel in one table (docs/systems/input.md): dead zones, the stick, buffering, the Mark's
// aim. Pixels are CSS pixels; metres are map metres. Rules never read these (ADR 0004: feel lives in the
// adapters).
import { type ButtonName, NO_CHOICE } from '@ww/game-core';

export const TUNING = {
  /** A skill press reaches the frames for at least this many steps (docs/game/14-controls.md). */
  bufferSteps: 6,
  /** The floating stick: its reach and dead zone in px; past its reach the base trails the thumb. */
  stickRadius: 56,
  stickDeadZone: 8,
  /** The share of the surface's width the stick starts in (its side's two thirds). */
  stickZone: 2 / 3,
  /** Mouse held: no move within this many metres of the cursor, full speed from `mouseFull` on. */
  mouseStop: 0.25,
  mouseFull: 1.5,
  /** Guardian's Mark: its reach (docs/game/03-wayfarer.md), and the drag from its button that aims it. */
  markRange: 9,
  markDragStart: 14,
  markDragFull: 110,
  /** Released this near the button after aiming: the mark is cancelled ("dragging back cancels"). */
  markCancel: 24,
  /** Auto-aim set strong (the settings): an aimed mark is drawn to the nearest Hollow this near, in m, before the rule's own snap. */
  markStrongSnap: 3,
} as const;

/** Keyboard by `event.code`, so the keys sit in the same place on every layout (AZERTY: ZQSD). */
export const MOVE_KEYS: Readonly<Record<string, 'up' | 'down' | 'left' | 'right'>> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

/** Keys that hold a button. `KeyE` (the Mark) is a gesture of its own (state.ts). */
export const BUTTON_KEYS: Readonly<Record<string, Exclude<ButtonName, 'mark'>>> = {
  Space: 'dash',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyQ: 'burst',
  KeyF: 'interact',
  KeyR: 'recall',
  Escape: 'pause',
  KeyP: 'pause',
};

export const MARK_KEY = 'KeyE';

/** The on-screen controls that hold a button; the Mark's button is a gesture (`markDown` …). */
export type ControlName = Exclude<ButtonName, 'mark'>;

export { NO_CHOICE };
