// The client's InputState (ADR 0004): what every device holds now, turned into one InputFrame per step by
// `frame(view)`. Devices call the methods below (dom.ts for keys and the surface, controls.tsx for the
// on-screen buttons, tests directly); nothing else reaches the simulation. Feel lives here: the stick's dead
// zone, a press buffered for 6 steps, the Mark's tap, drag and click-then-click, lost focus releasing all.
import {
  Button,
  type InputFrame,
  NEUTRAL_FRAME,
  NO_CHOICE,
  quantizeAim,
  quantizeMove,
  sanitizeFrame,
} from '@ww/game-core';
import { moveStick, type Stick, startStick, stickVector } from './stick';
import { BUTTON_KEYS, type ControlName, MARK_KEY, MOVE_KEYS, TUNING } from './tuning';
import type { InputView, MapPoint } from './view';

export type Device = 'touch' | 'mouse' | 'keyboard';

/** How a mark fired between two steps is aimed, resolved against the view at the next step. */
type MarkAim =
  | { kind: 'auto' }
  | { kind: 'point'; x: number; y: number }
  | { kind: 'drag'; dx: number; dy: number };

interface MarkDrag {
  id: number;
  device: Device;
  ox: number;
  oy: number;
  x: number;
  y: number;
  aiming: boolean;
}

const BITS = 6;

/** What the on-screen controls draw: the stick, the Mark's state. */
export interface InputLook {
  stick: Readonly<Stick> | null;
  /** `armed`: the next click places the mark · `aiming`: a drag or E at the cursor shows a reticle. */
  mark: 'idle' | 'armed' | 'aiming';
}

export class InputState {
  private readonly keys = new Set<string>();
  private stick: Stick | null = null;
  private readonly mouse = { buttons: 0, x: 0, y: 0, inside: false, moving: false };
  /** A right press that cancelled an armed mark holds nothing until it is let go. */
  private ignoreRight = false;
  /** The last pointer that moved over the game was a mouse (E then aims at the cursor). */
  private mousePresent = false;
  private controls = 0;
  private readonly latch = new Array<number>(BITS).fill(0);
  private latchedAim: { ax: number; ay: number } | null = null;
  private markDrag: MarkDrag | null = null;
  private markKeyAim = false;
  private armed = false;
  private markFire: MarkAim | null = null;
  private choice = NO_CHOICE;
  private device: Device = 'touch';
  /** The settings (M5.C2): a touch on the Mark's button never aims · an aimed mark drawn to a Hollow this near (m). */
  private markTapOnly = false;
  private aimSnap = 0;
  private readonly listeners = new Set<() => void>();
  /** The frame the last step took (for the HUD and the dev handle). */
  last: InputFrame = NEUTRAL_FRAME;

  constructor(initial: Device = 'touch') {
    this.device = initial;
  }

  /** The settings' Mark and auto-aim: `tap` a touch on the button always marks the best group; `strong` a wider snap. */
  configure(options: { mark: 'drag' | 'tap'; aim: 'normal' | 'strong' }): void {
    this.markTapOnly = options.mark === 'tap';
    this.aimSnap = options.aim === 'strong' ? TUNING.markStrongSnap : 0;
  }

  // ── the last used device ──────────────────────────────────────────────────────────────────────

