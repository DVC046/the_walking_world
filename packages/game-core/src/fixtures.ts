// Hand-written content and a map for the simulation's tests, until worldgen (M0.A2) builds maps. Not
// exported from the package; ids are test ids, never the game's (ADR 0013).
import type { Colossus, Wayfarer, Weapon } from '@ww/shared/schemas';
import { FLOOR } from '@ww/worldgen';
import type { Content, SimMap, WorldOptions } from './world';

export const TEST_WAYFARER: Wayfarer = {
  id: 'test_wayfarer',
  name: 'wayfarer.test.name',
  hint: 'wayfarer.test.hint',
  health: 100,
  speed: 5.5,
  accel: 8,
  drift: 0.7,
  radius: 0.4,
  pickupRadius: 2.5,
  mercy: 40,
  weapon: 'test_weapon',
  skills: { dash: 'test_dash', burst: 'test_burst', mark: 'test_mark' },
  asset: 'test_wayfarer',
};

/** The blade's numbers (docs/game/03-wayfarer.md#the-weapon) under a test id. */
export const TEST_WEAPON: Weapon = {
  id: 'test_weapon',
  name: 'weapon.test.name',
  hint: 'weapon.test.hint',
  attack: { kind: 'arc', range: 2.2, arc: 120, damage: 12, every: 36, maxTargets: 4 },
  critChance: 0.05,
  critMul: 1.75,
  asset: 'test_weapon',
};

export const TEST_COLOSSUS: Colossus = {
  id: 'test_colossus',
  name: 'colossus.test.name',
  hint: 'colossus.test.hint',
  vitality: 3000,
  armour: 0.2,
  stability: 300,
  staggerSteps: 180,
  recovery: 4,
  coreEnergy: { max: 100, regen: 1.5 },
  walkSpeed: 1.2,
  turnRate: 12,
  stepLength: 2.4,
  feet: [
    { x: -2.2, z: -3, radius: 1 },
    { x: -2.4, z: 3, radius: 1.1 },
    { x: 2.2, z: -3, radius: 1 },
    { x: 2.4, z: 3, radius: 1.1 },
  ],
  footfall: { radius: 2.2, damage: 25, knockback: 2 },
  wake: { radius: 14, damageTaken: 0.8, regen: 1, far: 45, waitSpeed: 0.5 },
  zones: [
    { zone: 'legs', integrity: 500, broken: { kind: 'slow', mul: 0.6 } },
    { zone: 'back', integrity: 350, broken: { kind: 'no_structures' } },
  ],
  supports: ['test_support'],
  structureSockets: 2,
  height: 14,
  asset: 'test_colossus',
};

export const TEST_CONTENT: Content = {
  wayfarers: { [TEST_WAYFARER.id]: TEST_WAYFARER },
  weapons: { [TEST_WEAPON.id]: TEST_WEAPON },
  skills: {},
  colossi: { [TEST_COLOSSUS.id]: TEST_COLOSSUS },
  supports: {},
  structures: {},
  upgrades: {},
  boons: {},
  enemies: {},
  resources: {},
  discoveries: {},
  memories: {},
  encounters: {},
};

/**
 * The strip's cells: cliff on its four west and east columns; west of the road a ruin wall at z 16 with a one-cell
 * gap at x 9; east of it two ruins touching corner to corner at (16, 40) and (17, 41). The route stays clear.
 */
function testCells(width: number, height: number): Uint8Array {
  const cells = new Uint8Array(width * height);
  const set = (x: number, z: number, floor: number) => {
    cells[z * width + x] = floor;
  };
  for (let z = 0; z < height; z++)
    for (let x = 0; x < width; x++) if (x < 4 || x >= width - 4) set(x, z, FLOOR.cliff);
  for (let x = 4; x <= 8; x++) set(x, 16, FLOOR.ruin);
  set(10, 16, FLOOR.ruin);
  set(16, 40, FLOOR.ruin);
  set(17, 41, FLOOR.ruin);
  return cells;
}

/** Two modules' worth of road, south to north, with a bend. */
export const TEST_MAP: SimMap = {
  id: 'test_strip',
  width: 24,
  height: 48,
  cells: testCells(24, 48),
  start: { x: 12, z: 6 },
  route: [
    { x: 12, z: 0 },
    { x: 12, z: 20 },
    { x: 14, z: 30 },
    { x: 12, z: 48 },
  ],
};

export function testOptions(seed: string | number = 'test'): WorldOptions {
  return {
    map: TEST_MAP,
    content: TEST_CONTENT,
    seed,
    start: { wayfarer: TEST_WAYFARER.id, colossus: TEST_COLOSSUS.id },
  };
}
