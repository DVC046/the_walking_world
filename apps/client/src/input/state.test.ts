import { Button, type InputFrame, NO_CHOICE, packFrame } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { InputState } from './state';
import { inStickZone, moveStick, startStick, stickVector } from './stick';
import { TUNING } from './tuning';
import { type InputView, yawScreenToMap } from './view';

// A flat view: client px are map decimetres round the origin (x east, y down = south); the Wayfarer at 0, 0.
const SCALE = 10;
const flat: InputView = {
  screenToMap: (dx, dy) => ({ x: dx, z: -dy }),
  pick: (x, y) => ({ x: x / SCALE, z: -y / SCALE }),
  wayfarer: () => ({ x: 0, z: 0 }),
};
const yawed = (yaw: number): InputView => ({ ...flat, screenToMap: (dx, dy) => yawScreenToMap(yaw, dx, dy) });

function steps(input: InputState, n: number, view: InputView = flat): InputFrame[] {
  return Array.from({ length: n }, () => input.frame(view));
}

/** The same moves by each device: stick, keys, mouse held toward the cursor. */
const MOVES = {
  up: { stick: [0, -80], keys: ['KeyW'], cursor: [0, -300] },
  right: { stick: [80, 0], keys: ['ArrowRight'], cursor: [300, 0] },
  upLeft: { stick: [-80, -80], keys: ['KeyW', 'KeyA'], cursor: [-300, -300] },
  downRight: { stick: [80, 80], keys: ['ArrowDown', 'ArrowRight'], cursor: [300, 300] },
} as const;

describe('each device gives the same frames', () => {
  for (const [name, move] of Object.entries(MOVES)) {
    it(`moves ${name}`, () => {
      const touch = new InputState();
      touch.stickStart(1, 100, 500);
      touch.stickMove(1, 100 + move.stick[0], 500 + move.stick[1]);
      const keys = new InputState();
      for (const k of move.keys) keys.keyDown(k);
      const mouse = new InputState();
      mouse.mouseAt(move.cursor[0], move.cursor[1], 1);

      const [a, b, c] = [touch, keys, mouse].map((s) => steps(s, 3).map(packFrame));
      expect(a).toEqual(b);
      expect(b).toEqual(c);
      const f = keys.last;
      expect(Math.hypot(f.x, f.y)).toBeGreaterThan(125);
    });
  }

  it('agree under a turned camera too: at 45°, screen up is north-west', () => {
    const view = yawed(Math.PI / 4);
    const touch = new InputState();
    touch.stickStart(1, 0, 0);
    touch.stickMove(1, 0, -200);
    const keys = new InputState();
    keys.keyDown('ArrowUp');
    expect(packFrame(touch.frame(view))).toBe(packFrame(keys.frame(view)));
    expect(keys.last.x).toBeLessThan(0);
    expect(keys.last.y).toBeLessThan(0);
    expect(keys.last.x).toBe(keys.last.y);
  });

  it('presses dash the same way by Space, Shift, the right button and the touch button', () => {
    const frames = [
      (s: InputState) => s.keyDown('Space'),
      (s: InputState) => s.keyDown('ShiftLeft'),
      (s: InputState) => s.mouseAt(0, 0, 2),
      (s: InputState) => s.pressControl('dash', 'touch'),
    ].map((press) => {
      const s = new InputState();
      press(s);
      return steps(s, 8).map(packFrame);
    });
    for (const f of frames) expect(f).toEqual(frames[0]);
    expect(frames[0]?.every((p) => p === frames[0]?.[0])).toBe(true);
  });
});

