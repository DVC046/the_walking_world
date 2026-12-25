// The end of a map (card M1.A6, docs/systems/journey.md#the-end-of-a-map): completed when the colossus has arrived with
// the Wayfarer in its Wake, fallen when the colossus has no vitality or the Wayfarer falls with no core energy to be
// lifted; a fallen Wayfarer lies still and is lifted and set down beside the colossus (M4.A4); `map_ended` once, with a summary.
import { describe, expect, it } from 'vitest';
import { testOptions } from '../fixtures';
import { hashWorld } from '../hash';
import { hollowWorld, place, TEST_HOLLOWLING } from '../hollow/fixtures';
import { NEUTRAL_FRAME } from '../input';
import { mapResult } from '../journey/play';
import { runSteps, step } from '../step';
import { LANDING_RINGS } from '../wayfarer/recall';
import { createWorld, type World } from '../world';
import { LIFT_HEALTH, LIFT_STEPS } from './system';

const still = () => NEUTRAL_FRAME;
const push = () => ({ ...NEUTRAL_FRAME, x: 127 });

function ended(world: World): number {
  return world.events.filter((e) => e.type === 'map_ended').length;
}

/** A world whose colossus stands half a metre before its route's end. */
function nearTheEnd(seed: string): World {
  const world = createWorld(testOptions(seed));
  world.colossus.distance = world.colossusPath.length - 0.5;
  return world;
}

describe('the end of a map', () => {
  it('is completed when the colossus has arrived and the Wayfarer stands in its Wake, once', () => {
    const world = nearTheEnd('complete');
    const c = world.colossus;
    const w = world.wayfarer;
    const wake = world.colossusDef.wake.radius;
    // Out of the Wake (but not far): the colossus arrives and waits.
    w.x = 12;
    w.z = 20;
    runSteps(world, 120, still);
    expect(c.arrived).toBe(true);
    expect(world.ended).toBe(false);
    expect(Math.hypot(w.x - c.x, w.z - c.z)).toBeGreaterThan(wake);
    w.x = c.x;
    w.z = c.z - wake + 1;
    step(world, still());
    expect(ended(world)).toBe(1);
    expect(world.events.find((e) => e.type === 'map_ended')?.ref).toBe('completed');
    expect(world.ended).toBe(true);
    expect(world.objective.summary).toMatchObject({
      outcome: 'completed',
      steps: world.step - 1,
      lifted: 0,
      zonesBroken: 0,
      vitality: world.colossusDef.vitality,
    });
    expect(world.objective.summary?.fell).toBeUndefined();
    step(world, still());
    expect(ended(world)).toBe(0);
  });

  it('is fallen when the colossus has no vitality left', () => {
    const world = createWorld(testOptions('colossus'));
    runSteps(world, 30, still);
    world.colossus.vitality = 0;
    step(world, still());
    expect(world.events.find((e) => e.type === 'map_ended')?.ref).toBe('fallen');
    expect(world.objective.summary).toMatchObject({ outcome: 'fallen', fell: 'colossus', vitality: 0 });
  });

  it('lifts a fallen Wayfarer with core energy: it lies still, then stands beside the colossus with half its health', () => {
    const world = createWorld(testOptions('lift'));
    runSteps(world, 30, still);
    const w = world.wayfarer;
    const c = world.colossus;
    const cost = world.colossusDef.coreEnergy.lift;
    w.health = 0;
    const before = c.energy;
    step(world, push());
    const fell = world.step - 1;
    expect(world.ended).toBe(false);
    expect(world.objective.fellAt).toBe(fell);
    expect(c.energy).toBeCloseTo(
      Math.min(c.maxEnergy, before + world.colossusDef.coreEnergy.regen / 60) - cost,
      9,
    );
    const x = w.x;
    const z = w.z;
    // Down, it lies where it fell whatever the stick says, and nothing hurts it.
    while (world.step <= fell + LIFT_STEPS - 1) {
      step(world, push());
      expect(w.health).toBe(0);
      expect(w.x).toBe(x);
      expect(w.z).toBe(z);
    }
    step(world, push());
    const lifted = world.events.find((e) => e.type === 'wayfarer_lifted');
    expect(lifted?.amount).toBe(cost);
    expect(w.health).toBe(Math.ceil(w.maxHealth * LIFT_HEALTH));
    expect(Math.hypot(w.x - c.x, w.z - c.z)).toBeGreaterThan(LANDING_RINGS[0] - 1e-6);
    expect(w.mercyUntil).toBe(world.step - 1 + world.wayfarerDef.mercy);
    expect(world.objective).toMatchObject({ fellAt: -1, liftAt: -1, lifted: 1 });
    // On its feet again, it moves.
    const landed = w.x;
    step(world, push());
    expect(w.x).toBeGreaterThan(landed);
  });

  it('is fallen when the Wayfarer falls with no core energy to lift them', () => {
    const world = createWorld(testOptions('no-energy'));
    runSteps(world, 30, still);
    world.colossus.energy = world.colossusDef.coreEnergy.lift - 5;
    world.wayfarer.health = 0;
    step(world, still());
    expect(world.ended).toBe(true);
    expect(world.objective.summary).toMatchObject({ outcome: 'fallen', fell: 'wayfarer', lifted: 0 });
  });

  it('counts the zones that broke and the Hollow defeated', () => {
    const world = hollowWorld('count');
    world.wayfarer.x = 6;
    world.wayfarer.z = 40;
    const c = world.colossus;
    const legs = c.zones.find((z) => z.zone === 'legs');
    if (legs) legs.integrity = 1;
    // Not quiet: the zone does not mend before the bite lands.
    c.hurtAt = 1e9;
    const i = place(world, TEST_HOLLOWLING.id, c.x + 7, c.z + 1);
    for (let s = 0; s < 600 && world.objective.zonesBroken === 0; s++) step(world, still());
    expect(legs?.broken).toBe(true);
    expect(world.objective.zonesBroken).toBe(1);
    world.hollow.table.health[i] = 0;
    step(world, still());
    expect(world.objective.defeated).toBe(1);
    // By kind too, for the Living Archive's creatures.
    expect(world.objective.kinds).toEqual({ [TEST_HOLLOWLING.id]: 1 });
    expect(mapResult(world).summary).toMatchObject({
      outcome: 'left',
      defeatedKinds: { [TEST_HOLLOWLING.id]: 1 },
      found: [],
      memories: [],
    });
  });

  it('hashes equal runs alike, a fall and a lift included', () => {
    const play = () => {
      const world = createWorld(testOptions('hash'));
      runSteps(world, 30, still);
      world.wayfarer.health = 0;
      runSteps(world, LIFT_STEPS + 10, push);
      return hashWorld(world);
    };
    expect(play()).toBe(play());
  });
});
