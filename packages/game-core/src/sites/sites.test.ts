// The sites (card M2.A2, docs/systems/exploration.md#sites): interaction only within the radius, the channel held,
// kept when let go and restarted by a hit, the rewards, once per journey or once per profile, guards spawned on approach
// that warn before they strike and live beside the encounter's cap, and equal hashes.
import type { Discovery, Enemy, Memory, Resource } from '@ww/shared/schemas';
import type { MapSite } from '@ww/worldgen';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { hurtWayfarer } from '../damage';
import { sendGroup } from '../encounter/director';
import { TEST_CONTENT, TEST_MAP, testOptions } from '../fixtures';
import { hashWorld } from '../hash';
import { HOLLOW_CONTENT, TEST_HOLLOWLING, TEST_QUIET } from '../hollow/fixtures';
import { Button, type InputFrame, NEUTRAL_FRAME } from '../input';
import { runSteps, step } from '../step';
import { type Content, createWorld, type SimMap, stream, type World, type WorldStart } from '../world';
import type { SimSite } from './state';
import { GUARD_APPROACH, INTERACT_RADIUS } from './system';

const LENS: Resource = {
  id: 'test_lens',
  name: 'resource.test_lens.name',
  hint: 'resource.test_lens.hint',
  kind: 'relic',
  radius: 0.5,
  magnet: false,
  carried: true,
  asset: 'test_lens',
};
const PARTS: Resource = { ...LENS, id: 'test_parts', kind: 'material', magnet: true, carried: false };
const MEMORY: Memory = {
  id: 'test_memory',
  name: 'memory.test_memory.name',
  hint: 'memory.test_memory.hint',
  chapter: 1,
  lines: ['memory.test_memory.line_1'],
};
const SHRINE: Discovery = {
  id: 'test_shrine',
  name: 'discovery.test_shrine.name',
  hint: 'discovery.test_shrine.hint',
  kind: 'shrine',
  channel: 120,
  interruptible: true,
  rewards: [{ kind: 'memory', memory: MEMORY.id }, { kind: 'boon_offer' }, { kind: 'heal', share: 0.5 }],
  once: 'journey',
  asset: 'test_shrine',
};
const VAULT: Discovery = {
  ...SHRINE,
  id: 'test_vault',
  kind: 'workshop',
  channel: 90,
  interruptible: false,
  rewards: [
    { kind: 'resource', resource: LENS.id, min: 1, max: 1 },
    { kind: 'resource', resource: PARTS.id, min: 3, max: 5 },
  ],
  once: 'profile',
};
/** The stalker's numbers, under a test id, going for the Wayfarer anywhere (the test strip is mostly Wake). */
const GUARD: Enemy = {
  id: 'test_guard',
  name: 'enemy.test_guard.name',
  hint: 'enemy.test_guard.hint',
  role: 'elite',
  rank: 'elite',
  health: 420,
  speed: 5,
  drift: 0.7,
  radius: 0.6,
  mass: 0.7,
  targets: { prefer: 'wayfarer', aggro: 18, outsideWakeOnly: false },
  behaviours: [{ kind: 'guard', radius: 10 }, { kind: 'chase' }],
  attacks: [
    {
      kind: 'bite',
      damage: 16,
      colossusDamage: 0,
      warn: 30,
      reach: 1.3,
      lunge: 1.2,
      knockback: 0.8,
      cooldown: 75,
    },
  ],
  drops: { fragments: 15, table: [] },
  asset: 'test_guard',
};

const CONTENT: Content = {
  ...TEST_CONTENT,
  resources: { [LENS.id]: LENS, [PARTS.id]: PARTS },
  memories: { [MEMORY.id]: MEMORY },
  discoveries: { [SHRINE.id]: SHRINE, [VAULT.id]: VAULT },
  enemies: { [GUARD.id]: GUARD },
};

function site(index: number, discovery: string, x: number, z: number, guard: string | null = null): SimSite {
  return { index, discovery, guard, at: { x, z }, post: guard ? { x, z: z + 2 } : null };
}

/** The shrine west of the route and the vault east of it, both beyond the Wake while the colossus starts. */
const SITES_MAP: SimMap = { ...TEST_MAP, sites: [site(0, SHRINE.id, 6, 22), site(1, VAULT.id, 19, 24)] };
/** One guarded shrine far up the strip. */
const GUARDED_MAP: SimMap = { ...TEST_MAP, sites: [site(0, SHRINE.id, 12, 44, GUARD.id)] };

