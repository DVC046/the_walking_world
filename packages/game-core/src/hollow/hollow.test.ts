// The Hollow (docs/systems/hollow.md): a swarm surrounds the Wayfarer without overlapping, a chaser finds the way
// round a wall, a bite warns then hurts, the blade fells them and the slot is freed, the legs are bitten at the
// nearest foot, drift slows the Wayfarer and the Hollow to their share, and equal runs hash alike.
import { datan2 } from '@ww/shared';
import { FLOOR } from '@ww/worldgen';
import { describe, expect, it } from 'vitest';
import { TEST_MAP } from '../fixtures';
import { hashWorld } from '../hash';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { overlapsBlocked } from '../move/collide';
import { runSteps, step } from '../step';
import type { SimMap, World } from '../world';
import { hollowWorld, place, TEST_CHASER, TEST_HOLLOWLING, TEST_HUNTER, TEST_WAVES } from './fixtures';
import { defOf } from './table';

const still = () => NEUTRAL_FRAME;

function bodies(world: World): number[] {
  const t = world.hollow.table;
  const list: number[] = [];
  for (let i = 0; i < t.count; i++) if (t.used[i] === 1) list.push(i);
  return list;
}

/** The deepest overlap between any two bodies, in m (0: none). */
function worstOverlap(world: World): number {
  const t = world.hollow.table;
  const list = bodies(world);
  let worst = 0;
  for (const i of list)
    for (const j of list) {
      if (j <= i) continue;
      const d = Math.hypot((t.x[i] ?? 0) - (t.x[j] ?? 0), (t.z[i] ?? 0) - (t.z[j] ?? 0));
      worst = Math.max(worst, (t.radius[i] ?? 0) + (t.radius[j] ?? 0) - d);
    }
  return worst;
}

