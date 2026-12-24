import { gaitOf, NEUTRAL_FRAME, quantizeMove, swingAt } from '@ww/game-core';
import { describe, expect, it } from 'vitest';
import { playSample } from '../sample';
import { Session } from '../session';
import { aimLimb, footAt, type Quat, rotateBy, segmentHitsBox, toBody, turnBetween, type V3 } from './pose';

const near = (a: V3, b: V3, digits = 6) => {
  expect(a.x).toBeCloseTo(b.x, digits);
  expect(a.y).toBeCloseTo(b.y, digits);
  expect(a.z).toBeCloseTo(b.z, digits);
};

describe('the colossus pose', () => {
  it('reads the world in the body’s frame as three turns it (+z ahead, heading toward +x)', () => {
    const out = { x: 0, z: 0 };
    expect(toBody(11, 5, { x: 10, z: 5, heading: Math.PI / 2 }, out).z).toBeCloseTo(1);
    expect(out.x).toBeCloseTo(0);
    toBody(3, 7, { x: 3, z: 5, heading: 0 }, out);
    expect([out.x, out.z]).toEqual([0, 2]);
  });

  it('turns one direction onto another, the shortest way', () => {
    const q: Quat = { x: 0, y: 0, z: 0, w: 1 };
    const down = { x: 0, y: -1, z: 0 };
    const back = { x: 0, y: -Math.SQRT1_2, z: -Math.SQRT1_2 };
    near(rotateBy(turnBetween(down, back, q), down), back);
    near(rotateBy(turnBetween(down, { x: 0, y: 1, z: 0 }, q), down), { x: 0, y: 1, z: 0 });
  });

  it('aims a rigid limb so its end stands on the target, the joint moving only up or down', () => {
    const pivot = { x: -2.4, y: 9.6, z: 3 };
    const foot = { x: 0, y: -9.6, z: 0 };
    const out = { position: { x: 0, y: 0, z: 0 }, quaternion: { x: 0, y: 0, z: 0, w: 1 } };
    for (const target of [
      { x: -2.4, y: 0, z: 3 },
      { x: -2.4, y: 0, z: 5.2 },
      { x: -1.9, y: 0.8, z: 1.4 },
    ]) {
      aimLimb(pivot, foot, target, out);
      const end = rotateBy(out.quaternion, foot);
      near({ x: out.position.x + end.x, y: out.position.y + end.y, z: out.position.z + end.z }, target);
      expect([out.position.x, out.position.z]).toEqual([pivot.x, pivot.z]);
      expect(Math.abs(out.position.y - pivot.y)).toBeLessThan(1);
    }
    // At rest it stays as built.
    aimLimb(pivot, foot, { x: -2.4, y: 0, z: 3 }, out);
    near(out.position, pivot);
    expect(out.quaternion.w).toBeCloseTo(1);
  });

  it('finds the parts a line of sight crosses', () => {
    const min = { x: -1, y: 0, z: -1 };
    const max = { x: 1, y: 4, z: 1 };
    const eye = { x: 0, y: 10, z: -10 };
    expect(segmentHitsBox(eye, { x: 0, y: 1, z: 3 }, min, max)).toBe(true);
    // The Wayfarer in front of the part, seen past its edge, or short of it.
    expect(segmentHitsBox(eye, { x: 0, y: 1, z: -3 }, min, max)).toBe(false);
    expect(segmentHitsBox(eye, { x: 3, y: 1, z: 3 }, min, max)).toBe(false);
  });

  it('never slides a planted foot and never jumps one, over a walk of the causeway', () => {
    const sample = playSample('?play');
    if ('problems' in sample) throw new Error(sample.problems.join('; '));
    const s = new Session(sample.options, () => ({ ...NEUTRAL_FRAME, ...quantizeMove(0, 1) }));
    const { world } = s;
    const gait = gaitOf(world.colossusDef);
    const drawn = world.colossus.feet.map(() => ({ x: 0, y: 0, z: 0 }));
    const planted: (V3 | null)[] = world.colossus.feet.map(() => null);
    let landings = 0;
    for (let step = 0; step < 60 * 30; step++) {
      s.advance(1 / 60);
      world.colossus.feet.forEach((foot, i) => {
        const was = { ...(drawn[i] as V3) };
        const at = footAt(
          foot,
          foot.air ? swingAt(gait, i, world.colossus.distance) : null,
          0.8,
          drawn[i] as V3,
        );
        if (step > 0) expect(Math.hypot(at.x - was.x, at.y - was.y, at.z - was.z)).toBeLessThan(0.25);
        if (foot.air) planted[i] = null;
        else if (planted[i]) near(at, planted[i] as V3, 9);
        else {
          if (step > 0) landings++;
          planted[i] = { ...at };
        }
      });
    }
    expect(world.colossus.distance).toBeGreaterThan(2 * gait.stride);
    expect(landings).toBeGreaterThan(4);
  });
});