describe('the stick', () => {
  it('starts on its side’s two thirds only', () => {
    expect(inStickZone(10, 390, 'left')).toBe(true);
    expect(inStickZone(250, 390, 'left')).toBe(true);
    expect(inStickZone(300, 390, 'left')).toBe(false);
    expect(inStickZone(300, 390, 'right')).toBe(true);
    expect(inStickZone(100, 390, 'right')).toBe(false);
  });

  it('has a dead zone, then a strength rising to full at its reach', () => {
    const s = startStick(1, 0, 0);
    moveStick(s, TUNING.stickDeadZone - 1, 0);
    expect(stickVector(s)).toEqual({ x: 0, y: 0 });
    moveStick(s, (TUNING.stickRadius + TUNING.stickDeadZone) / 2, 0);
    expect(stickVector(s).x).toBeCloseTo(0.5);
    moveStick(s, TUNING.stickRadius, 0);
    expect(stickVector(s).x).toBeCloseTo(1);
  });

  it('floats: past its reach the base trails the thumb, so turning back is immediate', () => {
    const s = startStick(1, 0, 0);
    moveStick(s, 300, 0);
    expect(s.ox).toBeCloseTo(300 - TUNING.stickRadius);
    moveStick(s, s.ox - 20, 0);
    expect(stickVector(s).x).toBeLessThan(0);
  });

  it('half a stick is half a move', () => {
    const s = new InputState();
    s.stickStart(1, 0, 0);
    s.stickMove(1, (TUNING.stickRadius + TUNING.stickDeadZone) / 2, 0);
    expect(s.frame(flat).x).toBe(64);
  });
});

describe('buffering and release', () => {
  it('a tap reaches 6 frames, a hold lasts as long as it is held', () => {
    const tap = new InputState();
    tap.keyDown('KeyQ');
    tap.keyUp('KeyQ');
    const bits = steps(tap, 8).map((f) => f.buttons);
    expect(bits).toEqual([2, 2, 2, 2, 2, 2, 0, 0]);

    const hold = new InputState();
    hold.pressControl('recall', 'touch');
    expect(steps(hold, 70).every((f) => f.buttons === Button.recall)).toBe(true);
    hold.releaseControl('recall');
    expect(hold.frame(flat).buttons).toBe(0);
  });

  it('key repeats do not restart the buffer', () => {
    const s = new InputState();
    s.keyDown('KeyQ');
    steps(s, 3);
    s.keyUp('KeyQ');
    s.keyDown('KeyQ');
    expect(s.frame(flat).buttons).toBe(Button.burst);
  });

  it('lost focus lets everything go and fires nothing buffered', () => {
    const s = new InputState();
    s.keyDown('KeyW');
    s.keyDown('Space');
    s.stickStart(1, 0, 0);
    s.stickMove(1, 50, 0);
    s.mouseAt(100, 100, 3);
    s.pressControl('interact', 'touch');
    s.markDown(2, 0, 0, 'touch');
    s.choose(1);
    s.releaseAll();
    expect(steps(s, 2).map(packFrame)).toEqual(steps(new InputState(), 2).map(packFrame));
    expect(s.hasStick).toBe(false);
  });

  it('ignores keys it does not use, so the browser keeps them', () => {
    const s = new InputState();
    expect(s.keyDown('KeyZ')).toBe(false);
    expect(s.keyDown('Tab')).toBe(false);
    expect(s.keyDown('KeyD')).toBe(true);
  });
});

