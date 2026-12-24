// The cost of a step (card M0.A5; the aim, docs/architecture/technical-design.md#the-simulation: under 0.5 ms on a
// mid phone for a full boss fight). Measured on the sample causeway with the game's content and the random player, in
// batches after a warm-up; the median batch is the cost. The number goes to docs/systems/simulation.md#the-cost;
// M3.D2 keeps the budget once the Hollow fight.
import { describe, expect, it } from 'vitest';
import wander from './golden/causeway_wander.json';
import { sampleOptions } from './golden/sample';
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
    perStep.sort((a, b) => a - b);
    const median = perStep[BATCHES >> 1] ?? Number.NaN;
    const worst = perStep.at(-1) ?? Number.NaN;
    console.log(
      `step cost: median ${(median * 1000).toFixed(2)} µs, worst batch ${(worst * 1000).toFixed(2)} µs`,
    );
    expect(median).toBeLessThan(AIM_MS);
  });
});
