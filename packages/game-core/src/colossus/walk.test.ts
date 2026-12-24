// The colossus walks its route (card M0.A4): it reaches the end in the steps its speed gives, never leaves the route,
// lands its feet in order and never on a blocked cell, slows while the Wayfarer is far, and ends the map when the
// Wayfarer comes to it. The sample is worldgen's causeway from the game's modules and colossus.
import {
  BOONS_BY_ID,
  COLOSSI,
  COLOSSI_BY_ID,
  DISCOVERIES_BY_ID,
  ENCOUNTERS_BY_ID,
  ENEMIES_BY_ID,
  MEMORIES_BY_ID,
  MODULES,
  REGIONS,
  RESOURCES_BY_ID,
  SKILLS_BY_ID,
  STRUCTURES_BY_ID,
  SUPPORTS_BY_ID,
  UPGRADES_BY_ID,
  WAYFARERS,
  WAYFARERS_BY_ID,
  WEAPONS_BY_ID,
} from '@ww/game-data';
import { Rng } from '@ww/shared';
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { blockedAt, causeway, type WalkMap } from '@ww/worldgen';
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../events';
import { TEST_COLOSSUS, TEST_CONTENT, TEST_MAP, testOptions } from '../fixtures';
import { type InputFrame, NEUTRAL_FRAME, quantizeMove } from '../input';
import { overlapsBlocked, overlapsCircle } from '../move/collide';
import { step } from '../step';
import { createWorld, type World, type WorldOptions } from '../world';
import { gaitOf } from './gait';
import { distanceToRoute } from './path';
import { SPEED_EASE_STEPS, standingFeet } from './walk';

const colossusDef = COLOSSI[0] as (typeof COLOSSI)[number];
const wayfarerDef = WAYFARERS[0] as (typeof WAYFARERS)[number];

/** The sample causeway with the game's content. */
function sampleOptions(): WorldOptions {
  const region = (REGIONS[0] as (typeof REGIONS)[number]).id;
  const { map, problems } = causeway(region, MODULES, { wayfarer: wayfarerDef, colossus: colossusDef });
  if (!map || problems.length) throw new Error(`the sample: ${problems.join('; ')}`);
  return {
    map,
    seed: 'sample',
    start: { wayfarer: wayfarerDef.id, colossus: colossusDef.id },
    content: {
      wayfarers: WAYFARERS_BY_ID,
      weapons: WEAPONS_BY_ID,
      skills: SKILLS_BY_ID,
      colossi: COLOSSI_BY_ID,
      supports: SUPPORTS_BY_ID,
      structures: STRUCTURES_BY_ID,
      upgrades: UPGRADES_BY_ID,
      boons: BOONS_BY_ID,
      enemies: ENEMIES_BY_ID,
      resources: RESOURCES_BY_ID,
      discoveries: DISCOVERIES_BY_ID,
      memories: MEMORIES_BY_ID,
      encounters: ENCOUNTERS_BY_ID,
    },
  };
}

/** Keeps the Wayfarer standing under the colossus's belly, between its feet: near, and never stepped on. */
function keepNear(world: World): void {
  world.wayfarer.x = world.colossus.x;
  world.wayfarer.z = world.colossus.z;
  world.wayfarer.vx = 0;
  world.wayfarer.vz = 0;
}

interface Walked {
  steps: number;
  footfalls: SimEvent[];
  ended: SimEvent[];
  /** The farthest the colossus's centre strayed from the route. */
  off: number;
}

/** Steps until the colossus arrives (at most `limit` steps), the Wayfarer kept near; checks every foot on the way. */
function walkToTheEnd(world: World, limit: number): Walked {
  const footfalls: SimEvent[] = [];
  const ended: SimEvent[] = [];
  let off = 0;
  const c = world.colossus;
  for (let i = 0; i < limit && !c.arrived; i++) {
    keepNear(world);
    step(world, NEUTRAL_FRAME);
    for (const e of world.events)
      (e.type === 'footfall' ? footfalls : e.type === 'map_ended' ? ended : []).push(e);
    off = Math.max(off, distanceToRoute(world.map.route, c.x, c.z));
    for (const f of c.feet) {
      // Feet beyond the south and north edges (walking in and out) stand off the map, as worldgen's check allows.
      for (const [x, z] of [
        [f.x, f.z],
        [f.tx, f.tz],
      ] as const) {
        if (z < 0 || z >= world.map.height) continue;
        if (blockedAt(world.map, x, z))
          throw new Error(`step ${world.step}: a foot on a blocked cell at ${x}, ${z}`);
      }
    }
  }
  return { steps: world.step, footfalls, ended, off };
}

