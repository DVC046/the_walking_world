// The browser's devices into the InputState: keys on the window (by `event.code`), the mouse and touches on
// the game's surface. Browser gestures are off over the game (no scroll, zoom, selection, callout or context
// menu); losing focus, hiding the tab or a cancelled pointer releases everything. The on-screen controls carry
// `data-input-control` and handle their own pointers (controls.tsx).
import type { InputState } from './state';
import { inStickZone, type StickSide } from './stick';

export interface AttachOptions {
  /** The side the stick lives on (a setting from M5.C2; left by default). */
  side?: StickSide;
}

const GESTURES_OFF: Record<string, string> = {
  touchAction: 'none',
  userSelect: 'none',
  webkitUserSelect: 'none',
  webkitTouchCallout: 'none',
  overscrollBehavior: 'none',
};

function editable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el?.closest?.('input, textarea, select, [contenteditable="true"]');
}

function onControl(target: EventTarget | null): boolean {
  return !!(target as HTMLElement | null)?.closest?.('[data-input-control]');
}

/** Wires the devices to `state` over `surface`; returns the detach. */
export function attachInput(
  surface: HTMLElement,
  state: InputState,
  options: AttachOptions = {},
): () => void {
  const side = options.side ?? 'left';
  const style = surface.style as unknown as Record<string, string>;
  const before: Record<string, string> = {};
  for (const [k, v] of Object.entries(GESTURES_OFF)) {
    before[k] = style[k] ?? '';
    style[k] = v;
  }

  const key = (down: boolean) => (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || editable(e.target)) return;
    const used = down ? state.keyDown(e.code) : state.keyUp(e.code);
    if (used) e.preventDefault();
  };
  const keyDown = key(true);
  const keyUp = key(false);

  const pointerDown = (e: PointerEvent) => {
    if (onControl(e.target)) return;
    if (e.pointerType === 'mouse') {
      surface.setPointerCapture?.(e.pointerId);
      state.mouseAt(e.clientX, e.clientY, e.buttons);
      e.preventDefault();
      return;
    }
    if (state.hasStick) return;
    const r = surface.getBoundingClientRect();
    if (!inStickZone(e.clientX - r.left, r.width, side)) return;
    surface.setPointerCapture?.(e.pointerId);
    state.stickStart(e.pointerId, e.clientX, e.clientY);
    e.preventDefault();
  };
  const pointerMove = (e: PointerEvent) => {
    if (onControl(e.target)) return;
    // A second button pressed while one is held comes as a move with new `buttons`.
    if (e.pointerType === 'mouse') state.mouseAt(e.clientX, e.clientY, e.buttons);
    else state.stickMove(e.pointerId, e.clientX, e.clientY);
  };
  const pointerUp = (e: PointerEvent) => {
    if (onControl(e.target)) return;
    if (e.pointerType === 'mouse') state.mouseAt(e.clientX, e.clientY, e.buttons);
    else state.stickEnd(e.pointerId);
  };
  const pointerCancel = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') state.mouseAt(e.clientX, e.clientY, 0);
    else state.stickEnd(e.pointerId);
  };
  const pointerLeave = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.buttons === 0) state.mouseLeave();
  };
  const noMenu = (e: Event) => e.preventDefault();
  const release = () => state.releaseAll();
  const visibility = () => {
    if (document.visibilityState === 'hidden') state.releaseAll();
  };

  surface.addEventListener('pointerdown', pointerDown);
  surface.addEventListener('pointermove', pointerMove);
  surface.addEventListener('pointerup', pointerUp);
  surface.addEventListener('pointercancel', pointerCancel);
  surface.addEventListener('pointerleave', pointerLeave);
  surface.addEventListener('contextmenu', noMenu);
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', visibility);

  return () => {
    surface.removeEventListener('pointerdown', pointerDown);
    surface.removeEventListener('pointermove', pointerMove);
    surface.removeEventListener('pointerup', pointerUp);
    surface.removeEventListener('pointercancel', pointerCancel);
    surface.removeEventListener('pointerleave', pointerLeave);
    surface.removeEventListener('contextmenu', noMenu);
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
    window.removeEventListener('blur', release);
    document.removeEventListener('visibilitychange', visibility);
    for (const [k, v] of Object.entries(before)) style[k] = v;
    state.releaseAll();
  };
}
