// No Hollow wedged against a wall (card M5.A7, slow tier): over 50 seeds of the Black Gate's boss fight (the scripted
// guardian, from the Maw's entrance to its fall), no body that means to move stands within a hand of a wall without
// moving for 10 s; nor on the other maps, from start to end, over 10 seeds each. The flow field leads a wide body only where it fits (docs/systems/hollow.md#the-step).
import { COLOSSI_BY_ID, MAPS_BY_ID, MODULES, WAYFARERS_BY_ID } from '@ww/game-data';
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { assembleMap } from '@ww/worldgen';
import { describe, expect, it } from 'vitest';
import { blackGate } from '../colossus/arena.fixtures';
import { GAME_CONTENT, PLAYERS, SAMPLE_START } from '../golden/sample';
import { overlapsBlocked } from '../move/collide';
import { step } from '../step';
import { createWorld, type WorldOptions } from '../world';

const SEEDS = Array.from({ length: 50 }, (_, k) => `gate-${k + 1}`);
/** Every map without a gate: no boss to wait for. */
const OTHERS = Object.values(MAPS_BY_ID)
  .filter((m) => !m.slots.includes('gate'))
  .map((m) => m.id);
const LIMIT = 8 * 60 * STEPS_PER_SECOND;
/** Standing still: never farther than this from where it stood (m) for `STILL` steps. */
const BUDGE = 0.25;
const STILL = 10 * STEPS_PER_SECOND;
/** Against a wall: a blocked cell within this of its edge (m). */
const HAND = 0.1;
/** Meaning to move: its velocity at least this (m/s). */
const MEANS = 0.1;

interface Wedged {
  slot: number;
  kind: string;
  x: number;
  z: number;
  at: number;
}

/** A map of the data on `seed` with its own script. */
function mapOn(id: string, seed: string): WorldOptions {
  const map = MAPS_BY_ID[id];
  const wayfarer = WAYFARERS_BY_ID[SAMPLE_START.wayfarer];
  const colossus = COLOSSI_BY_ID[SAMPLE_START.colossus];
  if (!map || !wayfarer || !colossus) throw new Error(`no ${id}`);
  const built = assembleMap({ map, modules: MODULES, seed, wayfarer, colossus });
  if (!built.map) throw new Error(built.problems.join('; '));
  return {
    map: { ...built.map, encounter: map.encounter },
    content: GAME_CONTENT,
    seed,
    start: SAMPLE_START,
  };
}

/** The boss fight of `options` (or, without a boss, the whole map); the bodies wedged in it (each once). */
function wedgedIn(
  seed: string,
  options: WorldOptions,
  boss: boolean,
): { fell: boolean; ended: boolean; wedged: Wedged[] } {
  const world = createWorld(options);
  const play = PLAYERS.guardian(seed);
  let entered = !boss;
  while (!entered && !world.ended && world.step < LIMIT) {
    step(world, play(world));
    entered = world.events.some((e) => e.type === 'elite_entered');
  }
  const t = world.hollow.table;
  const serial = new Int32Array(t.capacity).fill(-1);
  const ax = new Float64Array(t.capacity);
  const az = new Float64Array(t.capacity);
  const since = new Int32Array(t.capacity);
  const seen = new Set<number>();
  const wedged: Wedged[] = [];
  let fell = false;
  while (entered && !fell && !world.ended && world.step < LIMIT) {
    step(world, play(world));
    for (const e of world.events) if (e.type === 'objective' && e.ref === 'boss') fell = true;
    for (let i = 0; i < t.capacity; i++) {
      if (t.used[i] !== 1) continue;
      const x = t.x[i] ?? 0;
      const z = t.z[i] ?? 0;
      const moving = Math.hypot(t.vx[i] ?? 0, t.vz[i] ?? 0) >= MEANS;
      if (serial[i] !== t.serial[i] || Math.hypot(x - (ax[i] ?? 0), z - (az[i] ?? 0)) > BUDGE || !moving) {
        serial[i] = t.serial[i] ?? 0;
        ax[i] = x;
        az[i] = z;
        since[i] = world.step;
        continue;
      }
      const serialNo = t.serial[i] ?? 0;
      if (world.step - (since[i] ?? 0) < STILL || seen.has(serialNo)) continue;
      if (!overlapsBlocked(world.map, x, z, (t.radius[i] ?? 0) + HAND)) continue;
      seen.add(serialNo);
      wedged.push({ slot: i, kind: t.defs[t.kind[i] ?? 0]?.id ?? '?', x, z, at: world.step });
    }
  }
  return { fell, ended: world.ended, wedged };
}

describe('no Hollow wedged against a wall', () => {
  it.each(SEEDS)('in the Black Gate boss fight (%s)', (seed) => {
    const { fell, wedged } = wedgedIn(seed, blackGate(seed), true);
    expect(fell).toBe(true);
    expect(wedged).toEqual([]);
  });

  it.each(OTHERS)('on %s', (id) => {
    const all: (Wedged & { seed: string })[] = [];
    for (let k = 1; k <= 10; k++) {
      const seed = `wedged-${k}`;
      const { ended, wedged } = wedgedIn(seed, mapOn(id, seed), false);
      expect(ended, seed).toBe(true);
      all.push(...wedged.map((w) => ({ seed, ...w })));
    }
    expect(all.length, JSON.stringify(all)).toBe(0);
  });
});
