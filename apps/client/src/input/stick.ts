// The floating stick (docs/game/14-controls.md): a touch anywhere on its side's two thirds sets the base
// under the thumb; dragging gives a direction and a strength; past its reach the base trails the thumb, so
// turning round never needs a long way back. Pure: px in, a screen vector (x right, y down, length 0..1) out.
import { TUNING } from './tuning';

export type StickSide = 'left' | 'right';

export interface Stick {
  id: number;
  /** The base, where the thumb came down (moved when the thumb runs past the reach). */
  ox: number;
  oy: number;
  /** The thumb now. */
  x: number;
  y: number;
}

/** Whether a touch at `x` px from the surface's left edge starts the stick. */
export function inStickZone(x: number, width: number, side: StickSide): boolean {
  if (!(width > 0)) return false;
  const edge = width * TUNING.stickZone;
  return side === 'left' ? x <= edge : x >= width - edge;
}

export function startStick(id: number, x: number, y: number): Stick {
  return { id, ox: x, oy: y, x, y };
}

/** The thumb moved: the base trails it past the reach. */
export function moveStick(stick: Stick, x: number, y: number): void {
  stick.x = x;
  stick.y = y;
  const dx = x - stick.ox;
  const dy = y - stick.oy;
  const len = Math.hypot(dx, dy);
  const r = TUNING.stickRadius;
  if (len > r) {
    stick.ox = x - (dx / len) * r;
    stick.oy = y - (dy / len) * r;
  }
}

/** The stick as a screen vector: nothing inside the dead zone, then a strength rising to 1 at the reach. */
export function stickVector(stick: Stick): { x: number; y: number } {
  const dx = stick.x - stick.ox;
  const dy = stick.y - stick.oy;
  const len = Math.hypot(dx, dy);
  const dead = TUNING.stickDeadZone;
  if (len <= dead) return { x: 0, y: 0 };
  const strength = Math.min(1, (len - dead) / (TUNING.stickRadius - dead));
  return { x: (dx / len) * strength, y: (dy / len) * strength };
}
