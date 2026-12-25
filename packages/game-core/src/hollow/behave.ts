// The Hollow's system (docs/systems/hollow.md#the-step, docs/game/08-enemies.md): the fallen leave the table
// (`hollow_died`); each body picks what it goes for, its behaviour sets its velocity (the movement system moves it),
// and a body in reach starts its charge, its leap, its scream, its spit or its bite; a guard keeps its post until roused
// (`guard.ts`), a ranged body keeps its distance (`ranged.ts`), a boss plays its phase's attacks (`boss/`). Rules read roles, kinds and behaviours from the data,
// never an id (ADR 0013).
import { datan2 } from '@ww/shared';
import type { Attack, Enemy } from '@ww/shared/schemas';
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { planAttack } from '../attack/plan';
import {
  type AttackSpec,
  type AttackState,
  cancelAttacksOf,
  findAttack,
  startAttack,
} from '../attack/system';
import { wakeBand } from '../colossus/wake';
import { addSpit, hasRoom } from '../projectiles/system';
import { emit, type World } from '../world';
import { bossBegan, chooseBossAttack, runBosses } from './boss';
import { aimFlow, createFlowField, type FlowField, flowAt, flowAwayAt, seesStraight, WIDE } from './flow';
import { bucketRange, fillSpatialHash, rowFrom, rowTo } from './grid';
import { postAim, steerOutOfWake } from './guard';
import { hasteOf, keepOf, keepPull, kinWithin, runScreams, screamOf, spitOf } from './ranged';
import type { HollowState } from './state';
import { AIM, defOf, type HollowTable, LOOK_AGAIN, MOTION, removeHollow, widestOf } from './table';

/** A bite's lunge takes the last steps of its warning. */
export const LUNGE_STEPS = 6;
/** A body closer than this to its target's edge stops, in m. */
export const ARRIVE = 0.05;
/** Kin keep at least this much apart when their behaviour names no spacing, in m. */
export const MIN_SPACING = 0.15;
/** How hard a body turns from crowding kin, against its pull toward the target. */
export const SEPARATION = 1.6;
/** Closer than this to its goal's edge a body goes straight, in m: less than a cell, so no wall can stand between. */
export const NEAR = 0.9;
/** A body looks again whether it sees its goal every this many steps (each on its own step), and when its aim changes. */
export const LOOK_EVERY = 8;
/** How far behind it a body backing off looks for a wall, in m: one there, it backs off up the flow field instead. */
const BACK_LOOK = 1.5;
/** A bite starts when its target is within this share of its lunge and reach. */
const BITE_START = 0.9;
/** A charge starts when its target is within this share of its length, seen straight. */
export const CHARGE_START = 0.9;
/** A leap starts when the Wayfarer is within this share of its range, seen straight. */
export const LEAP_START = 0.9;
/** A leap is never shorter than this, in m (nearer, the body bites). */
export const LEAP_MIN = 3;
/** A leap flies the last this many steps of its warning, landing as it strikes. */
export const LEAP_STEPS = 12;
/** A pursuer turns on a Wayfarer who stands in its way: nearer than the legs and within 45° of them (cos² 45°). */
const BLOCK_COS2 = 0.5;

type Bite = Extract<Attack, { kind: 'bite' }>;
type Charge = Extract<Attack, { kind: 'charge' }>;
type Leap = Extract<Attack, { kind: 'leap' }>;

/** What a body goes for: a point and the radius round it it stops at. */
interface Goal {
  x: number;
  z: number;
  radius: number;
}

const goal: Goal = { x: 0, z: 0, radius: 0 };
const dir = { x: 0, z: 0 };
const range = { c0: 0, c1: 0, r0: 0, r1: 0 };

/** The spacing kin keep: the swarm's, else `MIN_SPACING` (a guard is chased once roused, `guard.ts`). */
function spacingOf(def: Enemy): number {
  for (const b of def.behaviours) {
    if (b.kind === 'swarm') return b.spacing;
    if (b.kind === 'chase') return MIN_SPACING;
  }
  return MIN_SPACING;
}

function biteOf(def: Enemy): Bite | undefined {
  for (const a of def.attacks) if (a.kind === 'bite') return a;
  return undefined;
}