describe('Guardian’s Mark', () => {
  it('a tap on the button or E with no mouse marks the best group: no aim', () => {
    for (const press of [
      (s: InputState) => {
        s.markDown(1, 0, 0, 'touch');
        s.markUp(1, 3, 2);
      },
      (s: InputState) => s.keyDown('KeyE'),
    ]) {
      const s = new InputState();
      press(s);
      const fs = steps(s, 7);
      expect(fs.slice(0, 6).every((f) => f.buttons === Button.mark && f.ax === 0 && f.ay === 0)).toBe(true);
      expect(fs[6]?.buttons).toBe(0);
    }
  });

  it('a drag from the button aims, release marks there; dragging back cancels', () => {
    const s = new InputState();
    s.markDown(1, 300, 600, 'touch');
    s.markMove(1, 300, 600 - TUNING.markDragFull / 2);
    expect(s.look().mark).toBe('aiming');
    const aiming = s.frame(flat);
    expect(aiming.buttons).toBe(0);
    expect(aiming.ay).toBe(9); // half the range north, in half metres
    s.markUp(1, 300, 600 - TUNING.markDragFull * 3);
    const marked = s.frame(flat);
    expect(marked.buttons).toBe(Button.mark);
    expect([marked.ax, marked.ay]).toEqual([0, TUNING.markRange * 2]);

    const back = new InputState();
    back.markDown(1, 300, 600, 'touch');
    back.markMove(1, 380, 600);
    back.markUp(1, 305, 602);
    expect(steps(back, 6).every((f) => f.buttons === 0)).toBe(true);
  });

  it('set to tap, a touch dragged from the button still marks the best group', () => {
    const s = new InputState();
    s.configure({ mark: 'tap', aim: 'normal' });
    s.markDown(1, 300, 600, 'touch');
    s.markMove(1, 300, 600 - TUNING.markDragFull);
    expect(s.look().mark).toBe('idle');
    s.markUp(1, 300, 600 - TUNING.markDragFull);
    const marked = s.frame(flat);
    expect([marked.buttons, marked.ax, marked.ay]).toEqual([Button.mark, 0, 0]);
  });

  it('auto-aim strong draws an aimed mark to the Hollow near it; normal leaves it to the rule', () => {
    const hollow = { x: 2, z: 4 };
    const view: InputView = {
      ...flat,
      nearestHollow: (x, z, within) => (Math.hypot(x - hollow.x, z - hollow.z) <= within ? hollow : null),
    };
    const aimAt = (aim: 'normal' | 'strong') => {
      const s = new InputState();
      s.configure({ mark: 'drag', aim });
      s.markDown(1, 300, 600, 'touch');
      s.markMove(1, 300, 600 - TUNING.markDragFull / 2);
      s.markUp(1, 300, 600 - TUNING.markDragFull / 2);
      const f = s.frame(view);
      return [f.ax, f.ay];
    };
    expect(aimAt('normal')).toEqual([0, 9]); // 4.5 m north, in half metres
    expect(aimAt('strong')).toEqual([4, 8]);
  });

  it('a click on the button arms; the next click on the game marks there and does not move', () => {
    const s = new InputState();
    s.markDown(1, 300, 600, 'mouse');
    s.markUp(1, 300, 600);
    expect(s.look().mark).toBe('armed');
    expect(s.frame(flat).buttons).toBe(0);
    s.mouseAt(40, -30, 1); // 4 m east, 3 m north
    const f = s.frame(flat);
    expect(f.buttons).toBe(Button.mark);
    expect([f.ax, f.ay]).toEqual([8, 6]);
    expect([f.x, f.y]).toEqual([0, 0]);
    s.mouseAt(40, -30, 0);
    expect(s.look().mark).toBe('idle');
  });

  it('a second click on the armed button marks the best group; right click or Esc disarms', () => {
    const s = new InputState();
    for (let i = 0; i < 2; i++) {
      s.markDown(1, 0, 0, 'mouse');
      s.markUp(1, 0, 0);
    }
    expect(s.frame(flat).buttons).toBe(Button.mark);

    const r = new InputState();
    r.markDown(1, 0, 0, 'mouse');
    r.markUp(1, 0, 0);
    r.mouseAt(10, 10, 2);
    expect(r.look().mark).toBe('idle');
    expect(steps(r, 3).every((f) => f.buttons === 0)).toBe(true);

    const e = new InputState();
    e.markDown(1, 0, 0, 'mouse');
    e.markUp(1, 0, 0);
    e.keyDown('Escape');
    expect(e.look().mark).toBe('idle');
    expect(e.frame(flat).buttons).toBe(0);
  });

  it('E with the mouse over the game aims at the cursor while held and marks on release, within 9 m', () => {
    const s = new InputState();
    s.mouseAt(500, 0, 0); // 50 m east: clamped to the range
    s.keyDown('KeyE');
    expect(s.look().mark).toBe('aiming');
    const held = s.frame(flat);
    expect(held.buttons).toBe(0);
    expect([held.ax, held.ay]).toEqual([TUNING.markRange * 2, 0]);
    s.keyUp('KeyE');
    const f = s.frame(flat);
    expect(f.buttons).toBe(Button.mark);
    expect([f.ax, f.ay]).toEqual([TUNING.markRange * 2, 0]);
  });
});

describe('the device and the offer', () => {
  it('knows the device used last and tells its listeners', () => {
    const s = new InputState('touch');
    const seen: string[] = [];
    s.subscribe(() => seen.push(s.lastDevice));
    s.keyDown('KeyW');
    s.mouseAt(0, 0, 1);
    s.stickStart(1, 0, 0);
    s.keyDown('KeyD');
    expect(seen).toEqual(['keyboard', 'mouse', 'touch', 'keyboard']);
  });

  it('a choice rides one frame', () => {
    const s = new InputState();
    s.choose(2);
    expect(steps(s, 2).map((f) => f.choose)).toEqual([2, NO_CHOICE]);
  });
});