describe('the colossus on the sample causeway', () => {
  const world = createWorld(sampleOptions());
  const length = world.colossusPath.length;
  const routeLength = (world.map as WalkMap).length;
  const walked = walkToTheEnd(world, 60 * 60 * 10);

  it('reaches the end of the route in the steps its walking speed gives', () => {
    expect(world.colossus.arrived).toBe(true);
    // The path cuts the bends a little: within a metre of the route's own length.
    expect(length).toBeLessThanOrEqual(routeLength);
    expect(length).toBeGreaterThan(routeLength - 1);
    const expected = Math.ceil(length / (colossusDef.walkSpeed / STEPS_PER_SECOND));
    expect(Math.abs(walked.steps - expected)).toBeLessThanOrEqual(1);
    const end = world.map.route.at(-1);
    expect(world.colossus.x).toBeCloseTo(end?.x ?? Number.NaN, 3);
    expect(world.colossus.z).toBeCloseTo(end?.z ?? Number.NaN, 3);
  });

  it('never leaves the route: its centre stays within a metre of the line, every foot on open ground', () => {
    expect(walked.off).toBeLessThan(1);
  });

  it('lands its feet in the data’s order, one every half step of walking', () => {
    const gait = gaitOf(colossusDef);
    expect(walked.footfalls.length).toBeGreaterThan(40);
    walked.footfalls.forEach((e, k) => {
      const first = walked.footfalls[0]?.subject ?? 0;
      expect(e.subject).toBe((first + k) % gait.count);
    });
    const apart = (gait.stride / gait.count / colossusDef.walkSpeed) * STEPS_PER_SECOND;
    for (let k = 1; k < walked.footfalls.length - 1; k++) {
      const gap = (walked.footfalls[k]?.step ?? 0) - (walked.footfalls[k - 1]?.step ?? 0);
      expect(Math.abs(gap - apart)).toBeLessThanOrEqual(1);
    }
  });

  it('ends the map at the end, once, with the Wayfarer beside it, and walks no further', () => {
    expect(walked.ended).toHaveLength(1);
    const { x, z, distance } = world.colossus;
    for (let i = 0; i < 120; i++) {
      keepNear(world);
      step(world, NEUTRAL_FRAME);
      expect(world.events.filter((e) => e.type === 'map_ended' || e.type === 'footfall')).toEqual([]);
    }
    expect([world.colossus.x, world.colossus.z, world.colossus.distance]).toEqual([x, z, distance]);
    expect(world.colossus.feet.every((f) => !f.air)).toBe(true);
  });
});

describe('the colossus and the Wayfarer far behind', () => {
  // A short leash on the test strip, so the far rule shows within its 48 m.
  const near = { ...TEST_COLOSSUS, wake: { ...TEST_COLOSSUS.wake, radius: 8, far: 12 } };
  const options = (): WorldOptions => ({
    ...testOptions(),
    content: { ...TEST_CONTENT, colossi: { [near.id]: near } },
  });

  it('slows to its waiting speed while the Wayfarer is beyond far, never stops, and walks again when it comes', () => {
    const world = createWorld(options());
    const c = world.colossus;
    const slow = near.walkSpeed * near.wake.waitSpeed;
    let farSince = -1;
    while (!c.arrived && world.step < 10_000) {
      step(world, NEUTRAL_FRAME); // the Wayfarer stays at the start
      const apart = Math.hypot(world.wayfarer.x - c.x, world.wayfarer.z - c.z);
      if (apart > near.wake.far && farSince < 0) farSince = world.step;
      if (farSince >= 0 && world.step - farSince > SPEED_EASE_STEPS && !c.arrived) expect(c.speed).toBe(slow);
      if (!c.arrived) expect(c.speed).toBeGreaterThan(0);
      if (c.distance > 30) break;
    }
    expect(farSince).toBeGreaterThan(0);
    for (let i = 0; i < SPEED_EASE_STEPS; i++) {
      keepNear(world);
      step(world, NEUTRAL_FRAME);
    }
    expect(c.speed).toBe(near.walkSpeed);
  });

  it('waits at the end until the Wayfarer comes within the Wake, then ends the map', () => {
    const world = createWorld(options());
    const c = world.colossus;
    let ended = 0;
    for (let i = 0; i < 20_000 && !c.arrived; i++) step(world, NEUTRAL_FRAME);
    expect(c.arrived).toBe(true);
    for (let i = 0; i < 600; i++) {
      step(world, NEUTRAL_FRAME);
      ended += world.events.filter((e) => e.type === 'map_ended').length;
    }
    expect(ended).toBe(0);
    expect(world.ended).toBe(false);
    world.wayfarer.x = c.x;
    world.wayfarer.z = c.z - near.wake.radius + 1;
    step(world, NEUTRAL_FRAME);
    expect(world.events.map((e) => e.type)).toContain('map_ended');
    expect(world.ended).toBe(true);
  });
});

