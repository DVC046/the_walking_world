// The cost of a step (card M0.A5; the aim, docs/architecture/technical-design.md#the-simulation: under 0.5 ms on a
// mid phone for a full boss fight). Measured with the game's content in batches; the median batch is the cost. The
// numbers go to docs/systems/simulation.md#the-cost. Two fights: the sample causeway with the random player (60
// Hollow, the cap, after a warm-up), and the Black Gate's boss with its adds (card M3.D2): the guardian plays the map
// to the Maw's entrance, then every step to its fall is timed, with the most Hollow alive at once.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { blackGate } from './colossus/arena.fixtures';
import wander from './golden/causeway_wander.json';
import { PLAYERS, sampleOptions } from './golden/sample';
import { random } from './scripted';
import { step } from './step';
import { createWorld } from './world';

// The package has no DOM or Node types; `performance` and `console` are in both (a test, never the simulation, reads a clock).
declare const performance: { now(): number };
declare const console: { log(text: string): void };

const AIM_MS = 0.5;
const WARM_UP = 1200;
const BATCH = 1000;
const BATCHES = 30;
/** The boss fight's batches: shorter, so the fight (about a minute) gives enough of them. */
const BOSS_BATCH = 250;
const BOSS_SEED = 'gate-1';
const LIMIT = 8 * 60 * STEPS_PER_SECOND;

const µs = (ms: number) => `${(ms * 1000).toFixed(2)} µs`;

/** The median and the worst of per-step costs (ms). */
function spread(perStep: number[]): { median: number; worst: number } {
  const sorted = [...perStep].sort((a, b) => a - b);
  return { median: sorted[sorted.length >> 1] ?? Number.NaN, worst: sorted.at(-1) ?? Number.NaN };
}

describe('the cost of a step', () => {
  it(`stays under ${AIM_MS} ms on the sample causeway`, () => {
    const world = createWorld(sampleOptions('cost', wander.start, wander.encounter));
    const play = random('cost');
    for (let i = 0; i < WARM_UP; i++) step(world, play(world));
    const perStep: number[] = [];
    for (let b = 0; b < BATCHES; b++) {
      const t0 = performance.now();
      for (let i = 0; i < BATCH; i++) step(world, play(world));
      perStep.push((performance.now() - t0) / BATCH);
    }
    const { median, worst } = spread(perStep);
    console.log(`step cost: median ${µs(median)}, worst batch ${µs(worst)}`);
    expect(median).toBeLessThan(AIM_MS);
  });

  it(`stays under ${AIM_MS} ms through the Ashen Maw's fight with its adds`, () => {
    const world = createWorld(blackGate(BOSS_SEED));
    const play = PLAYERS.guardian(BOSS_SEED);
    // To the boss's entrance (the Black Gate's boss phase, at 0.66 of the walk).
    let entered = false;
    while (!entered && !world.ended && world.step < LIMIT) {
      step(world, play(world));
      entered = world.events.some((e) => e.type === 'elite_entered');
    }
    expect(entered).toBe(true);
    const from = world.step;
    let fell = false;
    let most = 0;
    let roars = 0;
    let slowest = { ms: 0, at: 0, alive: 0 };
    const perStep: number[] = [];
    while (!fell && !world.ended && world.step < LIMIT) {
      const t0 = performance.now();
      for (let i = 0; i < BOSS_BATCH && !world.ended; i++) {
        const s0 = performance.now();
        step(world, play(world));
        const ms = performance.now() - s0;
        const alive = world.hollow.table.alive;
        if (ms > slowest.ms) slowest = { ms, at: world.step - from, alive };
        most = Math.max(most, alive);
        for (const e of world.events) {
          if (e.type === 'objective' && e.ref === 'boss') fell = true;
          if (e.type === 'boss_roared') roars++;
        }
      }
      perStep.push((performance.now() - t0) / BOSS_BATCH);
    }
    const { median, worst } = spread(perStep);
    console.log(
      `boss fight step cost: median ${µs(median)}, worst batch ${µs(worst)}, ${perStep.length} batches over ${((world.step - from) / STEPS_PER_SECOND).toFixed(0)} s, at most ${most} Hollow alive, ${roars} roars; the slowest step ${slowest.ms.toFixed(2)} ms, ${slowest.at} steps in with ${slowest.alive} alive`,
    );
    expect(fell).toBe(true);
    expect(median).toBeLessThan(AIM_MS);
  });
});
