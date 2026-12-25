// No Hollow wedged against a wall (card M5.A7, slow tier): over 50 seeds of the Black Gate's boss fight (the scripted
// guardian, from the Maw's entrance to its fall), no body that means to move stands within a hand of a wall without
// moving for 10 s. The flow field leads a wide body only where it fits (docs/systems/hollow.md#the-step).
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { blackGate } from '../colossus/arena.fixtures';
import { PLAYERS } from '../golden/sample';
import { overlapsBlocked } from '../move/collide';
import { step } from '../step';
import { createWorld } from '../world';

const SEEDS = Array.from({ length: 50 }, (_, k) => `gate-${k + 1}`);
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

/** The boss fight of `seed`; the bodies wedged in it (each once). */
function wedgedIn(seed: string): { fell: boolean; wedged: Wedged[] } {
  const world = createWorld(blackGate(seed));
  const play = PLAYERS.guardian(seed);
  let entered = false;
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
  return { fell, wedged };
}

describe('no Hollow wedged against a wall', () => {
  it.each(SEEDS)('in the Black Gate boss fight (%s)', (seed) => {
    const { fell, wedged } = wedgedIn(seed);
    expect(fell).toBe(true);
    expect(wedged).toEqual([]);
  });
});
