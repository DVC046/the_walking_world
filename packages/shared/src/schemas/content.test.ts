import { describe, expect, it } from 'vitest';
import { Enemy, Journey, type MapModule, moduleProblems, Skill, Upgrade } from './index';

const hollowling = {
  id: 'hollowling',
  name: 'enemy.hollowling.name',
  hint: 'enemy.hollowling.hint',
  role: 'swarm',
  rank: 'common',
  health: 18,
  speed: 4.2,
  drift: 0.7,
  radius: 0.35,
  mass: 0.1,
  targets: { prefer: 'colossus', aggro: 8, zone: 'legs' },
  behaviours: [{ kind: 'swarm', spacing: 0.9 }, { kind: 'chase' }],
  attacks: [
    {
      kind: 'bite',
      damage: 6,
      colossusDamage: 2,
      warn: 30,
      reach: 0.6,
      lunge: 0.8,
      knockback: 0.8,
      cooldown: 60,
    },
  ],
  drops: { fragments: 1 },
  asset: 'hollowling',
};

describe('the fairness floors in the enemy schema', () => {
  it('accepts a biter that warns and rests', () => {
    expect(Enemy.safeParse(hollowling).success).toBe(true);
  });

  it('refuses a short warning, a bite too hard and a biter that never rests', () => {
    for (const change of [{ warn: 29 }, { damage: 36 }, { cooldown: 20 }]) {
      const bad = { ...hollowling, attacks: [{ ...hollowling.attacks[0], ...change }] };
      expect(Enemy.safeParse(bad).success, JSON.stringify(change)).toBe(false);
    }
  });

  it('asks a big area for the longer warning', () => {
    const ring = { kind: 'ring', damage: 20, warn: 40, radius: 4, knockback: 0.8, cooldown: 120 };
    expect(Enemy.safeParse({ ...hollowling, attacks: [ring] }).success).toBe(false);
    expect(Enemy.safeParse({ ...hollowling, attacks: [{ ...ring, warn: 60 }] }).success).toBe(true);
  });

  it('gives phases to bosses only', () => {
    const phases = [{ below: 0.5, roar: 60, attacks: hollowling.attacks }];
    expect(Enemy.safeParse({ ...hollowling, phases }).success).toBe(false);
    expect(Enemy.safeParse({ ...hollowling, rank: 'boss' }).success).toBe(false);
    expect(Enemy.safeParse({ ...hollowling, rank: 'boss', phases }).success).toBe(true);
  });
});

describe('skills, upgrades and journeys', () => {
  it('a skill acts as its slot says', () => {
    const dash = {
      id: 'dash',
      name: 'skill.dash.name',
      hint: 'skill.dash.hint',
      slot: 'dash',
      cooldown: 300,
      action: { kind: 'dash', distance: 5, steps: 11, invulnerable: true },
    };
    expect(Skill.safeParse(dash).success).toBe(true);
    expect(Skill.safeParse({ ...dash, slot: 'burst' }).success).toBe(false);
  });

  it('a later rank requires the one before, the first nothing', () => {
    const up = {
      id: 'x',
      name: 'upgrade.x.name',
      hint: 'upgrade.x.hint',
      zone: 'arms',
      rank: 1,
      cost: { ashstone: 5 },
      effects: [{ kind: 'support_mod', action: 'slam', field: 'radius', add: 1 }],
    };
    expect(Upgrade.safeParse(up).success).toBe(true);
    expect(Upgrade.safeParse({ ...up, rank: 2 }).success).toBe(false);
    expect(Upgrade.safeParse({ ...up, rank: 2, requires: 'y' }).success).toBe(true);
  });

  it('a quick journey is one map', () => {
    const j = {
      id: 'j',
      name: 'journey.j.name',
      hint: 'journey.j.hint',
      kind: 'quick',
      region: 'r',
      maps: ['a'],
      unlock: 'start',
    };
    expect(Journey.safeParse(j).success).toBe(true);
    expect(Journey.safeParse({ ...j, maps: ['a', 'b'] }).success).toBe(false);
  });
});

describe('map modules', () => {
  const open = (door: boolean, span: number[]) =>
    Array.from({ length: 24 }, (_, i) => (door && span.includes(i) ? '=' : '#')).join('');
  const road = [8, 9, 10, 11, 12, 13, 14, 15];
  const inner = `#${'.'.repeat(22)}#`;
  const route: MapModule = {
    id: 'test_road',
    region: 'test',
    kind: 'route',
    role: 'road',
    weight: 1,
    doors: ['n', 's'],
    cells: [open(true, road), ...Array.from({ length: 22 }, () => inner), open(true, road)],
    route: [
      [12, 24],
      [12, 0],
    ],
  };

  it('accepts a straight road', () => {
    expect(moduleProblems(route)).toEqual([]);
  });

  it('finds a closed door, a route through a cliff and a missing route', () => {
    const cells = [...route.cells];
    cells[12] = `${'#'.repeat(24)}`;
    expect(moduleProblems({ ...route, cells })).toContain('the route crosses a blocked cell at 12,12');
    expect(
      moduleProblems({ ...route, doors: ['n', 's', 'e'] }).some((p) => p.startsWith('door e is closed')),
    ).toBe(true);
    expect(moduleProblems({ ...route, route: [] })).toContain('a route module names its route');
  });

  it('opens an edge beyond the road only where the door is wide, and never at the corners', () => {
    const cells = [...route.cells];
    cells[0] = `##${'.'.repeat(20)}##`;
    const open = 'edge n is open at 2 outside a door';
    expect(moduleProblems({ ...route, cells })).toContain(open);
    expect(moduleProblems({ ...route, cells, wide: ['n'] })).toEqual([]);
    cells[0] = '.'.repeat(24);
    // The corner belongs to both edges.
    expect(moduleProblems({ ...route, cells, wide: ['n'] })).toEqual([
      'edge n is open at 0 outside a door',
      'edge n is open at 23 outside a door',
      'edge e is open at 0 outside a door',
      'edge w is open at 0 outside a door',
    ]);
  });
});
