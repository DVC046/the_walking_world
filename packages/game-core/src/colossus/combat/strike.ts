// The colossus's blows on the Hollow (docs/systems/colossus.md#combat): a footfall, a slam, a sweep. Every body any
// part of which lies in the shape takes the damage through the damage path (its armour), is shoved by its mass, and is
// stunned or has its warning cancelled when the blow says. The Wayfarer in the shape is only pushed, never hurt.
import { direction, inShape, type Shape } from '../../attack/shape';
import { cancelAttack, findAttack } from '../../attack/system';
import { type Health, hitTarget, knockDistance, pushWayfarer } from '../../damage';
import type { World } from '../../world';

export interface ColossusBlow {
  readonly shape: Shape;
  readonly damage: number;
  readonly knockback: number;
  /** The way it shoves (a unit vector); (0, 0): away from the shape's centre. */
  readonly pushX: number;
  readonly pushZ: number;
  /** Steps a body hit stands stunned; 0 for none. */
  readonly stun: number;
  /** It cancels the warning of every body hit (a breaker's maul among them). */
  readonly interrupts: boolean;
  /** It never shoves the Wayfarer (the pulse, which heals it). */
  readonly sparesWayfarer?: boolean;
  /** The data's id, carried on the `hit` events. */
  readonly ref: string;
}

const scratch: Health = { health: 0 };

/** Strikes now. Returns the bodies hit. */
export function strikeBlow(world: World, blow: ColossusBlow): number {
  const t = world.hollow.table;
  const s = blow.shape;
  const fixed = blow.pushX !== 0 || blow.pushZ !== 0;
  let hits = 0;
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1 || !((t.health[i] ?? 0) > 0)) continue;
    const x = t.x[i] ?? 0;
    const z = t.z[i] ?? 0;
    if (!inShape(s, x, z, t.radius[i] ?? 0)) continue;
    hits++;
    scratch.health = t.health[i] ?? 0;
    hitTarget(world, scratch, i, x, z, blow.damage, {
      armour: t.armour[i] ?? 0,
      taken: t.taken[i] ?? 1,
      ref: blow.ref,
    });
    t.health[i] = scratch.health;
    if (scratch.health <= 0) continue;
    const by = knockDistance(blow.knockback, t.mass[i] ?? 0);
    if (by > 0) {
      const d = fixed ? { dx: blow.pushX, dz: blow.pushZ } : direction(s.x, s.z, x, z);
      t.shove?.(i, d.dx * by, d.dz * by);
    }
    if (blow.stun > 0) t.stunUntil[i] = Math.max(t.stunUntil[i] ?? -1, world.step + blow.stun - 1);
    const id = t.attack[i] ?? -1;
    if (blow.interrupts && id >= 0 && findAttack(world, id)?.struck === false) {
      cancelAttack(world, id);
      t.attack[i] = -1;
    }
  }
  const w = world.wayfarer;
  if (
    blow.knockback > 0 &&
    !blow.sparesWayfarer &&
    w.health > 0 &&
    inShape(s, w.x, w.z, world.wayfarerDef.radius)
  ) {
    if (fixed) pushWayfarer(world, w.x - blow.pushX, w.z - blow.pushZ, blow.knockback);
    else pushWayfarer(world, s.x, s.z, blow.knockback);
  }
  return hits;
}
