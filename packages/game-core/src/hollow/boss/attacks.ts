// A boss's attacks (docs/systems/boss.md, docs/game/08-enemies.md#the-ashen-maw): it plays its phase's
// list in the data's order, each kind on its own clock. The maul at the colossus's zone when its edge is near the foot
// it goes for (with weak points, the warning is the rear that holds them open); the ring round itself when the
// Wayfarer stands in it; the leap (a burrow) to where the Wayfarer stands, beyond the ring and within its range. Kinds,
// never ids (ADR 0013).

import { datan2 } from '@ww/shared';
import type { Attack, Enemy } from '@ww/shared/schemas';
import { planAttack } from '../../attack/plan';
import type { AttackSpec, AttackState } from '../../attack/system';
import type { World } from '../../world';
import { MOTION } from '../table';
import { attacksOf, BOSS_KINDS, bossRow, kindColumn } from './state';
import { openWeakPoints } from './weak';

/** A maul starts when the gap between its edge and the foot's edge is at most this, in m. */
export const MAUL_START = 1;
/** A ring starts when the Wayfarer's centre is within this share of its radius. */
export const RING_START = 0.9;
/** A burrow starts when the Wayfarer stands at least this far, in m (nearer, the ring answers). */
export const BURROW_MIN = 6;
/** A burrow starts when the Wayfarer stands within this share of its range. */
export const BURROW_START = 0.9;

export interface BossChoice {
  readonly attack: Attack;
  readonly spec: AttackSpec;
  readonly motion: number;
}

/**
 * The attack body `i`, a boss, starts now, if any: the first of its phase's list that has rested and whose target is
 * in reach. `goal` is what it goes for (on the colossus, `onColossus`: the foot, its radius). Its rest is its warning
 * only; each kind's `cooldown` runs on its own clock from the strike (`bossBegan`).
 */
export function chooseBossAttack(
  world: World,
  i: number,
  def: Enemy,
  onColossus: boolean,
  goal: { readonly x: number; readonly z: number; readonly radius: number },
): BossChoice | undefined {
  const t = world.hollow.table;
  const b = world.hollow.boss;
  bossRow(b, t, i);
  const phase = b.phase[i] ?? -1;
  const x = t.x[i] ?? 0;
  const z = t.z[i] ?? 0;
  const r = t.radius[i] ?? 0;
  const w = world.wayfarer;
  const standing = w.health > 0;
  const wx = w.x - x;
  const wz = w.z - z;
  const toWayfarer = Math.sqrt(wx * wx + wz * wz);
  for (const attack of attacksOf(def, phase)) {
    if (world.step < (b.ready[i * BOSS_KINDS.length + kindColumn(attack.kind)] ?? 0)) continue;
    switch (attack.kind) {
      case 'maul': {
        const gx = goal.x - x;
        const gz = goal.z - z;
        if (!onColossus || Math.sqrt(gx * gx + gz * gz) - goal.radius - r > MAUL_START) continue;
        const spec = planAttack(attack, x, z, goal.x, goal.z, i, def.id);
        const open = def.phases?.[phase]?.weakPoints?.open ?? 0;
        return { attack, spec: { ...spec, warn: Math.max(spec.warn, open), rest: 0 }, motion: MOTION.maul };
      }
      case 'ring':
        if (!standing || toWayfarer > attack.radius * RING_START) continue;
        return {
          attack,
          spec: { ...planAttack(attack, x, z, w.x, w.z, i, def.id), rest: 0 },
          motion: MOTION.ring,
        };
      case 'leap':
        if (!standing || toWayfarer < BURROW_MIN || toWayfarer > attack.range * BURROW_START) continue;
        return {
          attack,
          spec: { ...planAttack(attack, x, z, w.x, w.z, i, def.id), rest: 0 },
          motion: MOTION.leap,
        };
      default:
        // A boss plays the maul, the ring and the leap; the other kinds are the common Hollow's.
        continue;
    }
  }
  return undefined;
}

/** After `chooseBossAttack`'s attack started: its kind's clock runs from the strike; a maul opens the weak points. */
export function bossBegan(
  world: World,
  i: number,
  def: Enemy,
  choice: BossChoice,
  started: AttackState,
): void {
  const t = world.hollow.table;
  const b = world.hollow.boss;
  b.ready[i * BOSS_KINDS.length + kindColumn(choice.attack.kind)] = started.strikeAt + choice.attack.cooldown;
  if (choice.attack.kind === 'maul') openWeakPoints(world, i, def, started.id);
  // The ring and the burrow face the Wayfarer.
  else t.facing[i] = datan2(world.wayfarer.x - (t.x[i] ?? 0), world.wayfarer.z - (t.z[i] ?? 0));
}
