// The structures (docs/game/04-colossus.md#structures): a held upgrade's `structure` effect stands a turret on the next
// socket; it fires every `every` steps at the nearest Hollow going for the colossus within its range, its shot flies
// and hits through the damage path; a broken back silences it; equal runs hash alike.
import type { Encounter, Structure, Upgrade } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { testOptions } from '../../fixtures';
import { hashWorld } from '../../hash';
import { HOLLOW_CONTENT, TEST_HUNTER, TEST_QUIET } from '../../hollow/fixtures';
import { AIM } from '../../hollow/table';
import { NEUTRAL_FRAME } from '../../input';
import { step } from '../../step';
import { createWorld, type World } from '../../world';
import { eventsOf, posts, TEST_POST } from '../combat/fixtures';
import { MAX_FLIGHT, turretTarget } from './run';
import { createStructures } from './state';

const TURRET: Structure = {
  id: 'test_turret',
  name: 'structure.test_turret.name',
  hint: 'structure.test_turret.hint',
  action: { kind: 'turret', range: 16, damage: 12, every: 75, speed: 24 },
  asset: 'test_turret',
};
const MOUNT: Upgrade = {
  id: 'test_mount',
  name: 'upgrade.test_mount.name',
  hint: 'upgrade.test_mount.hint',
  zone: 'back',
  rank: 1,
  cost: { test_relic: 1 },
  effects: [{ kind: 'structure', structure: TURRET.id }],
};
const TWIN: Upgrade = { ...MOUNT, id: 'test_twin', rank: 2, requires: MOUNT.id };
const THIRD: Upgrade = { ...MOUNT, id: 'test_third', rank: 3, requires: TWIN.id };
const KNUCKLE: Upgrade = {
  ...MOUNT,
  id: 'test_knuckle',
  zone: 'arms',
  effects: [{ kind: 'support_mod', action: 'slam', field: 'radius', add: 1, mul: 1 }],
};
/** A body that stands still and goes for the Wayfarer. */
const WATCHER = { ...TEST_HUNTER, id: 'test_watcher', speed: 0 };

/** Quiet to the route's end; it names the posts and the watcher so the table holds them. */
const STILL: Encounter = {
  ...TEST_QUIET,
  id: 'test_still',
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    {
      at: 1,
      kind: 'wave',
      groups: [
        { enemy: TEST_POST.id, count: 1, edge: 'any' },
        { enemy: WATCHER.id, count: 1, edge: 'any' },
      ],
    },
  ],
};

const CONTENT = {
  ...HOLLOW_CONTENT,
  encounters: { ...HOLLOW_CONTENT.encounters, [STILL.id]: STILL },
  enemies: { ...HOLLOW_CONTENT.enemies, [TEST_POST.id]: TEST_POST, [WATCHER.id]: WATCHER },
  structures: { [TURRET.id]: TURRET },
  upgrades: { [MOUNT.id]: MOUNT, [TWIN.id]: TWIN, [THIRD.id]: THIRD, [KNUCKLE.id]: KNUCKLE },
};

/** A quiet world on the test strip with these upgrades held. */
function turretWorld(upgrades: readonly string[], seed = 'turret'): World {
  const options = testOptions(seed);
  return createWorld({
    ...options,
    map: { ...options.map, encounter: STILL.id },
    content: CONTENT,
    start: { ...options.start, upgrades },
  });
}

/** Runs `count` steps; returns the steps `structure_fired` was emitted in, with its subject. */
function firings(world: World, count: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    step(world, NEUTRAL_FRAME);
    for (const e of eventsOf(world, 'structure_fired')) out.push([world.step - 1, e.subject ?? -1]);
  }
  return out;
}

const back = () => turretWorld([MOUNT.id]).colossus.zones.findIndex((z) => z.zone === 'back');

describe('createStructures', () => {
  it('stands a turret for each structure effect held, socket by socket, the second half a period late', () => {
    expect(turretWorld([]).structures.list).toEqual([]);
    expect(turretWorld([KNUCKLE.id]).structures.list).toEqual([]);
    const one = turretWorld([KNUCKLE.id, MOUNT.id]).structures.list;
    expect(one).toEqual([{ def: TURRET, socket: 0, cooldown: 0, fired: 0 }]);
    const two = turretWorld([MOUNT.id, TWIN.id]).structures.list;
    expect(two.map((t) => [t.socket, t.cooldown])).toEqual([
      [0, 0],
      [1, 37],
    ]);
  });

  it('stands none past the sockets, and throws on content that is not there', () => {
    const world = turretWorld([MOUNT.id, TWIN.id, THIRD.id]);
    expect(world.structures.list).toHaveLength(world.colossusDef.structureSockets);
    expect(() =>
      createStructures({
        colossusDef: world.colossusDef,
        content: { ...CONTENT, structures: {} },
        upgrades: [MOUNT.id],
      }),
    ).toThrow(/no structure "test_turret"/);
  });
});