  /** The device used last: the HUD shows touch controls or key hints by it. */
  get lastDevice(): Device {
    return this.device;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private used(device: Device): void {
    if (device === this.device) return;
    this.device = device;
    for (const l of this.listeners) l();
  }

  // ── keyboard ──────────────────────────────────────────────────────────────────────────────────

  /** A key went down (by `event.code`); true when the game uses it (the caller then prevents the default). */
  keyDown(code: string): boolean {
    const used = code in MOVE_KEYS || code in BUTTON_KEYS || code === MARK_KEY;
    if (!used) return false;
    this.used('keyboard');
    if (this.keys.has(code)) return true;
    if (code === 'Escape' && (this.armed || this.markDrag || this.markKeyAim)) {
      this.cancelMark();
      return true;
    }
    const before = this.heldBits();
    this.keys.add(code);
    if (code === MARK_KEY) {
      // E at the mouse cursor aims while held and marks on release; with no mouse it marks at once.
      if (this.mousePresent && this.mouse.inside) this.markKeyAim = true;
      else this.fireMark({ kind: 'auto' });
    }
    this.latchPressed(before);
    return true;
  }

  keyUp(code: string): boolean {
    if (!this.keys.delete(code)) return code in MOVE_KEYS || code in BUTTON_KEYS || code === MARK_KEY;
    if (code === MARK_KEY && this.markKeyAim) {
      this.markKeyAim = false;
      this.fireMark(
        this.mouse.inside ? { kind: 'point', x: this.mouse.x, y: this.mouse.y } : { kind: 'auto' },
      );
    }
    return true;
  }

  // ── mouse over the game ───────────────────────────────────────────────────────────────────────

  /**
   * The mouse over the game: its client position and `buttons` (bit 1 left, bit 2 right, as the event's).
   * Left held moves toward the cursor (or places an armed mark); right holds dash.
   */
  mouseAt(x: number, y: number, buttons: number): void {
    this.mouse.x = x;
    this.mouse.y = y;
    this.mouse.inside = true;
    this.mousePresent = true;
    const down = buttons & ~this.mouse.buttons;
    const up = this.mouse.buttons & ~buttons;
    if (down || up) this.used('mouse');
    if (down & 1) {
      if (this.armed) {
        this.armed = false;
        this.fireMark({ kind: 'point', x, y });
      } else this.mouse.moving = true;
    }
    if (up & 1) this.mouse.moving = false;
    if (up & 2) this.ignoreRight = false;
    if (down & 2 && this.armed) {
      this.armed = false;
      this.ignoreRight = true;
    }
    const before = this.heldBits();
    this.mouse.buttons = buttons & 3;
    if (down & 2) this.latchPressed(before);
  }

  /** The cursor left the game (it no longer aims; held buttons stay until released or focus is lost). */
  mouseLeave(): void {
    this.mouse.inside = false;
  }

  // ── touch: the stick ──────────────────────────────────────────────────────────────────────────

  get hasStick(): boolean {
    return this.stick !== null;
  }

  stickStart(id: number, x: number, y: number): void {
    this.used('touch');
    this.mousePresent = false;
    this.stick = startStick(id, x, y);
  }

  stickMove(id: number, x: number, y: number): void {
    if (this.stick?.id === id) moveStick(this.stick, x, y);
  }

  stickEnd(id: number): void {
    if (this.stick?.id === id) this.stick = null;
  }

  // ── on-screen controls ────────────────────────────────────────────────────────────────────────

  pressControl(name: ControlName, device: Device): void {
    this.used(device);
    const before = this.heldBits();
    this.controls |= Button[name];
    this.latchPressed(before);
  }

  releaseControl(name: ControlName): void {
    this.controls &= ~Button[name];
  }

  /**
   * The Mark's button went down. A tap marks the best group; a drag aims (release marks, dragging back
   * cancels). A mouse click arms instead: the next click on the game places the mark; a second click on the
   * button marks the best group.
   */
  markDown(id: number, x: number, y: number, device: Device): void {
    this.used(device);
    if (device !== 'mouse') this.mousePresent = false;
    this.markDrag = { id, device, ox: x, oy: y, x, y, aiming: false };
  }

  markMove(id: number, x: number, y: number): void {
    const d = this.markDrag;
    if (d?.id !== id) return;
    d.x = x;
    d.y = y;
    const tapOnly = this.markTapOnly && d.device !== 'mouse';
    if (!d.aiming && !tapOnly && Math.hypot(x - d.ox, y - d.oy) > TUNING.markDragStart) {
      d.aiming = true;
      this.armed = false;
    }
  }

  markUp(id: number, x: number, y: number): void {
    const d = this.markDrag;
    if (d?.id !== id) return;
    this.markDrag = null;
    const dx = x - d.ox;
    const dy = y - d.oy;
    if (d.aiming) {
      if (Math.hypot(dx, dy) > TUNING.markCancel) this.fireMark({ kind: 'drag', dx, dy });
    } else if (d.device === 'mouse' && !this.armed) {
      this.armed = true;
    } else {
      this.armed = false;
      this.fireMark({ kind: 'auto' });
    }
  }

  /** A pointer on the Mark's button was cancelled by the browser: no mark. */
  markCancel(id: number): void {
    if (this.markDrag?.id === id) this.markDrag = null;
  }

  // ── the offer ─────────────────────────────────────────────────────────────────────────────────

  /** A boon picked (0..2): the next frame carries it, once. */
  choose(index: number): void {
    this.choice = index;
  }

  // ── focus ─────────────────────────────────────────────────────────────────────────────────────

  /** Focus lost, the tab hidden, a pointer cancelled: everything held lets go, nothing buffered fires. */
  releaseAll(): void {
    this.keys.clear();
    this.stick = null;
    this.mouse.buttons = 0;
    this.mouse.moving = false;
    this.ignoreRight = false;
    this.mouse.inside = false;
    this.controls = 0;
    this.latch.fill(0);
    this.latchedAim = null;
    this.cancelMark();
    this.choice = NO_CHOICE;
  }

  // ── the step ──────────────────────────────────────────────────────────────────────────────────

  /** What the controls draw now. */
  look(): InputLook {
    const aiming = this.markKeyAim || this.markDrag?.aiming === true;
    return { stick: this.stick, mark: aiming ? 'aiming' : this.armed ? 'armed' : 'idle' };
  }

  /** The frame for one step: called once per step by the session, never per animation frame. */
  frame(view: InputView): InputFrame {
    if (this.markFire) {
      this.latchedAim = this.resolveAim(this.markFire, view);
      this.latch[bitIndex(Button.mark)] = TUNING.bufferSteps;
      this.markFire = null;
    }
    const mark = bitIndex(Button.mark);
    const aim = (this.latch[mark] ?? 0) > 0 && this.latchedAim ? this.latchedAim : this.liveAim(view);
    let buttons = this.heldBits();
    for (let i = 0; i < BITS; i++) {
      const left = this.latch[i] ?? 0;
      if (left > 0) {
        buttons |= 1 << i;
        this.latch[i] = left - 1;
      }
    }
    if (this.latch[mark] === 0) this.latchedAim = null;
    const move = this.move(view);
    const frame = sanitizeFrame({ ...move, ...aim, buttons, choose: this.choice });
    this.choice = NO_CHOICE;
    this.last = frame;
    return frame;
  }

  private move(view: InputView): { x: number; y: number } {
    let x = 0;
    let z = 0;
    if (this.stick) {
      const v = stickVector(this.stick);
      const m = view.screenToMap(v.x, v.y);
      x += m.x;
      z += m.z;
    }
    const kx = (this.anyKey('right') ? 1 : 0) - (this.anyKey('left') ? 1 : 0);
    const ky = (this.anyKey('down') ? 1 : 0) - (this.anyKey('up') ? 1 : 0);
    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      const m = view.screenToMap(kx / len, ky / len);
      x += m.x;
      z += m.z;
    }
    if (this.mouse.moving) {
      const target = view.pick(this.mouse.x, this.mouse.y);
      if (target) {
        const at = view.wayfarer();
        const dx = target.x - at.x;
        const dz = target.z - at.z;
        const len = Math.hypot(dx, dz);
        if (len > TUNING.mouseStop) {
          const k = Math.min(1, len / TUNING.mouseFull) / len;
          x += dx * k;
          z += dz * k;
        }
      }
    }
    return quantizeMove(x, z);
  }

