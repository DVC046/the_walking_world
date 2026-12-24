import { Rng } from '@ww/shared';
import { describe, expect, it } from 'vitest';
import {
  AXIS_MAX,
  applyFrame,
  Button,
  createInputState,
  frameAim,
  frameButtons,
  frameMove,
  type InputFrame,
  NEUTRAL_FRAME,
  NO_CHOICE,
  packFrame,
  quantizeAim,
  quantizeMove,
  sanitizeFrame,
  unpackFrame,
} from './input';

const frame = (over: Partial<InputFrame>): InputFrame => ({ ...NEUTRAL_FRAME, ...over });

describe('InputFrame', () => {
  it('sanitizes to whole numbers in their limits', () => {
    const f = sanitizeFrame({ x: 400, y: Number.NaN, ax: -300.4, ay: 2.6, buttons: 0xff, choose: 7 });
    expect(f).toEqual({ x: AXIS_MAX, y: 0, ax: -AXIS_MAX, ay: 3, buttons: 63, choose: NO_CHOICE });
    expect(Object.is(sanitizeFrame(frame({ x: -0.2 })).x, 0)).toBe(true);
  });

  it('clamps the move to a full stick, keeping its direction', () => {
    const f = sanitizeFrame(frame({ x: 127, y: 127 }));
    expect(f.x * f.x + f.y * f.y).toBeLessThanOrEqual(AXIS_MAX * AXIS_MAX);
    expect(f.x).toBe(f.y);
    expect(frameMove(f).strength).toBeCloseTo(1, 1);
  });

  it('quantizes a move and an aim and reads them back', () => {
    expect(quantizeMove(0, 0)).toEqual({ x: 0, y: 0 });
    expect(quantizeMove(3, 0)).toEqual({ x: 127, y: 0 });
    expect(quantizeMove(0, -0.5)).toEqual({ x: 0, y: -64 });
    const m = frameMove(frame(quantizeMove(0, 1)));
    expect(m).toEqual({ x: 0, z: 1, strength: 1 });
    expect(frameAim(frame(quantizeAim(4.2, -100)))).toEqual({ x: 4, z: -63.5 });
  });

  it('packs into one safe integer and back, for every field', () => {
    const rng = new Rng('pack');
    for (let i = 0; i < 2000; i++) {
      const f = sanitizeFrame({
        x: rng.int(-127, 127),
        y: rng.int(-127, 127),
        ax: rng.int(-127, 127),
        ay: rng.int(-127, 127),
        buttons: rng.int(0, 63),
        choose: rng.int(-1, 2),
      });
      const n = packFrame(f);
      expect(Number.isSafeInteger(n)).toBe(true);
      expect(unpackFrame(n)).toEqual(f);
    }
    expect(packFrame(NEUTRAL_FRAME)).not.toBe(packFrame(frame({ choose: 0 })));
  });

  it('tells presses and releases apart from holds', () => {
    const s = createInputState();
    applyFrame(s, frame({ buttons: frameButtons('dash', 'mark') }));
    expect(s.pressed).toBe(Button.dash | Button.mark);
    applyFrame(s, frame({ buttons: Button.dash }));
    expect([s.held, s.pressed, s.released]).toEqual([Button.dash, 0, Button.mark]);
  });
});