describe('the turret', () => {
  it('aims at the nearest body going for the colossus within its range, else the nearest', () => {
    const world = turretWorld([MOUNT.id]);
    const c = world.colossus;
    const t = world.hollow.table;
    const [near, mid, far] = posts(
      world,
      [
        [c.x, c.z + 5],
        [c.x + 9, c.z],
        [c.x, c.z + 15],
      ],
      WATCHER.id,
    ) as [number, number, number];
    const [beyond] = posts(world, [[c.x, c.z + 17]]) as [number];
    t.aim.fill(AIM.wayfarer);
    expect(turretTarget(world, 16)).toBe(near);
    t.aim[far] = AIM.colossus;
    t.aim[beyond] = AIM.colossus;
    expect(turretTarget(world, 16)).toBe(far);
    t.aim[mid] = AIM.colossus;
    expect(turretTarget(world, 16)).toBe(mid);
    expect(turretTarget(world, 4)).toBe(-1);
    t.health[mid] = 0;
    expect(turretTarget(world, 16)).toBe(far);
  });

  it('fires every `every` steps while a body is in range; a second turret alternates', () => {
    const world = turretWorld([MOUNT.id]);
    expect(firings(world, 160)).toEqual([]);
    posts(world, [[world.colossus.x, world.colossus.z + 8]]);
    const at = world.step;
    expect(firings(world, 160)).toEqual([
      [at, 0],
      [at + 75, 0],
      [at + 150, 0],
    ]);
    expect(world.structures.list[0]?.fired).toBe(3);

    const twin = turretWorld([MOUNT.id, TWIN.id]);
    posts(twin, [[twin.colossus.x, twin.colossus.z + 8]]);
    expect(firings(twin, 120)).toEqual([
      [0, 0],
      [36, 1],
      [75, 0],
      [111, 1],
    ]);
  });

  it('hits its body when the shot gets there, through the damage path', () => {
    const world = turretWorld([MOUNT.id]);
    const c = world.colossus;
    const [post] = posts(world, [[c.x, c.z + 10]]) as [number];
    const t = world.hollow.table;
    const health = t.health[post] ?? 0;
    firings(world, 1);
    expect(world.structures.shots).toHaveLength(1);
    let hitAt = -1;
    for (let i = 0; i < 60 && hitAt < 0; i++) {
      step(world, NEUTRAL_FRAME);
      if (eventsOf(world, 'hit').some((e) => e.ref === TURRET.id && e.subject === post))
        hitAt = world.step - 1;
    }
    // 10 m less its radius at 24 m/s: about 24 steps.
    expect(hitAt).toBeGreaterThan(15);
    expect(hitAt).toBeLessThan(35);
    expect(t.health[post]).toBe(health - TURRET.action.damage);
    expect(world.structures.shots).toHaveLength(0);
  });

  it('loses a shot whose body fell before it got there', () => {
    const world = turretWorld([MOUNT.id]);
    const [post] = posts(world, [[world.colossus.x, world.colossus.z + 12]]) as [number];
    firings(world, 1);
    world.hollow.table.health[post] = 0;
    step(world, NEUTRAL_FRAME);
    expect(world.structures.shots).toHaveLength(0);
    expect(eventsOf(world, 'hit').filter((e) => e.ref === TURRET.id)).toEqual([]);
    expect(MAX_FLIGHT).toBeGreaterThan(Math.ceil((TURRET.action.range / TURRET.action.speed) * 60));
  });

  it('falls silent while the back is broken, and fires again once it is mended', () => {
    const world = turretWorld([MOUNT.id]);
    const zone = world.colossus.zones[back()];
    if (!zone) throw new Error('the test colossus has a back');
    zone.integrity = 0;
    zone.broken = true;
    posts(world, [[world.colossus.x, world.colossus.z + 8]]);
    expect(firings(world, 200)).toEqual([]);
    zone.integrity = zone.maxIntegrity;
    zone.broken = false;
    expect(firings(world, 2)).toHaveLength(1);
  });

  it('runs alike from equal starts, and its state is in the hash', () => {
    const run = (upgrades: readonly string[]) => {
      const world = turretWorld(upgrades, 'same');
      posts(world, [
        [world.colossus.x - 4, world.colossus.z + 9],
        [world.colossus.x + 3, world.colossus.z + 12],
      ]);
      firings(world, 400);
      return hashWorld(world);
    };
    expect(run([MOUNT.id, TWIN.id])).toBe(run([MOUNT.id, TWIN.id]));
    expect(run([MOUNT.id])).not.toBe(run([]));
  });
});
