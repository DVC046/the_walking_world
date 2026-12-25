// Projectiles (docs/systems/combat.md#projectiles): a spit is an attack whose landing circle is warned at once (its
// warning counts the flight, `attack/plan.ts`) and a projectile that carries it there. It waits in its owner's mouth
// through the wind-up, leaves on the step its flight starts and moves on its straight line so that it reaches the
// circle's middle on the strike step: the attack system then strikes the circle. On the way a wall stops it, a foot of
// the colossus takes it (the legs are hit instead), a swing of the blade or Arc Burst cuts it: its attack is cancelled
// and the warned circle never strikes. Whatever stops it, nothing is hurt that was not inside a warned shape.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { inShape, type Shape } from '../attack/shape';
import { type AttackState, cancelAttack, findAttack } from '../attack/system';
import { hitColossus } from '../damage';
import { cellBlocks } from '../move/collide';
import { emit, type World } from '../world';
import { addProjectile, type ProjectileTable, removeProjectile } from './table';

/** How a projectile ended (`projectile_ended`'s `amount`). */
export const PROJECTILE_END = { landed: 0, wall: 1, colossus: 2, cut: 3, lost: 4 } as const;
/** A projectile's size, in m: a swing that reaches this near it cuts it. */
export const PROJECTILE_RADIUS = 0.25;
/** The longest piece of a flight checked against the walls and the feet, in m (less than a cell: none is skipped). */
const PIECE = 0.1;

/** The steps a spit flies from (x, z) to (tx, tz) at `speed` m/s (what `planAttack` adds to its warning). */
export function flightSteps(x: number, z: number, tx: number, tz: number, speed: number): number {
  const dx = tx - x;
  const dz = tz - z;
  return Math.ceil((Math.sqrt(dx * dx + dz * dz) / speed) * STEPS_PER_SECOND);
}

/** Whether a projectile can be added (a body that finds none spits later). */
export function hasRoom(t: ProjectileTable): boolean {
  return t.live < t.capacity;
}

/**
 * The projectile that carries `attack` (just started by body `owner` standing at (x, z)) to its landing circle: it
 * leaves `flight` steps before the strike. Returns its slot, −1 when the table is full (the attack is then cancelled).
 */
export function addSpit(
  world: World,
  attack: AttackState,
  flight: number,
  owner: number,
  x: number,
  z: number,
): number {
  const i = addProjectile(world.projectiles, {
    attack: attack.id,
    owner,
    x,
    z,
    toX: attack.shape.x,
    toZ: attack.shape.z,
    launchAt: Math.max(attack.strikeAt - Math.max(flight, 0), attack.warned),
    landAt: attack.strikeAt,
  });
  if (i < 0) cancelAttack(world, attack.id);
  return i;
}

const swings: Shape[] = [];

function end(world: World, i: number, how: number, ref: string | undefined): void {
  const t = world.projectiles;
  emit(world, 'projectile_ended', t.x[i] ?? 0, t.z[i] ?? 0, {
    subject: i,
    amount: how,
    ...(ref === undefined ? {} : { ref }),
  });
  removeProjectile(t, i);
}

/**
 * Moves projectile `i` from where it is to (nx, nz) in pieces: stops at the first piece whose end lies in a blocked
 * cell (`wall`) or a foot of the colossus (`colossus`); returns how it stopped, or −1 when it got there.
 */
function fly(world: World, i: number, nx: number, nz: number): number {
  const t = world.projectiles;
  const px = t.x[i] ?? 0;
  const pz = t.z[i] ?? 0;
  const dx = nx - px;
  const dz = nz - pz;
  const n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dz * dz) / PIECE));
  const feet = world.colossus.feet;
  for (let s = 1; s <= n; s++) {
    const qx = px + (dx * s) / n;
    const qz = pz + (dz * s) / n;
    if (cellBlocks(world.map, Math.floor(qx), Math.floor(qz))) return PROJECTILE_END.wall;
    for (let k = 0; k < feet.length; k++) {
      const f = feet[k];
      const r = world.colossusDef.feet[k]?.radius ?? 0;
      if (!f) continue;
      const fx = qx - f.x;
      const fz = qz - f.z;
      if (fx * fx + fz * fz <= r * r) return PROJECTILE_END.colossus;
    }
    t.x[i] = qx;
    t.z[i] = qz;
  }
  return -1;
}

/**
 * The projectiles system (after movement, before the attacks): each projectile follows its owner until it leaves, then
 * flies; this step's swings (`swung`) cut those that were already in flight where they were; one that reaches its
 * circle lands (its attack strikes this step).
 */
export function runProjectiles(world: World): void {
  const t = world.projectiles;
  if (t.live === 0) return;
  swings.length = 0;
  for (const e of world.events) if (e.type === 'swung' && e.shape) swings.push(e.shape);
  const hollow = world.hollow.table;

  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1) continue;
    const a = findAttack(world, t.attack[i] ?? -1);
    // Its owner fell (the attack was cancelled with it): it never leaves, or falls where it is.
    if (a === undefined || a.struck) {
      end(world, i, PROJECTILE_END.lost, a?.ref);
      continue;
    }
    const launchAt = t.launchAt[i] ?? 0;
    const landAt = t.landAt[i] ?? 0;
    if (world.step < launchAt) {
      const owner = t.owner[i] ?? -1;
      if (owner >= 0 && hollow.used[owner] === 1) {
        t.x[i] = hollow.x[owner] ?? 0;
        t.z[i] = hollow.z[owner] ?? 0;
      }
      continue;
    }
    if (world.step === launchAt) {
      t.fromX[i] = t.x[i] ?? 0;
      t.fromZ[i] = t.z[i] ?? 0;
      emit(world, 'projectile_launched', t.x[i] ?? 0, t.z[i] ?? 0, {
        subject: i,
        amount: landAt - launchAt,
        ...(a.ref === undefined ? {} : { ref: a.ref }),
      });
    } else if (swings.some((s) => inShape(s, t.x[i] ?? 0, t.z[i] ?? 0, PROJECTILE_RADIUS))) {
      cancelAttack(world, a.id);
      end(world, i, PROJECTILE_END.cut, a.ref);
      continue;
    }

    const span = landAt - launchAt;
    const k = span > 0 ? Math.min((world.step - launchAt) / span, 1) : 1;
    const fx = t.fromX[i] ?? 0;
    const fz = t.fromZ[i] ?? 0;
    const stopped = fly(world, i, fx + ((t.toX[i] ?? 0) - fx) * k, fz + ((t.toZ[i] ?? 0) - fz) * k);
    if (stopped >= 0) {
      cancelAttack(world, a.id);
      if (stopped === PROJECTILE_END.colossus && a.colossusDamage > 0)
        hitColossus(
          world,
          {
            amount: a.colossusDamage,
            x: t.x[i] ?? 0,
            z: t.z[i] ?? 0,
            knockback: 0,
            source: a.id,
            ...(a.ref === undefined ? {} : { ref: a.ref }),
          },
          'legs',
        );
      end(world, i, stopped, a.ref);
      continue;
    }
    if (world.step >= landAt) end(world, i, PROJECTILE_END.landed, a.ref);
  }
}
