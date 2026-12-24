// Pickups (card M2.A3, docs/systems/exploration.md#pickups): drops from a fallen Hollow and a found site by data, the
// drift within the pickup radius (wider in the Wake), a relic carried (slower, no Dash), dropped where the Wayfarer
// falls and taken again, delivered in the Wake; the map's summary keeps what was taken however it ends; equal hashes.
import type { Discovery, Resource } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { TEST_COLOSSUS, TEST_WAYFARER, testOptions } from '../fixtures';
import { hashWorld } from '../hash';
import { HOLLOW_CONTENT, place, TEST_HOLLOWLING, TEST_QUIET } from '../hollow/fixtures';
import { Button, type InputFrame, NEUTRAL_FRAME } from '../input';
import { LIFT_STEPS } from '../objective/system';
import { runSteps, step } from '../step';
import { type Content, createWorld, type SimMap, type World } from '../world';
import { DRIFT_SPEED, pickupRadius } from './system';

const FRAGMENT: Resource = {
  id: 'test_fragment',
  name: 'resource.test_fragment.name',
  hint: 'resource.test_fragment.hint',
  kind: 'fragment',
  radius: 0.2,
  magnet: true,
  carried: false,
  asset: 'test_fragment',
};
const STONE: Resource = { ...FRAGMENT, id: 'test_stone', kind: 'material', radius: 0.25 };
const LENS: Resource = {
  ...FRAGMENT,
  id: 'test_lens',
  kind: 'relic',
  radius: 0.3,
  magnet: false,
  carried: true,
  carrySpeed: 0.7,
};
const VAULT: Discovery = {
  id: 'test_vault',
  name: 'discovery.test_vault.name',
  hint: 'discovery.test_vault.hint',
  kind: 'workshop',
  channel: 30,
  interruptible: false,
  rewards: [
    { kind: 'resource', resource: LENS.id, min: 1, max: 1 },
    { kind: 'resource', resource: STONE.id, min: 3, max: 3 },
  ],
  once: 'journey',
  asset: 'test_vault',
};
/** A Hollowling that always drops two stones beside its fragment. */
const DROPPER = {
  ...TEST_HOLLOWLING,
  drops: { fragments: 1, table: [{ resource: STONE.id, chance: 1, count: 2 }] },
};

const CONTENT: Content = {
  ...HOLLOW_CONTENT,
  enemies: { ...HOLLOW_CONTENT.enemies, [DROPPER.id]: DROPPER },
  resources: { [STONE.id]: STONE, [LENS.id]: LENS, [FRAGMENT.id]: FRAGMENT },
  discoveries: { [VAULT.id]: VAULT },
};

/** Beyond the Wake while the colossus starts (it stands at the strip's south end): exploring. */
const OUT = { x: 12, z: 30 };
/** Inside the Wake: the Wayfarer's start. */
const IN = { x: 12, z: 6 };

function pickupWorld(seed = 'pickups', map?: Partial<SimMap>): World {
  const options = testOptions(seed);
  return createWorld({
    ...options,
    map: { ...options.map, encounter: TEST_QUIET.id, ...map },
    content: CONTENT,
  });
}

function standAt(world: World, at: { x: number; z: number }): void {
  world.wayfarer.x = at.x;
  world.wayfarer.z = at.z;
}

function lay(world: World, resource: Resource, x: number, z: number, amount = 1): void {
  const res = world.pickups.resources.findIndex((r) => r.id === resource.id);
  world.pickups.lying.push({ x, z, res, amount, drifting: false });
}

function taken(world: World, resource: Resource): number {
  return world.pickups.taken[world.pickups.resources.findIndex((r) => r.id === resource.id)] ?? 0;
}

const still = () => NEUTRAL_FRAME;
const HOLD: InputFrame = { ...NEUTRAL_FRAME, buttons: Button.interact };
const hold = () => HOLD;
const NORTH: InputFrame = { ...NEUTRAL_FRAME, y: 127 };

