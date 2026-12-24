// The Wayfarer's intent (card M0.A3): `accel` steps from rest to top speed and back, the stick's strength as a share
// of the speed, facing the way it moves or the aim.
import { datan2 } from '@ww/shared';
import { describe, expect, it } from 'vitest';
import { TEST_WAYFARER, testOptions } from '../fixtures';
import { type InputFrame, NEUTRAL_FRAME, quantizeAim, quantizeMove } from '../input';
import { step } from '../step';
import { createWorld } from '../world';

const north: InputFrame = { ...NEUTRAL_FRAME, ...quantizeMove(0, 1) };
const { speed, accel } = TEST_WAYFARER;

describe('the Wayfarer steers', () => {
  it('reaches top speed in `accel` steps and comes back to rest in as many', () => {
    const world = createWorld(testOptions());
    const w = world.wayfarer;
    for (let i = 1; i <= accel; i++) {
      step(world, north);
      expect(w.vz).toBeCloseTo((speed * i) / accel, 12);
    }
    step(world, north);
    expect(w.vz).toBeCloseTo(speed, 12);
    for (let i = 1; i <= accel; i++) step(world, NEUTRAL_FRAME);
    expect(w.vz).toBe(0);
    expect(w.vx).toBe(0);
  });

  it('moves at the stick’s strength as a share of its speed', () => {
    const world = createWorld(testOptions());
    const half = { ...NEUTRAL_FRAME, ...quantizeMove(0.5, 0) };
    for (let i = 0; i < accel * 2; i++) step(world, half);
    expect(world.wayfarer.vx).toBeCloseTo((speed * half.x) / 127, 12);
    const x0 = world.wayfarer.x;
    step(world, half);
    expect(world.wayfarer.x - x0).toBeCloseTo(world.wayfarer.vx / 60, 12);
  });

  it('faces the way it moves, keeps its facing at rest and faces the aim when one is given', () => {
    const world = createWorld(testOptions());
    const w = world.wayfarer;
    const east = { ...NEUTRAL_FRAME, ...quantizeMove(1, 0) };
    step(world, east);
    expect(w.facing).toBeCloseTo(Math.PI / 2, 4);
    for (let i = 0; i < accel + 2; i++) step(world, NEUTRAL_FRAME);
    expect(w.facing).toBeCloseTo(Math.PI / 2, 4);
    const aim = quantizeAim(-3, -3);
    step(world, { ...east, ...aim });
    expect(w.facing).toBe(datan2(aim.ax, aim.ay));
    expect(w.facing).toBeCloseTo((-3 * Math.PI) / 4, 4);
  });
});