function chargeOf(def: Enemy): Charge | undefined {
  for (const a of def.attacks) if (a.kind === 'charge') return a;
  return undefined;
}

function leapOf(def: Enemy): Leap | undefined {
  for (const a of def.attacks) if (a.kind === 'leap') return a;
  return undefined;
}

/** The steps a charge runs, at the end of its warning: its length at its speed, never longer than the warning. */
export function chargeRunSteps(charge: Charge, warn: number): number {
  return Math.min(warn, Math.max(1, Math.ceil((charge.length / charge.speed) * STEPS_PER_SECOND)));
}

const legs: Goal = { x: 0, z: 0, radius: 0 };

/**
 * Whom body `i` goes for (docs/game/08-enemies.md#targets): the Wayfarer within its `aggro`, else what it prefers. A
 * pursuer goes for the legs first: it turns on the Wayfarer only when they stand in its way (nearer than its foot and
 * within 45° of the way to it), and charges them.
 */
function aimOf(world: World, t: HollowTable, i: number, def: Enemy): number {
  const w = world.wayfarer;
  if (w.health <= 0) return AIM.colossus;
  const allowed = !def.targets.outsideWakeOnly || wakeBand(world) !== 'wake';
  if (!allowed) return AIM.colossus;
  if (def.targets.prefer === 'wayfarer') return AIM.wayfarer;
  const x = t.x[i] ?? 0;
  const z = t.z[i] ?? 0;
  const dx = w.x - x;
  const dz = w.z - z;
  const d2 = dx * dx + dz * dz;
  if (d2 > def.targets.aggro * def.targets.aggro) return AIM.colossus;
  if (def.role !== 'pursuer') return AIM.wayfarer;
  goalOf(world, t, i, AIM.colossus, def, legs);
  const lx = legs.x - x;
  const lz = legs.z - z;
  const l2 = lx * lx + lz * lz;
  const dot = dx * lx + dz * lz;
  return d2 < l2 && dot > 0 && dot * dot >= BLOCK_COS2 * d2 * l2 ? AIM.wayfarer : AIM.colossus;
}

/** The point body `i` goes for: the Wayfarer; its post; on the colossus the nearest foot for its legs, else under it. */
function goalOf(world: World, t: HollowTable, i: number, aim: number, def: Enemy, out: Goal): void {
  if (aim === AIM.post) {
    out.x = t.postX[i] ?? 0;
    out.z = t.postZ[i] ?? 0;
    out.radius = 0;
    return;
  }
  if (aim === AIM.wayfarer) {
    out.x = world.wayfarer.x;
    out.z = world.wayfarer.z;
    out.radius = world.wayfarerDef.radius;
    return;
  }
  const c = world.colossus;
  const zone = def.targets.zone ?? 'legs';
  out.x = c.x;
  out.z = c.z;
  out.radius = 0;
  if (zone !== 'legs') return;
  const x = t.x[i] ?? 0;
  const z = t.z[i] ?? 0;
  let best = Number.POSITIVE_INFINITY;
  const feet = c.feet;
  for (let k = 0; k < feet.length; k++) {
    const foot = feet[k];
    if (!foot) continue;
    const dx = foot.x - x;
    const dz = foot.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < best) {
      best = d2;
      out.x = foot.x;
      out.z = foot.z;
      out.radius = world.colossusDef.feet[k]?.radius ?? 0;
    }
  }
}

/** The field body `i` follows to its aim: a wide body's never leads through a gap one cell wide (flow.ts `WIDE`). */
function fieldFor(state: HollowState, world: World, aim: number, i: number): FlowField {
  const wide = (state.table.radius[i] ?? 0) >= WIDE;
  if (aim === AIM.post) {
    let field = state.toPost.get(i);
    if (field?.wide !== wide) {
      field = createFlowField(world.map, wide);
      state.toPost.set(i, field);
    }
    return field;
  }
  if (aim === AIM.wayfarer) {
    if (wide) {
      state.toWayfarerWide ??= createFlowField(world.map, true);
      return state.toWayfarerWide;
    }
    state.toWayfarer ??= createFlowField(world.map);
    return state.toWayfarer;
  }
  if (wide) {
    state.toColossusWide ??= createFlowField(world.map, true);
    return state.toColossusWide;
  }
  state.toColossus ??= createFlowField(world.map);
  return state.toColossus;
}

