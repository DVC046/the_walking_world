// The recall (card M2.A4, docs/systems/exploration.md#the-recall): held a second outside the Wake it pulls the Wayfarer
// beside the colossus; a hit restarts it, letting go loses it, inside the Wake it does nothing; a 60 s cooldown, none
// beyond the lost band; a carried relic comes too; the landing is never blocked nor occupied, on the side away from the
// Hollow; equal hashes.
import { Rng } from '@ww/shared';
import type { Resource } from '@ww/shared/schemas';
import { FLOOR } from '@ww/worldgen';
import { describe, expect, it } from 'vitest';
import { wakeBand } from '../colossus/wake';
import { type Blow, hurtWayfarer } from '../damage';
import { TEST_COLOSSUS, TEST_WAYFARER, testOptions } from '../fixtures';
import { hashWorld } from '../hash';
import { HOLLOW_CONTENT, place, TEST_HOLLOWLING, TEST_QUIET } from '../hollow/fixtures';
import { Button, type InputFrame, NEUTRAL_FRAME } from '../input';
import { overlapsBlocked } from '../move/collide';
import { runSteps, step } from '../step';
import { type Content, createWorld, type World } from '../world';
import { canLand, LANDING_RINGS, landingSpot, RECALL_COOLDOWN, RECALL_HOLD, recallCooldown } from './recall';

/** Smaller bands than the game's, so the test strip (24 × 48 m) holds all four. */
const COLOSSUS = { ...TEST_COLOSSUS, wake: { ...TEST_COLOSSUS.wake, radius: 8, far: 20, lost: 30 } };
const LENS: Resource = {
  id: 'test_lens',
  name: 'resource.test_lens.name',
  hint: 'resource.test_lens.hint',
  kind: 'relic',
  radius: 0.3,
  magnet: false,
  carried: true,
  carrySpeed: 0.7,
  asset: 'test_lens',
};
const CONTENT: Content = {
  ...HOLLOW_CONTENT,
  colossi: { [COLOSSUS.id]: COLOSSUS },
  resources: { [LENS.id]: LENS },
};

/** Beyond the Wake (the colossus starts at the strip's south end, z 0): exploring, and lost. */
const OUT = { x: 12, z: 16 };
const LOST = { x: 12, z: 40 };

/** A world with no Hollow coming (`hollow` true: the quiet encounter's kinds, to place some by hand; no stepping). */
function recallWorld(seed = 'recall', hollow = false): World {
  const options = testOptions(seed);
  return createWorld({
    ...options,
    map: hollow ? { ...options.map, encounter: TEST_QUIET.id } : options.map,
    content: CONTENT,
  });
}

function standAt(world: World, at: { x: number; z: number }): void {
  world.wayfarer.x = at.x;
  world.wayfarer.z = at.z;
}

const HOLD: InputFrame = { ...NEUTRAL_FRAME, buttons: Button.recall };
const hold = () => HOLD;
const still = () => NEUTRAL_FRAME;
const BLOW: Blow = { amount: 5, x: 0, z: 0, knockback: 0, source: -1 };

/** Runs `count` steps and returns the steps a `recalled` came in. */
function recalls(world: World, count: number, frames: (s: number) => InputFrame): number[] {
  const at: number[] = [];
  for (let s = 0; s < count; s++) {
    const now = world.step;
    step(world, frames(now));
    if (world.events.some((e) => e.type === 'recalled')) at.push(now);
  }
  return at;
}

/** Whether a body of the Wayfarer's size at (x, z) overlaps the cells, a foot or a Hollow. */
function occupied(world: World, x: number, z: number): boolean {
  const r = TEST_WAYFARER.radius;
  if (overlapsBlocked(world.map, x, z, r)) return true;
  const feet = world.colossus.feet.some((f, k) => {
    const reach = (COLOSSUS.feet[k]?.radius ?? 0) + r;
    return Math.hypot(f.x - x, f.z - z) < reach || Math.hypot(f.tx - x, f.tz - z) < reach;
  });
  const t = world.hollow.table;
  let hollow = false;
  for (let i = 0; i < t.count; i++)
    if (t.used[i] === 1 && Math.hypot((t.x[i] ?? 0) - x, (t.z[i] ?? 0) - z) < (t.radius[i] ?? 0) + r)
      hollow = true;
  return feet || hollow;
}

