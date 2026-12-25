import { SIEGE_AHEAD, SIEGE_WORKING, type World } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import {
  breakEase,
  breakTarget,
  nextStrike,
  roadYaw,
  SIEGE_LEAD,
  SIEGE_SUBJECT,
  siegeMoment,
  sinkShare,
} from './siege';

const at = (stage: number, step = 101, work = 10, staggerUntil = -1) =>
  ({
    step,
    siege: { stage, every: 120, work, struck: 0, strikes: 3 },
    colossus: { staggerUntil },
  }) as unknown as World;

describe('the siege on screen', () => {
  it('knows the next strike while the colossus works the rocks, none ahead of them or in a stagger', () => {
    expect(nextStrike(at(SIEGE_WORKING))).toBe(100 + 110);
    expect(nextStrike(at(SIEGE_AHEAD))).toBe(-1);
    expect(nextStrike(at(SIEGE_WORKING, 101, 10, 200))).toBe(-1);
  });

  it('starts a slam so that its blow lands on the strike, once, after a support has had its blow', () => {
    const w = at(SIEGE_WORKING);
    const strike = 210;
    expect(siegeMoment(w, null, strike - SIEGE_LEAD - 1)).toBeNull();
    const m = siegeMoment(w, null, strike - SIEGE_LEAD + 2);
    expect(m?.subject).toBe(SIEGE_SUBJECT);
    expect(m && (strike - m.start) * m.rate).toBeCloseTo(0.7);
    expect(siegeMoment(w, m, strike - 10)).toBeNull();
    const support = { clip: 'sweep', start: strike - 20, rate: 0.01, arms: true, subject: 1 };
    expect(siegeMoment(w, support, strike - 10)).toBeNull();
  });

  it('holds the rocks at the strikes landed, a stage at a time, the rubble sinking once broken', () => {
    expect(breakTarget(1, 3, false)).toBeCloseTo(1 / 3);
    expect(breakTarget(1, 3, true)).toBe(1);
    expect(breakEase(0, 1 / 3, 0.5)).toBeCloseTo(1 / 6);
    expect(breakEase(0.5, 1 / 3, 0.5)).toBe(0.5);
    expect(sinkShare(0)).toBe(0);
    expect(sinkShare(100)).toBe(1);
  });

  it('turns the rocks front back down the road', () => {
    expect(
      roadYaw(0, 5, [
        { x: 0, z: 0 },
        { x: 0, z: 10 },
      ]),
    ).toBeCloseTo(-Math.PI);
  });
});
