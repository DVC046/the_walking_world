// The boss's tests: the Ashen Maw's numbers (docs/game/08-enemies.md#the-ashen-maw) under a test id, and a world whose
// colossus has walked ten seconds up the test strip and then stands (a stagger without end: no walk, no footfalls, no
// supports), the Wayfarer far up the road. Not exported from the package (ADR 0013: test ids).
import type { Attack, Encounter, Enemy } from '@ww/shared/schemas';
import { testOptions } from '../../fixtures';
import { NEUTRAL_FRAME } from '../../input';
import { runSteps } from '../../step';
import { createWorld, type World } from '../../world';
import { HOLLOW_CONTENT, TEST_QUIET } from '../fixtures';

export const TEST_MAW: Enemy = {
  id: 'test_maw',
  name: 'enemy.test_maw.name',
  hint: 'enemy.test_maw.hint',
  role: 'breaker',
  rank: 'boss',
  health: 2400,
  speed: 2.4,
  drift: 0.7,
  radius: 2.6,
  mass: 1,
  targets: { prefer: 'colossus', aggro: 0, zone: 'legs', outsideWakeOnly: false },
  behaviours: [{ kind: 'chase' }],
  attacks: [
    { kind: 'maul', zone: 'legs', colossusDamage: 60, stability: 25, radius: 1.5, warn: 75, cooldown: 300 },
    { kind: 'ring', damage: 22, warn: 60, radius: 5, knockback: 0.8, cooldown: 420 },
  ],
  phases: [
    {
      below: 0.6,
      roar: 120,
      adds: [{ enemy: 'test_hollowling', count: 3, edge: 'any' }],
      attacks: [
        {
          kind: 'maul',
          zone: 'legs',
          colossusDamage: 70,
          stability: 35,
          radius: 1.5,
          warn: 75,
          cooldown: 270,
        },
        { kind: 'ring', damage: 22, warn: 60, radius: 5, knockback: 0.8, cooldown: 360 },
      ],
      weakPoints: { count: 2, health: 150, open: 180 },
    },
    {
      below: 0.3,
      roar: 120,
      adds: [],
      attacks: [
        {
          kind: 'maul',
          zone: 'legs',
          colossusDamage: 80,
          stability: 40,
          radius: 1.5,
          warn: 70,
          cooldown: 240,
        },
        { kind: 'leap', damage: 30, warn: 90, range: 20, radius: 4, knockback: 0.8, cooldown: 480 },
      ],
      weakPoints: { count: 2, health: 150, open: 150 },
    },
  ],
  drops: { fragments: 40, table: [] },
  asset: 'test_maw',
};

export type Maul = Extract<Attack, { kind: 'maul' }>;
export type Ring = Extract<Attack, { kind: 'ring' }>;
export type Leap = Extract<Attack, { kind: 'leap' }>;

const ARENA: Encounter = {
  ...TEST_QUIET,
  id: 'test_arena',
  phases: [
    { at: 0, kind: 'quiet', groups: [] },
    { at: 1, kind: 'boss', groups: [{ enemy: TEST_MAW.id, count: 1, edge: 'any' }] },
  ],
};

export const still = () => NEUTRAL_FRAME;

export function bossWorld(seed: string): World {
  const options = testOptions(seed);
  const world = createWorld({
    ...options,
    map: { ...options.map, encounter: ARENA.id },
    content: {
      ...HOLLOW_CONTENT,
      enemies: { ...HOLLOW_CONTENT.enemies, [TEST_MAW.id]: TEST_MAW },
      encounters: { ...HOLLOW_CONTENT.encounters, [ARENA.id]: ARENA },
    },
  });
  world.wayfarer.x = 6;
  world.wayfarer.z = 44;
  runSteps(world, 600, still);
  world.colossus.staggerUntil = 1e9;
  return world;
}

/** The front foot on the east side: where it stands and its radius. */
export function eastFoot(world: World): { x: number; z: number; radius: number } {
  const c = world.colossus;
  let best = 0;
  const score = (k: number) => {
    const f = c.feet[k];
    return f ? f.x - c.x + (f.z - c.z) : Number.NEGATIVE_INFINITY;
  };
  for (let k = 1; k < c.feet.length; k++) if (score(k) > score(best)) best = k;
  const f = c.feet[best] ?? { x: 0, z: 0 };
  return { x: f.x, z: f.z, radius: world.colossusDef.feet[best]?.radius ?? 0 };
}