/** The fallen leave the table: `hollow_died` at their place, their attacks cancelled. */
function removeFallen(world: World, t: HollowTable): void {
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1 || (t.health[i] ?? 0) > 0) continue;
    emit(world, 'hollow_died', t.x[i] ?? 0, t.z[i] ?? 0, { subject: i, ref: defOf(t, i).id });
    cancelAttacksOf(world, i);
    removeHollow(t, i);
  }
}

/** Kin crowding body `i` (closer than their radii and `spacing`): the push away from them, summed, into `dir`. */
function crowding(state: HollowState, i: number, spacing: number): void {
  const t = state.table;
  const g = state.hash;
  const x = t.x[i] ?? 0;
  const z = t.z[i] ?? 0;
  const r = t.radius[i] ?? 0;
  let sx = 0;
  let sz = 0;
  const reach = r + spacing + widestOf(t);
  bucketRange(g, x, z, reach, range);
  for (let row = range.r0; row <= range.r1; row++)
    for (let col = rowFrom(g, row, range), last = rowTo(g, row, range); col <= last; col++)
      for (let j = g.head[row * g.cols + col] ?? -1; j >= 0; j = g.next[j] ?? -1) {
        if (j === i) continue;
        const dx = x - (t.x[j] ?? 0);
        const dz = z - (t.z[j] ?? 0);
        const limit = r + (t.radius[j] ?? 0) + spacing;
        const d2 = dx * dx + dz * dz;
        if (d2 >= limit * limit) continue;
        const d = Math.sqrt(d2);
        const push = 1 - d / limit;
        // Two at one place part by their order in the table, a fixed way.
        if (d > 1e-9) {
          sx += (dx / d) * push;
          sz += (dz / d) * push;
        } else sx += j < i ? push : -push;
      }
  dir.x = sx;
  dir.z = sz;
}

/** The Hollow's part of a step. */
export function runHollow(world: World): void {
  const state = world.hollow;
  const t = state.table;
  removeFallen(world, t);
  if (t.alive === 0) return;
  runBosses(world);
  runScreams(world);
  fillSpatialHash(state.hash, t);

  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1) continue;
    const def = defOf(t, i);
    steer(world, state, i, def);
    if (def.targets.outsideWakeOnly) steerOutOfWake(world, t, i, def.speed);
  }
}

