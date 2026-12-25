// Trail of Light (M4.A2, the `dash_trail` effect): a dash lays a line from where it starts to where it ends that burns
// the Hollow on it every `every` steps until `lasts` steps after the dash; without the effect a dash lays nothing.
import type { Boon } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, testOptions } from '../../fixtures';
import { Button, NEUTRAL_FRAME } from '../../input';
import { createWorld, type World } from '../../world';
import { bodies, press, stepSkills } from './fixtures';
import { TRAIL_WIDTH } from './trail';

const NORTH = { y: 127 };

const TRAIL: Boon = {
  id: 'test_trail',
  name: 'boon.test_trail.name',
  hint: 'boon.test_trail.hint',
  blurb: 'boon.test_trail.blurb',
  target: 'wayfarer',
  rarity: 'rare',
  ranks: [[{ kind: 'dash_trail', damage: 8, every: 15, lasts: 120 }]],
  tags: ['trail'],
  icon: 'trail',
};

function trailWorld(held: string[]): World {
  const options = testOptions('trail');
  return createWorld({
    ...options,
    content: { ...TEST_CONTENT, boons: { [TRAIL.id]: TRAIL } },
    start: { ...options.start, boons: held },
  });
}

/** Dashes north (5 m over 11 steps), then runs `steps` more steps standing; returns the trail's hits by step. */
function dashThrough(world: World, steps: number) {
  // On the dash's path, beside it within the line's width, and off it.
  const targets = bodies(world, [
    { x: 0, z: 2.5, r: 0.3 },
    { x: TRAIL_WIDTH / 2 + 0.2, z: 4, r: 0.3 },
    { x: 3, z: 2.5, r: 0.3 },
  ]);
  const hits: { step: number; subject: number; amount: number; ref?: string }[] = [];
  const record = () => {
    for (const e of world.events)
      if (e.type === 'hit' && e.ref === TRAIL.id)
        hits.push({ step: e.step, subject: e.subject ?? -1, amount: e.amount ?? 0, ref: e.ref });
  };
  stepSkills(world, press(Button.dash, NORTH), world.skills, targets);
  record();
  for (let i = 1; i < steps; i++) {
    stepSkills(world, NEUTRAL_FRAME, world.skills, targets);
    record();
  }
  return { hits, targets };
}

describe('the dash trail', () => {
  it('burns the Hollow on the line every `every` steps until `lasts` steps after the dash', () => {
    const world = trailWorld([TRAIL.id]);
    const start = world.step;
    const { hits, targets } = dashThrough(world, 200);
    const line = world.skills.trail;
    expect(line).toHaveLength(0); // gone once it has burnt out
    const steps = [...new Set(hits.map((h) => h.step - start))];
    // The dash starts at 0 and its last step is 10: the line grows to 11, burns from 15 every 15 to 11 + 120.
    expect(steps).toEqual([15, 30, 45, 60, 75, 90, 105, 120]);
    for (const h of hits) expect(h.amount).toBe(8);
    expect(new Set(hits.map((h) => h.subject))).toEqual(new Set([0, 1]));
    expect(targets.health[2]).toBe(1000);
  });

  it('is laid from where the dash starts to where it ends', () => {
    const world = trailWorld([TRAIL.id]);
    const x0 = world.wayfarer.x;
    const z0 = world.wayfarer.z;
    dashThrough(world, 20);
    const [l] = world.skills.trail;
    expect(l).toMatchObject({ x0, z0, grows: 11, until: 131 });
    expect(l?.x1).toBeCloseTo(x0, 6);
    expect(l?.z1).toBeCloseTo(z0 + 5, 6);
  });

  it('is not laid without the effect', () => {
    const world = trailWorld([]);
    const { hits } = dashThrough(world, 60);
    expect(hits).toHaveLength(0);
    expect(world.skills.trail).toHaveLength(0);
  });
});