  /** The aim shown while a mark is being aimed (the reticle); none otherwise: the skills pick. */
  private liveAim(view: InputView): { ax: number; ay: number } {
    if (this.markDrag?.aiming) {
      const d = this.markDrag;
      return this.resolveAim({ kind: 'drag', dx: d.x - d.ox, dy: d.y - d.oy }, view) ?? { ax: 0, ay: 0 };
    }
    if ((this.markKeyAim || this.armed) && this.mouse.inside) {
      return this.resolveAim({ kind: 'point', x: this.mouse.x, y: this.mouse.y }, view) ?? { ax: 0, ay: 0 };
    }
    return { ax: 0, ay: 0 };
  }

  private resolveAim(aim: MarkAim, view: InputView): { ax: number; ay: number } | null {
    let offset: MapPoint | null = null;
    if (aim.kind === 'drag') {
      const len = Math.hypot(aim.dx, aim.dy);
      const k = (Math.min(len, TUNING.markDragFull) / TUNING.markDragFull) * TUNING.markRange;
      const m = view.screenToMap(aim.dx / len, aim.dy / len);
      offset = { x: m.x * k, z: m.z * k };
    } else if (aim.kind === 'point') {
      const p = view.pick(aim.x, aim.y);
      if (p) {
        const at = view.wayfarer();
        offset = { x: p.x - at.x, z: p.z - at.z };
      }
    }
    if (!offset) return null;
    if (this.aimSnap > 0 && view.nearestHollow) {
      const at = view.wayfarer();
      const near = view.nearestHollow(at.x + offset.x, at.z + offset.z, this.aimSnap);
      if (near) offset = { x: near.x - at.x, z: near.z - at.z };
    }
    const len = Math.hypot(offset.x, offset.z);
    if (len > TUNING.markRange) {
      offset = { x: (offset.x / len) * TUNING.markRange, z: (offset.z / len) * TUNING.markRange };
    }
    const q = quantizeAim(offset.x, offset.z);
    // (0, 0) means "no aim": a mark placed on the Wayfarer's own spot still aims, half a metre ahead north.
    return q.ax === 0 && q.ay === 0 ? { ax: 0, ay: 1 } : q;
  }

  private fireMark(aim: MarkAim): void {
    this.markFire = aim;
  }

  private cancelMark(): void {
    this.armed = false;
    this.markDrag = null;
    this.markKeyAim = false;
    this.markFire = null;
  }

  private anyKey(dir: 'up' | 'down' | 'left' | 'right'): boolean {
    for (const code of this.keys) if (MOVE_KEYS[code] === dir) return true;
    return false;
  }

  private heldBits(): number {
    let bits = this.controls;
    for (const code of this.keys) {
      const name = BUTTON_KEYS[code];
      if (name) bits |= Button[name];
    }
    if (this.mouse.buttons & 2 && !this.ignoreRight) bits |= Button.dash;
    return bits;
  }

  /** Buttons that went down since `before` reach the next 6 frames even when let go at once. */
  private latchPressed(before: number): void {
    const pressed = this.heldBits() & ~before;
    for (let i = 0; i < BITS; i++) if (pressed & (1 << i)) this.latch[i] = TUNING.bufferSteps;
  }
}

function bitIndex(bit: number): number {
  return Math.log2(bit);
}