/** Sets the velocity of body `i` and starts its attacks. */
function steer(world: World, state: HollowState, i: number, def: Enemy): void {
  const t = state.table;
  const x = t.x[i] ?? 0;
  const z = t.z[i] ?? 0;
  const r = t.radius[i] ?? 0;

  // A stun holds it where it stands (a shove under way still carries it).
  if (world.step <= (t.stunUntil[i] ?? -1)) {
    t.vx[i] = 0;
    t.vz[i] = 0;
    return;
  }

  // An attack under way holds it; a bite lunges along its line in the last steps of its warning, a charge runs its
  // line at its speed in the last steps it needs to reach the end, a leap flies to the middle of its circle.
  const id = t.attack[i] ?? -1;
  const running = id >= 0 ? findAttack(world, id) : undefined;
  if (id >= 0 && running === undefined) {
    t.attack[i] = -1;
    t.motion[i] = MOTION.bite;
  }
  if (running && world.step < running.strikeAt) {
    const bite = biteOf(def);
    const charge = chargeOf(def);
    const s = running.shape;
    const left = running.strikeAt - world.step;
    const motion = t.motion[i];
    t.vx[i] = 0;
    t.vz[i] = 0;
    if (
      charge &&
      motion === MOTION.charge &&
      s.kind === 'line' &&
      left <= chargeRunSteps(charge, running.strikeAt - running.warned)
    ) {
      t.vx[i] = s.dx * charge.speed;
      t.vz[i] = s.dz * charge.speed;
    } else if (motion === MOTION.leap && s.kind === 'circle' && left <= LEAP_STEPS) {
      t.vx[i] = ((s.x - x) / left) * STEPS_PER_SECOND;
      t.vz[i] = ((s.z - z) / left) * STEPS_PER_SECOND;
    } else if (bite && motion === MOTION.bite && s.kind === 'line' && left <= LUNGE_STEPS) {
      const v = (bite.lunge / LUNGE_STEPS) * STEPS_PER_SECOND;
      t.vx[i] = s.dx * v;
      t.vz[i] = s.dz * v;
    }
    return;
  }

  const aim = postAim(world, t, i, def) ?? aimOf(world, t, i, def);
  if (aim === AIM.none) {
    // A roused guard growls where it stands, facing the Wayfarer.
    t.vx[i] = 0;
    t.vz[i] = 0;
    t.aim[i] = aim;
    t.facing[i] = datan2(world.wayfarer.x - x, world.wayfarer.z - z);
    return;
  }
  goalOf(world, t, i, aim, def, goal);
  const gx = goal.x - x;
  const gz = goal.z - z;
  const apart = Math.sqrt(gx * gx + gz * gz);
  // A body stands on its post; it stops at the edge of anything else.
  const gap = aim === AIM.post ? apart : apart - r - goal.radius;
  const hunting = aim === AIM.wayfarer || aim === AIM.colossus;
  const reach = apart - (aim === AIM.wayfarer ? 0 : goal.radius);
  const bite = biteOf(def);

  // A boss plays its phase's attacks, each kind on its own clock (`boss/`).
  if (hunting && !running && def.rank === 'boss') {
    const chosen = chooseBossAttack(world, i, def, aim === AIM.colossus, goal);
    if (chosen) {
      bossBegan(world, i, def, chosen, begin(world, t, i, chosen.spec, chosen.motion, aim, gx, gz));
      return;
    }
  }

  // The charge: when nothing of its own runs, its charge has rested and the target is within its line, seen straight.
  const charge = chargeOf(def);
  if (
    charge &&
    hunting &&
    !running &&
    world.step >= (t.nextSpecial[i] ?? 0) &&
    reach <= charge.length * CHARGE_START &&
    seesStraight(world.map, x, z, goal.x, goal.z, r)
  ) {
    // Its rest is the warning's; the charge's own cooldown runs on `nextSpecial`, so the bites go on meanwhile.
    begin(world, t, i, planAttack(charge, x, z, goal.x, goal.z, i, def.id), MOTION.charge, aim, gx, gz);
    t.nextSpecial[i] = (t.nextSpecial[i] ?? 0) + charge.cooldown;
    return;
  }

  // The leap: at the Wayfarer, beyond its bite and within its range, seen straight; it lands where they stood.
  const leap = leapOf(def);
  if (
    leap &&
    aim === AIM.wayfarer &&
    !running &&
    world.step >= (t.nextSpecial[i] ?? 0) &&
    reach > Math.max(LEAP_MIN, bite ? (bite.lunge + bite.reach) * BITE_START : 0) &&
    reach <= leap.range * LEAP_START &&
    seesStraight(world.map, x, z, goal.x, goal.z, r)
  ) {
    begin(world, t, i, planAttack(leap, x, z, goal.x, goal.z, i, def.id), MOTION.leap, aim, gx, gz);
    t.nextSpecial[i] = (t.nextSpecial[i] ?? 0) + leap.cooldown;
    return;
  }

  // The scream: when nothing of its own runs, it has rested, its target is within its aggro and kin stand in its ring.
  const scream = screamOf(def);
  if (
    scream &&
    hunting &&
    !running &&
    world.step >= (t.nextSpecial[i] ?? 0) &&
    reach <= def.targets.aggro &&
    kinWithin(t, i, scream.radius)
  ) {
    begin(world, t, i, planAttack(scream, x, z, goal.x, goal.z, i, def.id), MOTION.scream, aim, gx, gz);
    t.nextSpecial[i] = (t.nextSpecial[i] ?? 0) + scream.cooldown;
    return;
  }

  // The spit: when nothing of its own runs and the target is within its range, seen straight; a projectile carries it
  // to the circle warned where the target stands (`projectiles/`).
  const spit = spitOf(def);
  if (
    spit &&
    hunting &&
    !running &&
    reach <= spit.range &&
    hasRoom(world.projectiles) &&
    seesStraight(world.map, x, z, goal.x, goal.z, spit.projectile)
  ) {
    const live = aim === AIM.colossus ? def.targets.zone : undefined;
    const spec = planAttack(spit, x, z, goal.x, goal.z, i, def.id);
    const started = begin(
      world,
      t,
      i,
      live && live !== 'legs' ? { ...spec, zone: live } : spec,
      MOTION.spit,
      aim,
      gx,
      gz,
    );
    addSpit(world, started, spec.warn - spit.warn, i, x, z, spit.projectile);
    return;
  }

  // The bite: when nothing of its own runs and the target is in reach.
  if (bite && hunting && !running && reach <= (bite.lunge + bite.reach) * BITE_START) {
    const live = aim === AIM.colossus ? def.targets.zone : undefined;
    const spec = planAttack(bite, x, z, goal.x, goal.z, i, def.id);
    begin(world, t, i, live && live !== 'legs' ? { ...spec, zone: live } : spec, MOTION.bite, aim, gx, gz);
    return;
  }

  // The way: straight when it sees the goal, else down the flow field, else straight; a body keeping its distance
  // backs straight off when too near, or up the field away from its goal when a wall stands behind it.
  const keep = hunting ? keepOf(def) : undefined;
  const away = keep !== undefined && reach < keep.min;
  let wx = apart > 0 ? gx / apart : 0;
  let wz = apart > 0 ? gz / apart : 0;
  if (t.aim[i] !== aim || t.sees[i] === LOOK_AGAIN || ((t.serial[i] ?? 0) + world.step) % LOOK_EVERY === 0)
    t.sees[i] = gap <= NEAR || seesStraight(world.map, x, z, goal.x, goal.z, r) ? 1 : 0;
  t.aim[i] = aim;
  if (away) {
    wx = -wx;
    wz = -wz;
    if (!seesStraight(world.map, x, z, x + wx * BACK_LOOK, z + wz * BACK_LOOK, r)) {
      const field = fieldFor(state, world, aim, i);
      aimFlow(
        field,
        world.map,
        aim === AIM.colossus ? world.colossus.x : goal.x,
        aim === AIM.colossus ? world.colossus.z : goal.z,
      );
      if (flowAwayAt(field, world.map, x, z, wx, wz, dir)) {
        wx = dir.x;
        wz = dir.z;
      }
    }
  } else if (gap > NEAR && t.sees[i] === 0) {
    const field = fieldFor(state, world, aim, i);
    aimFlow(
      field,
      world.map,
      aim === AIM.colossus ? world.colossus.x : goal.x,
      aim === AIM.colossus ? world.colossus.z : goal.z,
    );
    if (flowAt(field, world.map, x, z, dir)) {
      wx = dir.x;
      wz = dir.z;
    }
  }
  const pull = keep ? keepPull(reach, keep) : gap <= ARRIVE ? 0 : Math.min(1, gap / 0.5);
  crowding(state, i, spacingOf(def));
  let vx = wx * pull + dir.x * SEPARATION;
  let vz = wz * pull + dir.z * SEPARATION;
  const len = Math.sqrt(vx * vx + vz * vz);
  if (len > 1) {
    vx /= len;
    vz /= len;
  }
  const speed = def.speed * hasteOf(t, i, world.step);
  t.vx[i] = vx * speed;
  t.vz[i] = vz * speed;
  // A body keeping its distance watches its goal; any other faces the way it moves.
  if (keep) t.facing[i] = datan2(gx, gz);
  else if (len > 1e-6) t.facing[i] = datan2(vx, vz);
}

/**
 * Starts the attack `spec` of body `i` (moving it by `motion`) at what it aims for, standing and facing it; a charge,
 * a leap or a scream rests only its warning (its cooldown runs on `nextSpecial`, from the strike).
 */
function begin(
  world: World,
  t: HollowTable,
  i: number,
  spec: AttackSpec,
  motion: number,
  aim: number,
  gx: number,
  gz: number,
): AttackState {
  const special = motion === MOTION.charge || motion === MOTION.leap || motion === MOTION.scream;
  const started = startAttack(world, special ? { ...spec, rest: 0 } : spec);
  t.attack[i] = started.id;
  t.motion[i] = motion;
  if (special) t.nextSpecial[i] = started.strikeAt;
  t.aim[i] = aim;
  t.facing[i] = datan2(gx, gz);
  t.vx[i] = 0;
  t.vz[i] = 0;
  return started;
}
