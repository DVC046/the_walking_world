// Circles on the cell grid (card M0.A3): never inside a wall from any start and any input, sliding at the speed along
// the wall, no gap narrower than the body passed, no corner-to-corner pair crossed.
import { Rng } from '@ww/shared';
import { FLOOR } from '@ww/worldgen';
import { describe, expect, it } from 'vitest';
import { TEST_CONTENT, TEST_MAP, TEST_WAYFARER, testOptions } from '../fixtures';
import { frameMove, type InputFrame, NEUTRAL_FRAME, quantizeMove } from '../input';
import { step } from '../step';
import { createWorld, type SimMap } from '../world';
import { type Body, type Grid, MAX_MOVE_PER_STEP, moveBody, overlapsBlocked } from './collide';

/** An open field of `size` cells with a cliff rim and the given cells blocked. */
function field(size: number, blocked: readonly [number, number][] = []): Grid {
  const cells = new Uint8Array(size * size);
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++)
      if (x === 0 || z === 0 || x === size - 1 || z === size - 1) cells[z * size + x] = FLOOR.cliff;
  for (const [x, z] of blocked) cells[z * size + x] = FLOOR.ruin;
  return { width: size, height: size, cells };
}

/** Pushes a body with a constant velocity for `steps` steps (its velocity reset each step, as a held stick would). */
function push(grid: Grid, body: Body, radius: number, vx: number, vz: number, steps: number): void {
  for (let i = 0; i < steps; i++) {
    body.vx = vx;
    body.vz = vz;
    moveBody(grid, body, radius);
    expect(overlapsBlocked(grid, body.x, body.z, radius)).toBe(false);
  }
}

describe('moveBody', () => {
  it('stops at a wall, touching it, and takes the velocity into it away', () => {
    const grid = field(12);
    const body = { x: 6, z: 6, vx: 0, vz: 0 };
    push(grid, body, 0.4, 0, 5, 200);
    expect(body.z).toBeCloseTo(11 - 0.4, 6);
    expect(body.vz).toBe(0);
    expect(body.x).toBe(6);
  });

  it('never moves more than its most per step, whatever the velocity', () => {
    const grid = field(40);
    const body = { x: 5, z: 5, vx: 3000, vz: 4000 };
    moveBody(grid, body, 0.4);
    expect(Math.hypot(body.x - 5, body.z - 5)).toBeCloseTo(MAX_MOVE_PER_STEP, 12);
  });

  it('passes a one-cell gap with a body narrower than it, never with a wider one', () => {
    // A wall across z 8 with one open cell at x 6.
    const wall: [number, number][] = [];
    for (let x = 1; x < 15; x++) if (x !== 6) wall.push([x, 8]);
    const grid = field(16, wall);
    for (const [radius, passes] of [
      [0.2, true],
      [0.49, true],
      [0.51, false],
      [0.8, false],
    ] as const) {
      const body = { x: 6.5, z: 4, vx: 0, vz: 0 };
      // Straight at the gap, then a wiggle along the wall: the wide body must find no way through either.
      push(grid, body, radius, 0, 5.5, 120);
      for (let i = 0; i < 20; i++) push(grid, body, radius, i % 2 ? 4 : -4, 5.5, 15);
      push(grid, body, radius, 0, 5.5, 120);
      expect(body.z > 9, `radius ${radius}`).toBe(passes);
    }
  });

  it('never crosses two ruins touching corner to corner', () => {
    // Ruins at (5, 5) and (6, 6): the open cells (6, 5) and (5, 6) meet only at the point (6, 6).
    const grid = field(12, [
      [5, 5],
      [6, 6],
    ]);
    for (const radius of [0.2, 0.4, 1]) {
      const body = { x: 6 + radius + 0.01, z: 6 - radius - 0.01, vx: 0, vz: 0 };
      push(grid, body, radius, -10, 10, 300);
      expect(body.x >= 6 && body.z <= 6, `radius ${radius}`).toBe(true);
    }
  });
});