describe('the recall', () => {
  it('held a second outside the Wake, pulls the Wayfarer into the Wake beside the colossus', () => {
    const world = recallWorld();
    standAt(world, OUT);
    expect(recalls(world, RECALL_HOLD - 1, hold)).toEqual([]);
    expect(world.recall.progress).toBe(RECALL_HOLD - 1);
    expect(recalls(world, 1, hold)).toEqual([RECALL_HOLD - 1]);
    const w = world.wayfarer;
    expect(wakeBand(world)).toBe('wake');
    expect(Math.hypot(w.x - world.colossus.x, w.z - world.colossus.z)).toBeLessThanOrEqual(
      LANDING_RINGS.at(-1) ?? 0,
    );
    expect(w.vx).toBe(0);
    expect(w.vz).toBe(0);
    expect(world.recall).toMatchObject({ progress: 0, count: 1, readyAt: RECALL_HOLD - 1 + RECALL_COOLDOWN });
    expect(world.wake.band).toBe('wake');
  });

  it('does nothing inside the Wake, nor for the fallen', () => {
    const world = recallWorld();
    expect(wakeBand(world)).toBe('wake');
    expect(recalls(world, RECALL_HOLD * 2, hold)).toEqual([]);
    expect(world.recall.progress).toBe(0);
    const fallen = recallWorld();
    standAt(fallen, OUT);
    fallen.wayfarer.health = 0;
    expect(recalls(fallen, RECALL_HOLD * 2, hold)).toEqual([]);
  });

  it('loses the hold when let go', () => {
    const world = recallWorld();
    standAt(world, OUT);
    runSteps(world, RECALL_HOLD - 5, hold);
    step(world, NEUTRAL_FRAME);
    expect(world.recall.progress).toBe(0);
    expect(recalls(world, RECALL_HOLD - 1, hold)).toEqual([]);
    expect(recalls(world, 1, hold)).toHaveLength(1);
  });

  it('restarts when a hit lands during the hold', () => {
    const world = recallWorld();
    standAt(world, OUT);
    runSteps(world, RECALL_HOLD - 2, hold);
    hurtWayfarer(world, BLOW);
    const hitAt = world.step;
    step(world, HOLD);
    expect(world.recall.progress).toBe(0);
    // A full hold again from the step after the hit.
    expect(recalls(world, RECALL_HOLD - 1, hold)).toEqual([]);
    expect(recalls(world, 1, hold)).toEqual([hitAt + RECALL_HOLD]);
  });

  it('rests 60 s after a recall, then may be held again', () => {
    // A long straight road, so the colossus walks the whole minute; the Wayfarer keeps 12 m ahead of it (exploring).
    const options = testOptions('cooldown');
    const map = {
      ...options.map,
      height: 200,
      cells: new Uint8Array(24 * 200),
      route: [
        { x: 12, z: 0 },
        { x: 12, z: 200 },
      ],
    };
    const world = createWorld({ ...options, map, content: CONTENT });
    const ahead = (frame: InputFrame) => () => {
      standAt(world, { x: world.colossus.x, z: world.colossus.z + 12 });
      return frame;
    };
    expect(recalls(world, RECALL_HOLD, ahead(HOLD))).toHaveLength(1);
    expect(recallCooldown(world)).toBe(RECALL_COOLDOWN - 1);
    expect(recalls(world, RECALL_COOLDOWN - 1, ahead(HOLD))).toEqual([]);
    expect(world.recall.progress).toBe(0);
    expect(recallCooldown(world)).toBe(0);
    expect(recalls(world, RECALL_HOLD, ahead(HOLD))).toHaveLength(1);
    expect(world.recall.count).toBe(2);
  });

  it('beyond the lost band, never waits out the cooldown', () => {
    const world = recallWorld();
    standAt(world, OUT);
    runSteps(world, RECALL_HOLD, hold);
    standAt(world, LOST);
    expect(wakeBand(world)).toBe('lost');
    expect(recallCooldown(world)).toBe(0);
    expect(recalls(world, RECALL_HOLD, hold)).toHaveLength(1);
    expect(world.recall.count).toBe(2);
  });

  it('brings a carried relic too: delivered in the Wake on the step it lands', () => {
    const world = recallWorld();
    standAt(world, OUT);
    const p = world.pickups;
    p.carrying = p.resources.findIndex((r) => r.id === LENS.id);
    p.carried = 1;
    runSteps(world, RECALL_HOLD - 1, hold);
    step(world, HOLD);
    const types = world.events.map((e) => e.type);
    expect(types).toContain('recalled');
    expect(types).toContain('relic_delivered');
    expect(p.delivered).toEqual([LENS.id]);
    expect(p.carrying).toBe(-1);
  });

  it('lands on the side away from the Hollow', () => {
    const world = recallWorld('side', true);
    const c = world.colossus;
    // The colossus stands at the strip's south end facing north: the free places are ahead and to its sides.
    const free = landingSpot(world);
    expect(free).not.toBeNull();
    for (let k = 0; k < 4; k++) place(world, TEST_HOLLOWLING.id, c.x + 5 + k * 0.5, c.z + 4 + k);
    const spot = landingSpot(world);
    expect(spot).not.toBeNull();
    expect(spot?.x ?? 0).toBeLessThan(c.x);
  });

  it('never lands on blocked ground, a foot or a Hollow, wherever the colossus walks and the Hollow crowd', () => {
    const rng = new Rng('crowds');
    let landed = 0;
    for (let n = 0; n < 40; n++) {
      const world = recallWorld(`crowd-${n}`, true);
      runSteps(world, rng.int(0, 1800), still); // the colossus walks on from its start, round the bend
      const c = world.colossus;
      for (let k = rng.int(0, 30); k > 0; k--) {
        const a = rng.range(0, Math.PI * 2);
        const d = rng.range(3, 10);
        const x = c.x + Math.sin(a) * d;
        const z = c.z + Math.cos(a) * d;
        if (x > 1 && z > 1 && x < world.map.width - 1 && z < world.map.height - 1)
          place(world, TEST_HOLLOWLING.id, x, z);
      }
      const spot = landingSpot(world);
      if (!spot) continue;
      landed++;
      expect(canLand(world, spot.x, spot.z)).toBe(true);
      expect(occupied(world, spot.x, spot.z)).toBe(false);
      expect(Math.hypot(spot.x - c.x, spot.z - c.z)).toBeLessThanOrEqual(COLOSSUS.wake.radius);
    }
    expect(landed).toBeGreaterThan(30);
  });

  it('waits, charged, while no place is free, and lands once one is', () => {
    // Every cell a cliff: no place is free.
    const options = testOptions('walled');
    const map = { ...options.map, cells: new Uint8Array(options.map.cells.length).fill(FLOOR.cliff) };
    const walled = createWorld({ ...options, map, content: CONTENT });
    standAt(walled, OUT);
    expect(recalls(walled, RECALL_HOLD * 2, hold)).toEqual([]);
    expect(walled.recall.progress).toBe(RECALL_HOLD);
    expect(walled.recall.count).toBe(0);
  });

  it('gives equal hashes for equal holds', () => {
    const play = (frames: (s: number) => InputFrame) => {
      const world = recallWorld('hash');
      standAt(world, OUT);
      runSteps(world, 400, frames);
      return hashWorld(world);
    };
    const script = (s: number) => (s % 200 < 90 ? HOLD : NEUTRAL_FRAME);
    expect(play(script)).toBe(play(script));
    expect(play(script)).not.toBe(play(still));
  });
});