describe('the Hollow', () => {
  it('a swarm surrounds the Wayfarer without overlapping', () => {
    const world = hollowWorld('swarm');
    const w = world.wayfarer;
    // Ahead of the colossus, out of its footfalls' reach for the test's ten seconds.
    w.z = 24;
    // Twelve come from the north-east, in a clump.
    for (let k = 0; k < 12; k++)
      place(world, TEST_HUNTER.id, w.x + 3 + (k % 4) * 0.8, w.z + 8 + Math.floor(k / 4) * 0.8);
    let worst = 0;
    for (let s = 0; s < 600; s++) {
      step(world, still());
      if (s > 60) worst = Math.max(worst, worstOverlap(world));
    }
    expect(worst).toBeLessThan(0.03);
    const t = world.hollow.table;
    const angles = bodies(world)
      .map((i) => datan2((t.x[i] ?? 0) - w.x, (t.z[i] ?? 0) - w.z))
      .sort((a, b) => a - b);
    // Round it: no gap between neighbours (the way round) wider than 120°.
    let widest = (angles[0] ?? 0) + 2 * Math.PI - (angles.at(-1) ?? 0);
    for (let k = 1; k < angles.length; k++)
      widest = Math.max(widest, (angles[k] ?? 0) - (angles[k - 1] ?? 0));
    expect(widest).toBeLessThan((120 * Math.PI) / 180);
    for (const i of bodies(world)) {
      const d = Math.hypot((t.x[i] ?? 0) - w.x, (t.z[i] ?? 0) - w.z);
      expect(d).toBeLessThan(4);
      expect(overlapsBlocked(world.map, t.x[i] ?? 0, t.z[i] ?? 0, t.radius[i] ?? 0)).toBe(false);
    }
  });

  it('a chaser finds the way round a wall to the Wayfarer', () => {
    const world = hollowWorld('chase');
    // TEST_MAP: a ruin wall at z 16 from x 4 to 10, a one-cell gap at x 9. The Wayfarer stands north of it.
    world.wayfarer.x = 6.5;
    world.wayfarer.z = 19;
    const i = place(world, TEST_CHASER.id, 6.5, 12);
    const t = world.hollow.table;
    let reached = -1;
    for (let s = 0; s < 600 && reached < 0; s++) {
      step(world, still());
      expect(overlapsBlocked(world.map, t.x[i] ?? 0, t.z[i] ?? 0, t.radius[i] ?? 0)).toBe(false);
      if (Math.hypot((t.x[i] ?? 0) - 6.5, (t.z[i] ?? 0) - 19) < 1.5) reached = s;
    }
    expect(reached).toBeGreaterThan(0);
  });

  it('a bite warns, then hurts the Wayfarer once its warning is out', () => {
    const world = hollowWorld('bite');
    const w = world.wayfarer;
    place(world, TEST_HOLLOWLING.id, w.x + 1.2, w.z);
    // The blade would fell it first: put the Wayfarer's weapon to rest for the test.
    world.weapon.cooldown = 10_000;
    let warnedAt = -1;
    let hurtAt = -1;
    for (let s = 0; s < 120 && hurtAt < 0; s++) {
      step(world, still());
      for (const e of world.events) {
        if (e.type === 'warned' && e.ref === TEST_HOLLOWLING.id && warnedAt < 0) warnedAt = e.step;
        if (e.type === 'wayfarer_hurt') {
          hurtAt = e.step;
          expect(e.amount).toBe(6);
        }
      }
    }
    expect(warnedAt).toBeGreaterThanOrEqual(0);
    expect(hurtAt - warnedAt).toBe(30);
  });

  it('the blade fells them: `hollow_died`, the slot freed and taken again', () => {
    const world = hollowWorld('blade');
    const w = world.wayfarer;
    const i = place(world, TEST_HOLLOWLING.id, w.x + 1.4, w.z);
    let died = -1;
    for (let s = 0; s < 200 && died < 0; s++) {
      step(world, still());
      for (const e of world.events) if (e.type === 'hollow_died') died = e.subject ?? -2;
    }
    expect(died).toBe(i);
    const t = world.hollow.table;
    expect(t.alive).toBe(0);
    expect(t.count).toBe(0);
    expect(world.attacks.some((a) => a.owner === i)).toBe(false);
    expect(place(world, TEST_HOLLOWLING.id, w.x + 5, w.z)).toBe(i);
    expect(t.serial[i]).toBe(1);
  });

  it('goes for the legs at the nearest foot and bites them', () => {
    const world = hollowWorld('legs');
    // The Wayfarer far away, beyond any aggro.
    world.wayfarer.x = 6;
    world.wayfarer.z = 40;
    const c = world.colossus;
    const i = place(world, TEST_HOLLOWLING.id, c.x + 7, c.z + 1);
    let zone = '';
    for (let s = 0; s < 400 && zone === ''; s++) {
      step(world, still());
      for (const e of world.events) if (e.type === 'zone_hit') zone = e.ref ?? '?';
    }
    expect(zone).toBe('legs');
    expect(world.hollow.table.aim[i]).toBe(2);
  });

  it('drift slows the Wayfarer and the Hollow to their share', () => {
    const drift: SimMap = {
      ...TEST_MAP,
      id: 'drift',
      cells: TEST_MAP.cells.map((c) => (c === FLOOR.ash ? FLOOR.drift : c)),
    };
    const east: InputFrame = { ...NEUTRAL_FRAME, x: 127 };
    const run = (map?: SimMap) => {
      const world = hollowWorld('drift', undefined, map);
      world.wayfarer.x = 5;
      world.wayfarer.z = 30;
      runSteps(world, 30, () => east);
      return world.wayfarer.x - 5;
    };
    const onAsh = run();
    const onDrift = run(drift);
    expect(onDrift / onAsh).toBeCloseTo(TEST_HOLLOWLING.drift, 2);

    const chase = (map?: SimMap) => {
      const world = hollowWorld('drift', undefined, map);
      world.wayfarer.x = 18;
      world.wayfarer.z = 30;
      const i = place(world, TEST_CHASER.id, 6, 30);
      runSteps(world, 30, still);
      return (world.hollow.table.x[i] ?? 0) - 6;
    };
    expect(chase(drift) / chase()).toBeCloseTo(TEST_CHASER.drift, 2);
  });

  it('equal seeds and frames hash alike; a seed apart does not', () => {
    const play = (seed: string) => {
      const world = hollowWorld(seed, TEST_WAVES);
      runSteps(world, 2400, (n) => ({ ...NEUTRAL_FRAME, x: n % 240 < 120 ? 90 : -90, y: 40 }));
      return {
        hash: hashWorld(world),
        spawned: world.hollow.table.spawned,
        kinds: bodies(world).map((i) => defOf(world.hollow.table, i).id),
      };
    };
    const a = play('same');
    const b = play('same');
    expect(a.spawned).toBeGreaterThan(0);
    expect(b).toEqual(a);
    expect(play('other').hash).not.toBe(a.hash);
  });
});