describe('the Wayfarer against the map', () => {
  it('slides along a wall at the stick’s speed along it when pushed diagonally into it', () => {
    // From the start, north-east into the cliff on the strip's east side (x 20): it slides north along it.
    const world = createWorld(testOptions());
    const frame: InputFrame = { ...NEUTRAL_FRAME, ...quantizeMove(1, 1) };
    const move = frameMove(frame);
    const along = move.z * move.strength * TEST_WAYFARER.speed;
    const w = world.wayfarer;
    for (let i = 0; i < 200 && w.x < 20 - TEST_WAYFARER.radius - 1e-6; i++) step(world, frame);
    for (let i = 0; i < 30; i++) step(world, frame);
    expect(w.x).toBeCloseTo(20 - TEST_WAYFARER.radius, 6);
    const z0 = w.z;
    for (let i = 0; i < 60; i++) step(world, frame);
    expect(w.z - z0).toBeCloseTo(along, 9); // 60 steps: one second
    expect(w.vz).toBeCloseTo(along, 9);
  });
});

/** A random walled field with a quarter of its cells in ruin. */
function randomMap(rng: Rng, size: number): SimMap {
  const blocked: [number, number][] = [];
  for (let z = 1; z < size - 1; z++)
    for (let x = 1; x < size - 1; x++) if (rng.chance(0.25)) blocked.push([x, z]);
  const grid = field(size, blocked);
  return {
    id: 'test_random',
    ...grid,
    start: { x: 0, z: 0 },
    route: [
      { x: 1, z: 1 },
      { x: 1, z: size - 1 },
    ],
  };
}

/** A start where the circle fits. */
function fittingStart(rng: Rng, grid: Grid, radius: number): { x: number; z: number } {
  for (;;) {
    const p = { x: rng.range(0, grid.width), z: rng.range(0, grid.height) };
    if (!overlapsBlocked(grid, p.x, p.z, radius)) return p;
  }
}

/** A restless player: a new stick and aim every few steps, often a full stick. */
function restless(rng: Rng): () => InputFrame {
  let frame: InputFrame = NEUTRAL_FRAME;
  return () => {
    if (rng.chance(0.15)) {
      frame = rng.chance(0.5)
        ? { ...NEUTRAL_FRAME, ...quantizeMove(rng.range(-1, 1), rng.range(-1, 1)) }
        : { ...NEUTRAL_FRAME, x: rng.int(-127, 127), y: rng.int(-127, 127), ax: rng.int(-3, 3) };
    }
    return frame;
  };
}

describe('the property: never inside a wall', () => {
  it('from any start and any input, for 5,000 steps, on random maps and the test strip', () => {
    const rng = new Rng('never-inside');
    for (let run = 0; run < 16; run++) {
      const wayfarer = {
        ...TEST_WAYFARER,
        radius: rng.range(0.2, 1),
        speed: rng.range(1, 15),
        accel: rng.int(1, 60),
      };
      const base = run % 4 === 0 ? TEST_MAP : randomMap(rng, 20);
      const map = { ...base, start: fittingStart(rng, base, wayfarer.radius) };
      const world = createWorld({
        ...testOptions(),
        map,
        content: { ...TEST_CONTENT, wayfarers: { [wayfarer.id]: wayfarer } },
      });
      const frames = restless(rng);
      const w = world.wayfarer;
      for (let i = 0; i < 5000; i++) {
        step(world, frames());
        if (overlapsBlocked(map, w.x, w.z, wayfarer.radius))
          throw new Error(`run ${run}, step ${i}: inside a wall at ${w.x}, ${w.z} (r ${wayfarer.radius})`);
        if (!(Math.hypot(w.vx, w.vz) <= wayfarer.speed + 1e-9)) throw new Error(`run ${run}: too fast`);
      }
    }
  });
});