describe('the feet and the Wayfarer', () => {
  it('a foot that lands on the Wayfarer pushes it out, never into a wall; a standing foot is never walked into', () => {
    const rng = new Rng('feet');
    const world = createWorld(testOptions('feet'));
    const w = world.wayfarer;
    const r = world.wayfarerDef.radius;
    let frame: InputFrame = NEUTRAL_FRAME;
    let landedOn = 0;
    let underFor = 0;
    let longest = 0;
    let before: { x: number; z: number; radius: number }[] = [];
    while (!world.colossus.arrived) {
      // A pest: runs about the feet, often straight at the colossus.
      if (rng.chance(0.1)) {
        const toward = rng.chance(0.6);
        frame = {
          ...NEUTRAL_FRAME,
          ...quantizeMove(
            toward ? world.colossus.x - w.x + rng.range(-3, 3) : rng.range(-1, 1),
            toward ? world.colossus.z - w.z + rng.range(-3, 3) : rng.range(-1, 1),
          ),
        };
      }
      const clearBefore = before.filter((f) => !overlapsCircle(w.x, w.z, r, f));
      const was = { x: w.x, z: w.z };
      step(world, frame);
      for (const e of world.events) {
        const radius = world.colossusDef.feet[e.subject ?? 0]?.radius ?? 0;
        if (e.type === 'footfall' && overlapsCircle(was.x, was.z, r, { x: e.x, z: e.z, radius })) landedOn++;
      }
      if (overlapsBlocked(world.map, w.x, w.z, r)) throw new Error(`step ${world.step}: inside a wall`);
      const now = standingFeet(world);
      // A foot that stood still through the step and was clear of it before is clear of it after.
      for (const f of clearBefore)
        if (now.some((g) => g.x === f.x && g.z === f.z) && overlapsCircle(w.x, w.z, r, f))
          throw new Error(`step ${world.step}: walked into a standing foot`);
      underFor = now.some((f) => overlapsCircle(w.x, w.z, r, f)) ? underFor + 1 : 0;
      longest = Math.max(longest, underFor);
      before = now.map((f) => ({ ...f }));
    }
    // Feet landed on it, and it never stayed under one for long (out at 0.5 m a step, the footfall's push besides).
    expect(landedOn).toBeGreaterThan(0);
    expect(longest).toBeLessThanOrEqual(4);
  });
});

describe('the gait', () => {
  it('stands every foot but one at a time, and none in the air at the start but the first', () => {
    const world = createWorld(testOptions());
    expect(world.colossus.feet.map((f) => f.air)).toEqual([true, false, false, false]);
    for (let i = 0; i < 1200; i++) {
      keepNear(world);
      step(world, NEUTRAL_FRAME);
      expect(world.colossus.feet.filter((f) => f.air).length).toBeLessThanOrEqual(1);
    }
  });

  it('keeps a standing foot where it landed until it lifts', () => {
    const world = createWorld(testOptions());
    const last = world.colossus.feet.map((f) => ({ ...f }));
    for (let i = 0; i < 1200; i++) {
      keepNear(world);
      step(world, NEUTRAL_FRAME);
      world.colossus.feet.forEach((f, k) => {
        const was = last[k];
        if (was && !was.air && !f.air) expect([f.x, f.z]).toEqual([was.x, was.z]);
        last[k] = { ...f };
      });
    }
  });
});

describe('the test strip', () => {
  it('starts with the colossus at the route’s start facing along it, the Wayfarer clear of its feet', () => {
    const world = createWorld(testOptions());
    expect(world.colossus.x).toBeCloseTo(TEST_MAP.route[0]?.x ?? 0, 9);
    expect(world.colossus.z).toBeCloseTo(0, 9);
    expect(world.colossus.heading).toBeCloseTo(0, 4);
    const r = world.wayfarerDef.radius;
    expect(standingFeet(world).some((f) => overlapsCircle(world.wayfarer.x, world.wayfarer.z, r, f))).toBe(
      false,
    );
  });
});