/** Runs `count` steps and returns the events of a type met. */
function eventsIn(world: World, type: string, count: number, frames: (s: number) => InputFrame) {
  const met: { x: number; z: number; ref?: string; amount?: number }[] = [];
  for (let s = 0; s < count; s++) {
    step(world, frames(world.step));
    for (const e of world.events) if (e.type === type) met.push(e);
  }
  return met;
}

describe('pickups', () => {
  it('know resources by their index in id order, and the fragment by its kind', () => {
    const world = pickupWorld();
    expect(world.pickups.resources.map((r) => r.id)).toEqual([FRAGMENT.id, LENS.id, STONE.id]);
    expect(world.pickups.fragment).toBe(0);
  });

  it('drop from a fallen Hollow by its data: its fragments and its table, round where it fell', () => {
    const world = pickupWorld();
    standAt(world, OUT);
    const i = place(world, DROPPER.id, 12, 20);
    world.hollow.table.health[i] = 0;
    step(world, NEUTRAL_FRAME);
    const lying = world.pickups.lying;
    expect(lying.map((p) => [world.pickups.resources[p.res]?.id, p.amount])).toEqual([
      [FRAGMENT.id, 1],
      [STONE.id, 2],
    ]);
    for (const p of lying) expect(Math.hypot(p.x - 12, p.z - 20)).toBeLessThan(0.5);
    expect(world.streams.get('drops')?.draws).toBe(1);
  });

  it('drift in within the pickup radius and are taken, and lie still beyond it', () => {
    const world = pickupWorld();
    standAt(world, OUT);
    expect(pickupRadius(world)).toBe(TEST_WAYFARER.pickupRadius);
    lay(world, STONE, OUT.x + 2.4, OUT.z, 3);
    lay(world, FRAGMENT, OUT.x, OUT.z - 2.6, 1);
    const picked = eventsIn(world, 'pickup', 30, still);
    expect(picked).toEqual([expect.objectContaining({ ref: STONE.id, amount: 3 })]);
    expect(taken(world, STONE)).toBe(3);
    expect(world.pickups.lying).toHaveLength(1);
    expect(world.pickups.lying[0]).toMatchObject({ x: OUT.x, z: OUT.z - 2.6, drifting: false });
  });

  it('drift at their speed, taken in the steps the distance needs', () => {
    const world = pickupWorld();
    standAt(world, OUT);
    lay(world, STONE, OUT.x + 2.4, OUT.z);
    const touch = TEST_WAYFARER.radius + STONE.radius;
    const steps = Math.ceil((2.4 - touch) / (DRIFT_SPEED / 60));
    runSteps(world, steps - 1, still);
    expect(taken(world, STONE)).toBe(0);
    runSteps(world, 1, still);
    expect(taken(world, STONE)).toBe(1);
  });

  it('drift from farther inside the Wake: the radius × the Wake’s pickup', () => {
    const world = pickupWorld();
    standAt(world, IN);
    const wide = TEST_WAYFARER.pickupRadius * TEST_COLOSSUS.wake.pickup;
    expect(pickupRadius(world)).toBe(wide);
    lay(world, STONE, IN.x + wide - 0.1, IN.z);
    lay(world, STONE, IN.x - wide - 0.1, IN.z);
    runSteps(world, 60, still);
    expect(taken(world, STONE)).toBe(1);
    expect(world.pickups.lying).toHaveLength(1);
  });

  it('carry a relic taken by holding interact: slower, Dash locked', () => {
    const world = pickupWorld();
    standAt(world, OUT);
    lay(world, LENS, OUT.x + 2, OUT.z);
    runSteps(world, 10, still);
    expect(world.pickups.carrying).toBe(-1);
    const picked = eventsIn(world, 'pickup', 1, hold);
    expect(picked).toEqual([expect.objectContaining({ ref: LENS.id, amount: 1 })]);
    expect(world.pickups.carrying).toBe(1);
    expect(world.pickups.lying).toHaveLength(0);
    expect(taken(world, LENS)).toBe(0);

    runSteps(world, 30, () => NORTH);
    expect(Math.hypot(world.wayfarer.vx, world.wayfarer.vz)).toBeCloseTo(TEST_WAYFARER.speed * 0.7, 6);
    runSteps(world, 20, () => ({ ...NORTH, buttons: Button.dash }));
    expect(world.skills.slots.dash.uses).toBe(0);
    expect(world.pickups.carrying).toBe(1);
  });

  it('drop the relic where the Wayfarer falls; taken again, delivered in the Wake once', () => {
    const world = pickupWorld();
    standAt(world, OUT);
    lay(world, LENS, OUT.x, OUT.z);
    runSteps(world, 1, hold);
    expect(world.pickups.carrying).toBe(1);

    world.wayfarer.health = 0;
    step(world, NEUTRAL_FRAME);
    expect(world.pickups.carrying).toBe(-1);
    expect(world.pickups.lying).toEqual([
      expect.objectContaining({ x: OUT.x, z: OUT.z, res: 1, amount: 1, drifting: false }),
    ]);
    runSteps(world, LIFT_STEPS, still);
    expect(world.wayfarer.health).toBeGreaterThan(0);
    expect(world.pickups.lying).toHaveLength(1);

    standAt(world, OUT);
    runSteps(world, 1, hold);
    expect(world.pickups.carrying).toBe(1);
    const c = world.colossus;
    standAt(world, { x: c.x, z: c.z + 4 });
    const delivered = eventsIn(world, 'relic_delivered', 30, hold);
    expect(delivered).toEqual([expect.objectContaining({ ref: LENS.id, amount: 1 })]);
    expect(world.pickups.carrying).toBe(-1);
    expect(world.pickups.delivered).toEqual([LENS.id]);
    expect(taken(world, LENS)).toBe(1);
    // Free of it, the Wayfarer dashes again.
    runSteps(world, 2, () => ({ ...NORTH, buttons: Button.dash }));
    expect(world.skills.slots.dash.uses).toBe(1);
  });

  it('drop a found site’s rewards at it: materials drift in, the relic is taken by the hold', () => {
    const world = pickupWorld('vault', {
      sites: [{ index: 0, discovery: VAULT.id, guard: null, at: OUT, post: null }],
    });
    standAt(world, { x: OUT.x, z: OUT.z - 1 });
    const found = eventsIn(world, 'site_found', VAULT.channel, hold);
    expect(found).toHaveLength(1);
    runSteps(world, 30, hold);
    expect(taken(world, STONE)).toBe(3);
    expect(world.pickups.carrying).toBe(1);
    expect(world.pickups.lying).toHaveLength(0);
  });

  it('keep what was taken in the summary when the map fails, but not a relic still carried', () => {
    const world = pickupWorld();
    standAt(world, OUT);
    lay(world, STONE, OUT.x, OUT.z, 4);
    lay(world, FRAGMENT, OUT.x, OUT.z, 7);
    lay(world, LENS, OUT.x, OUT.z);
    runSteps(world, 2, hold);
    expect(world.pickups.carrying).toBe(1);
    world.colossus.vitality = 0;
    step(world, NEUTRAL_FRAME);
    expect(world.objective.summary).toMatchObject({
      outcome: 'fallen',
      fell: 'colossus',
      fragments: 7,
      materials: { [STONE.id]: 4 },
    });
  });

  it('give equal hashes for equal seeds and frames', () => {
    const play = () => {
      const world = pickupWorld('equal');
      standAt(world, OUT);
      for (let k = 0; k < 4; k++) place(world, DROPPER.id, 10 + k, 28);
      for (let k = 0; k < 4; k++) world.hollow.table.health[k] = 0;
      lay(world, LENS, OUT.x + 1, OUT.z);
      runSteps(world, 240, (s) => (s % 50 < 25 ? HOLD : NORTH));
      return hashWorld(world);
    };
    expect(play()).toBe(play());
  });
});