function sitesWorld(map: SimMap = SITES_MAP, start: Partial<WorldStart> = {}, seed = 'sites'): World {
  const options = testOptions(seed);
  return createWorld({ ...options, map, content: CONTENT, start: { ...options.start, ...start } });
}

const HOLD: InputFrame = { ...NEUTRAL_FRAME, buttons: Button.interact };
const hold = () => HOLD;
const still = () => NEUTRAL_FRAME;

function standAt(world: World, x: number, z: number): void {
  world.wayfarer.x = x;
  world.wayfarer.z = z;
}

/** Runs `count` steps and returns the `site_found` events met. */
function foundIn(world: World, count: number, frames: (s: number) => InputFrame) {
  const found: { step: number; subject?: number; ref?: string }[] = [];
  for (let s = 0; s < count; s++) {
    step(world, frames(world.step));
    for (const e of world.events) if (e.type === 'site_found') found.push(e);
  }
  return found;
}

describe('sites', () => {
  it('take worldgen’s sites as they are', () => {
    expectTypeOf<MapSite>().toMatchTypeOf<SimSite>();
  });

  it('interact only within the radius', () => {
    const world = sitesWorld();
    standAt(world, 6, 22 - INTERACT_RADIUS - 0.1);
    expect(foundIn(world, 200, hold)).toEqual([]);
    expect(world.sites.list[0]?.progress).toBe(0);
    expect(world.sites.channel).toBe(-1);

    standAt(world, 6, 22 - INTERACT_RADIUS + 0.1);
    const start = world.step;
    const found = foundIn(world, 200, hold);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ subject: 0, ref: SHRINE.id, step: start + SHRINE.channel - 1 });
    expect(world.sites.found).toEqual([SHRINE.id]);
  });

  it('keep the channel when let go, and give nothing without the button', () => {
    const world = sitesWorld();
    standAt(world, 6, 21);
    runSteps(world, 60, hold);
    runSteps(world, 30, still);
    expect(world.sites.list[0]?.progress).toBe(60);
    expect(foundIn(world, 60, hold)).toHaveLength(1);
  });

  it('restart an interrupted channel', () => {
    const world = sitesWorld();
    standAt(world, 6, 21);
    runSteps(world, 100, hold);
    expect(world.sites.list[0]?.progress).toBe(100);
    hurtWayfarer(world, { amount: 5, x: 6, z: 25, knockback: 0, source: -1 });
    step(world, HOLD);
    expect(world.sites.list[0]?.progress).toBe(0);
    // The mercy keeps further blows off: the whole channel again finds it.
    expect(foundIn(world, SHRINE.channel - 1, hold)).toEqual([]);
    expect(foundIn(world, 1, hold)).toHaveLength(1);
  });

  it('do not restart a channel that cannot be interrupted', () => {
    const world = sitesWorld();
    standAt(world, 19, 23);
    runSteps(world, 50, hold);
    hurtWayfarer(world, { amount: 5, x: 19, z: 26, knockback: 0, source: -1 });
    step(world, HOLD);
    expect(world.sites.list[1]?.progress).toBe(51);
  });

  it('give their rewards once: a memory, a boon offer and half the health back', () => {
    const world = sitesWorld();
    standAt(world, 6, 21);
    world.wayfarer.health = 40;
    runSteps(world, SHRINE.channel - 1, hold);
    const before = world.wayfarer.health;
    expect(foundIn(world, 1, hold)).toHaveLength(1);
    expect(world.wayfarer.health).toBe(Math.min(100, before + 50));
    expect(world.sites.memories).toEqual([MEMORY.id]);
    expect(world.sites.boonOffers).toBe(1);
    // Found: holding on gives nothing more.
    expect(foundIn(world, 300, hold)).toEqual([]);
    expect(world.sites.boonOffers).toBe(1);
  });

  it('give a once-per-profile site’s rare rewards only the first time', () => {
    const first = sitesWorld();
    standAt(first, 19, 23);
    foundIn(first, VAULT.channel, hold);
    const gained = first.sites.list[1]?.gained ?? [];
    expect(gained.map((g) => g.resource)).toEqual([LENS.id, PARTS.id]);
    expect(gained[0]?.amount).toBe(1);
    expect(gained[1]?.amount).toBeGreaterThanOrEqual(3);
    expect(gained[1]?.amount).toBeLessThanOrEqual(5);

    const again = sitesWorld(SITES_MAP, { discovered: [VAULT.id, SHRINE.id] });
    standAt(again, 19, 23);
    expect(foundIn(again, VAULT.channel, hold)).toHaveLength(1);
    expect(again.sites.list[1]?.gained).toEqual([gained[1]]);
    // A once-per-journey site gives all of it whatever the profile found.
    standAt(again, 6, 21);
    foundIn(again, SHRINE.channel, hold);
    expect(again.sites.memories).toEqual([MEMORY.id]);
  });

  it('spawn their guard on approach, once, at its post', () => {
    const world = sitesWorld(GUARDED_MAP);
    expect(world.hollow.table.capacity).toBe(1);
    runSteps(world, 10, still);
    expect(world.hollow.table.alive).toBe(0);
    standAt(world, 8, 44 - GUARD_APPROACH + 1);
    step(world, NEUTRAL_FRAME);
    const spawned = world.events.filter((e) => e.type === 'hollow_spawned');
    expect(spawned).toHaveLength(1);
    expect(spawned[0]).toMatchObject({ ref: GUARD.id, x: 12, z: 46 });
    expect(world.sites.list[0]?.guardSpawned).toBe(true);
    runSteps(world, 30, still);
    expect(world.hollow.table.spawned).toBe(1);
  });

  it('have guards that warn before they strike', () => {
    const world = sitesWorld(GUARDED_MAP);
    // It spawns on approach; then the Wayfarer stands within its radius of its post (12, 46): roused, it comes.
    standAt(world, 8, 24);
    step(world, NEUTRAL_FRAME);
    standAt(world, 9, 38);
    const warned = new Map<number, number>();
    let hurts = 0;
    for (let s = 0; s < 900; s++) {
      step(world, NEUTRAL_FRAME);
      for (const e of world.events) {
        if (e.type === 'warned' && e.subject !== undefined) warned.set(e.subject, e.step);
        if (e.type === 'wayfarer_hurt' && e.subject !== undefined) {
          hurts++;
          const at = warned.get(e.subject);
          expect(at).toBeDefined();
          expect(e.step - (at ?? e.step)).toBeGreaterThanOrEqual(30);
        }
      }
    }
    expect(hurts).toBeGreaterThan(0);
  });

  it("keep their living guard out of the encounter's cap, and free its count when it falls", () => {
    const cap = 3;
    const world = createWorld({
      ...testOptions('cap'),
      map: { ...GUARDED_MAP, encounter: TEST_QUIET.id },
      content: {
        ...CONTENT,
        enemies: { ...HOLLOW_CONTENT.enemies, ...CONTENT.enemies },
        encounters: { [TEST_QUIET.id]: { ...TEST_QUIET, cap } },
      },
    });
    const t = world.hollow.table;
    expect(t.capacity).toBe(cap + 1);
    standAt(world, 8, 24);
    step(world, NEUTRAL_FRAME);
    const guard = world.sites.list[0]?.guardSlot ?? -1;
    expect(guard).toBeGreaterThanOrEqual(0);
    // Back by the colossus, so the group finds room on the ring round it, away from the Wayfarer.
    standAt(world, world.colossus.x, world.colossus.z - 4);
    const kind = t.defs.findIndex((d) => d.id === TEST_HOLLOWLING.id);
    expect(sendGroup(world, kind, 10, 'any', stream(world, 'test:cap'))).toBe(cap);
    expect(t.alive).toBe(cap + 1);
    // The guard falls: its slot is the encounter's again, and the cap still holds.
    t.health[guard] = 0;
    step(world, NEUTRAL_FRAME);
    expect(world.sites.list[0]?.guardSlot).toBe(-1);
    expect(sendGroup(world, kind, 10, 'any', stream(world, 'test:cap'))).toBe(0);
  });

  it('leave out a site the content lacks, and refuse a guard it lacks', () => {
    const world = sitesWorld({
      ...SITES_MAP,
      sites: [site(0, 'test_nowhere', 6, 22), site(1, VAULT.id, 19, 24)],
    });
    expect(world.sites.list.map((s) => s.site.index)).toEqual([1]);
    expect(() => sitesWorld({ ...TEST_MAP, sites: [site(0, SHRINE.id, 6, 22, 'test_nobody')] })).toThrow(
      /test_nobody/,
    );
  });

  it('replay to equal hashes', () => {
    const frames = (s: number) => (s % 200 < 150 ? HOLD : NEUTRAL_FRAME);
    const play = (discovered: string[]) => {
      const world = sitesWorld(SITES_MAP, { discovered }, 'hash');
      standAt(world, 19, 23);
      runSteps(world, 300, frames);
      return hashWorld(world);
    };
    expect(play([])).toBe(play([]));
    expect(play([VAULT.id])).not.toBe(play([]));
  });
});
