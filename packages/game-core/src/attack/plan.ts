// From an attack in the data to what it shows and strikes (docs/systems/combat.md#from-the-data): the shape each kind
// takes, aimed at where its target stands when the warning starts (docs/game/08-enemies.md#attacks). The kind decides
// the shape; no content id is named (ADR 0013).
import { type Attack, STEPS_PER_SECOND } from '@ww/shared/schemas';
import { circle, direction, line, type Shape } from './shape';
import type { AttackSpec } from './system';

/** The place within `range` of (x, z) toward (tx, tz). */
function within(x: number, z: number, tx: number, tz: number, range: number): { x: number; z: number } {
  const ex = tx - x;
  const ez = tz - z;
  const d2 = ex * ex + ez * ez;
  if (d2 <= range * range) return { x: tx, z: tz };
  const { dx, dz } = direction(x, z, tx, tz);
  return { x: x + dx * range, z: z + dz * range };
}

/**
 * What an attack of the data does from (x, z) at a target standing at (tx, tz): its shape, warning (a spit's flight
 * added: it strikes where it lands), rest and damage. `owner` and `ref` name the attacker.
 */
export function planAttack(
  attack: Attack,
  x: number,
  z: number,
  tx: number,
  tz: number,
  owner = -1,
  ref?: string,
): AttackSpec {
  let shape: Shape;
  let warn = attack.warn;
  let damage = 0;
  let colossusDamage = 0;
  let zone: AttackSpec['zone'];
  let stability = 0;
  let knockback = 0;
  switch (attack.kind) {
    case 'bite':
      // The lunge's path and the jaws' reach at its end.
      shape = line(x, z, tx, tz, attack.lunge + attack.reach, attack.reach * 2);
      damage = attack.damage;
      knockback = attack.knockback;
      colossusDamage = attack.colossusDamage;
      break;
    case 'charge':
      shape = line(x, z, tx, tz, attack.length, attack.width);
      damage = attack.damage;
      knockback = attack.knockback;
      colossusDamage = attack.colossusDamage;
      break;
    case 'spit': {
      const at = within(x, z, tx, tz, attack.range);
      shape = circle(at.x, at.z, attack.radius);
      const fx = at.x - x;
      const fz = at.z - z;
      warn += Math.ceil((Math.sqrt(fx * fx + fz * fz) / attack.speed) * STEPS_PER_SECOND);
      damage = attack.damage;
      colossusDamage = attack.colossusDamage;
      knockback = attack.knockback;
      break;
    }
    case 'leap': {
      const at = within(x, z, tx, tz, attack.range);
      shape = circle(at.x, at.z, attack.radius);
      damage = attack.damage;
      knockback = attack.knockback;
      break;
    }
    case 'ring':
      shape = circle(x, z, attack.radius);
      damage = attack.damage;
      knockback = attack.knockback;
      break;
    case 'scream':
      // It hurts nobody; the haste it gives nearby Hollow is theirs to apply.
      shape = circle(x, z, attack.radius);
      break;
    case 'maul':
      shape = circle(tx, tz, attack.radius);
      colossusDamage = attack.colossusDamage;
      zone = attack.zone;
      stability = attack.stability;
      break;
  }
  return {
    owner,
    ...(ref === undefined ? {} : { ref }),
    kind: attack.kind,
    shape,
    warn,
    rest: attack.cooldown,
    damage,
    colossusDamage,
    ...(zone === undefined ? {} : { zone }),
    ...(stability > 0 ? { stability } : {}),
    ...(knockback > 0 ? { knockback } : {}),
  };
}
