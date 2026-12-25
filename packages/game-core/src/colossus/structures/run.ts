// The structures' part of a step (docs/game/04-colossus.md#structures, docs/systems/colossus.md#structures), after
// the supports: each turret rests its `every` steps, then fires at a Hollow within its `range` of the colossus's centre
// (the nearest of those going for the colossus, else the nearest; a tie: the lower slot) — `structure_fired` — and
// its shot flies at `speed` m/s after that body and hits it on arrival through the damage path (`hit`, `ref` the
// structure). A shot whose body fell, or that flies `MAX_FLIGHT` steps, is gone. A broken zone that says
// `no_structures` (the back) silences them: they fire nothing while it holds; shots in flight still land.
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { type Health, hitTarget } from '../../damage';
import { AIM } from '../../hollow/table';
import { emit, type World } from '../../world';
import { structuresStopped } from '../combat/state';
import type { ShotState } from './state';

/** The steps a shot flies at most before it is gone. */
export const MAX_FLIGHT = 180;

const scratch: Health = { health: 0 };

/** Whether slot `i` holds a live body (of `serial`, when given). */
function alive(world: World, i: number, serial?: number): boolean {
  const t = world.hollow.table;
  return (
    i >= 0 && t.used[i] === 1 && (t.health[i] ?? 0) > 0 && (serial === undefined || t.serial[i] === serial)
  );
}

/**
 * The body a turret fires at: within `range` of the colossus's centre (to the body's edge), the nearest going for the
 * colossus, else the nearest; −1 for none.
 */
export function turretTarget(world: World, range: number): number {
  const t = world.hollow.table;
  const c = world.colossus;
  let best = -1;
  let bestD = Number.POSITIVE_INFINITY;
  let bestAttacks = false;
  for (let i = 0; i < t.count; i++) {
    if (!alive(world, i)) continue;
    const d = Math.sqrt(((t.x[i] ?? 0) - c.x) ** 2 + ((t.z[i] ?? 0) - c.z) ** 2) - (t.radius[i] ?? 0);
    if (d > range) continue;
    const attacks = t.aim[i] === AIM.colossus;
    if (best >= 0 && bestAttacks && !attacks) continue;
    if (best >= 0 && attacks === bestAttacks && d >= bestD) continue;
    best = i;
    bestD = d;
    bestAttacks = attacks;
  }
  return best;
}

/** Moves a shot its step's way after its body; returns true when it is spent (it hit, or its body is gone). */
function flyShot(world: World, shot: ShotState): boolean {
  const t = world.hollow.table;
  const i = shot.target;
  if (!alive(world, i, shot.serial) || world.step - shot.firedAt >= MAX_FLIGHT) return true;
  const def = world.structures.list[shot.from]?.def;
  if (def === undefined) return true;
  const a = def.action;
  const tx = t.x[i] ?? 0;
  const tz = t.z[i] ?? 0;
  const dx = tx - shot.x;
  const dz = tz - shot.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const by = a.speed / STEPS_PER_SECOND;
  if (d - (t.radius[i] ?? 0) > by) {
    shot.x += (dx / d) * by;
    shot.z += (dz / d) * by;
    return false;
  }
  scratch.health = t.health[i] ?? 0;
  hitTarget(world, scratch, i, tx, tz, a.damage, {
    armour: t.armour[i] ?? 0,
    taken: t.taken[i] ?? 1,
    ref: def.id,
  });
  t.health[i] = scratch.health;
  return true;
}

export function runStructures(world: World): void {
  const s = world.structures;
  if (s.list.length === 0) return;
  for (let k = 0; k < s.shots.length; ) {
    const shot = s.shots[k] as ShotState;
    if (flyShot(world, shot)) s.shots.splice(k, 1);
    else k++;
  }
  const silenced = structuresStopped(world);
  const c = world.colossus;
  s.list.forEach((turret, index) => {
    if (turret.cooldown > 0) turret.cooldown--;
    if (turret.cooldown > 0 || silenced) return;
    const a = turret.def.action;
    const target = turretTarget(world, a.range);
    if (target < 0) return;
    s.shots.push({
      from: index,
      target,
      serial: world.hollow.table.serial[target] ?? -1,
      x: c.x,
      z: c.z,
      firedAt: world.step,
    });
    turret.cooldown = a.every;
    turret.fired++;
    emit(world, 'structure_fired', c.x, c.z, { subject: index, amount: target, ref: turret.def.id });
  });
}
