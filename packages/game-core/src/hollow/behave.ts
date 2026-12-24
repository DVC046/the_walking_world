// The Hollow's system (docs/systems/hollow.md#the-step, docs/game/08-enemies.md): the fallen leave the table
// (`hollow_died`); each body picks what it goes for, its behaviour sets its velocity (the movement system moves it),
// and a body in reach starts its charge or its bite. Rules read roles, kinds and behaviours from the data, never an id
// (ADR 0013).
import { datan2 } from '@ww/shared';
import type { Attack, Enemy } from '@ww/shared/schemas';
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { planAttack } from '../attack/plan';
import { cancelAttacksOf, findAttack, startAttack } from '../attack/system';
import { emit, type World } from '../world';
import { aimFlow, createFlowField, type FlowField, flowAt, seesStraight } from './flow';
import { bucketRange, fillSpatialHash } from './grid';
import type { HollowState } from './state';
import { AIM, defOf, type HollowTable, LOOK_AGAIN, removeHollow, widestOf } from './table';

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
/** A bite starts when its target is within this share of its lunge and reach. */
const BITE_START = 0.9;
/** A charge starts when its target is within this share of its length, seen straight. */
export const CHARGE_START = 0.9;
/** A pursuer turns on a Wayfarer who stands in its way: nearer than the legs and within 45° of them (cos² 45°). */
const BLOCK_COS2 = 0.5;

type Bite = Extract<Attack, { kind: 'bite' }>;
type Charge = Extract<Attack, { kind: 'charge' }>;

/** What a body goes for: a point and the radius round it it stops at. */
interface Goal {
  x: number;
  z: number;
  radius: number;
}

const goal: Goal = { x: 0, z: 0, radius: 0 };
const dir = { x: 0, z: 0 };
const range = { c0: 0, c1: 0, r0: 0, r1: 0 };

/** The first behaviour the rules know for now (swarm, chase); any other is chased until its card. */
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
  const c = world.colossus;
  if (w.health <= 0) return AIM.colossus;
  const wx = w.x - c.x;
  const wz = w.z - c.z;
  const wake = world.colossusDef.wake.radius;
  const allowed = !def.targets.outsideWakeOnly || wx * wx + wz * wz > wake * wake;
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

/** The point body `i` goes for: the Wayfarer; on the colossus the nearest foot for its legs, else under its body. */
function goalOf(world: World, t: HollowTable, i: number, aim: number, def: Enemy, out: Goal): void {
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

function fieldFor(state: HollowState, world: World, aim: number): FlowField {
  if (aim === AIM.wayfarer) {
    state.toWayfarer ??= createFlowField(world.map);
    return state.toWayfarer;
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
    for (let col = range.c0; col <= range.c1; col++)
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
  fillSpatialHash(state.hash, t);

  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1) continue;
    const def = defOf(t, i);
    const x = t.x[i] ?? 0;
    const z = t.z[i] ?? 0;
    const r = t.radius[i] ?? 0;

    // A stun holds it where it stands (a shove under way still carries it).
    if (world.step <= (t.stunUntil[i] ?? -1)) {
      t.vx[i] = 0;
      t.vz[i] = 0;
      continue;
    }

    // An attack under way holds it; a bite lunges along its line in the last steps of its warning, a charge runs its
    // line at its speed in the last steps it needs to reach the end.
    const id = t.attack[i] ?? -1;
    const running = id >= 0 ? findAttack(world, id) : undefined;
    if (id >= 0 && running === undefined) {
      t.attack[i] = -1;
      t.charging[i] = 0;
    }
    if (running && world.step < running.strikeAt) {
      const bite = biteOf(def);
      const charge = chargeOf(def);
      const s = running.shape;
      const left = running.strikeAt - world.step;
      if (
        charge &&
        t.charging[i] === 1 &&
        s.kind === 'line' &&
        left <= chargeRunSteps(charge, running.strikeAt - running.warned)
      ) {
        t.vx[i] = s.dx * charge.speed;
        t.vz[i] = s.dz * charge.speed;
      } else if (bite && t.charging[i] === 0 && s.kind === 'line' && left <= LUNGE_STEPS) {
        const v = (bite.lunge / LUNGE_STEPS) * STEPS_PER_SECOND;
        t.vx[i] = s.dx * v;
        t.vz[i] = s.dz * v;
      } else {
        t.vx[i] = 0;
        t.vz[i] = 0;
      }
      continue;
    }

    const aim = aimOf(world, t, i, def);
    goalOf(world, t, i, aim, def, goal);
    const gx = goal.x - x;
    const gz = goal.z - z;
    const apart = Math.sqrt(gx * gx + gz * gz);
    const gap = apart - r - goal.radius;

    // The charge: when nothing of its own runs, its charge has rested and the target is within its line, seen straight.
    const charge = chargeOf(def);
    const reach = apart - (aim === AIM.wayfarer ? 0 : goal.radius);
    if (
      charge &&
      !running &&
      world.step >= (t.nextCharge[i] ?? 0) &&
      reach <= charge.length * CHARGE_START &&
      seesStraight(world.map, x, z, goal.x, goal.z, r)
    ) {
      // Its rest is the warning's; the charge's own cooldown runs on `nextCharge`, so the bites go on meanwhile.
      const spec = planAttack(charge, x, z, goal.x, goal.z, i, def.id);
      const started = startAttack(world, { ...spec, rest: 0 });
      t.attack[i] = started.id;
      t.charging[i] = 1;
      t.nextCharge[i] = started.strikeAt + charge.cooldown;
      t.aim[i] = aim;
      t.facing[i] = datan2(gx, gz);
      t.vx[i] = 0;
      t.vz[i] = 0;
      continue;
    }

    // The bite: when nothing of its own runs and the target is in reach.
    const bite = biteOf(def);
    if (
      bite &&
      !running &&
      apart - (aim === AIM.wayfarer ? 0 : goal.radius) <= (bite.lunge + bite.reach) * BITE_START
    ) {
      const live = aim === AIM.colossus ? def.targets.zone : undefined;
      const spec = planAttack(bite, x, z, goal.x, goal.z, i, def.id);
      const started = startAttack(world, live && live !== 'legs' ? { ...spec, zone: live } : spec);
      t.attack[i] = started.id;
      t.charging[i] = 0;
      t.aim[i] = aim;
      t.facing[i] = datan2(gx, gz);
      t.vx[i] = 0;
      t.vz[i] = 0;
      continue;
    }

    // The way: straight when it sees the goal, else down the flow field, else straight.
    let wx = apart > 0 ? gx / apart : 0;
    let wz = apart > 0 ? gz / apart : 0;
    if (t.aim[i] !== aim || t.sees[i] === LOOK_AGAIN || ((t.serial[i] ?? 0) + world.step) % LOOK_EVERY === 0)
      t.sees[i] = gap <= NEAR || seesStraight(world.map, x, z, goal.x, goal.z, r) ? 1 : 0;
    t.aim[i] = aim;
    if (gap > NEAR && t.sees[i] === 0) {
      const field = fieldFor(state, world, aim);
      aimFlow(
        field,
        world.map,
        aim === AIM.wayfarer ? goal.x : world.colossus.x,
        aim === AIM.wayfarer ? goal.z : world.colossus.z,
      );
      if (flowAt(field, world.map, x, z, dir)) {
        wx = dir.x;
        wz = dir.z;
      }
    }
    const pull = gap <= ARRIVE ? 0 : Math.min(1, gap / 0.5);
    crowding(state, i, spacingOf(def));
    let vx = wx * pull + dir.x * SEPARATION;
    let vz = wz * pull + dir.z * SEPARATION;
    const len = Math.sqrt(vx * vx + vz * vz);
    if (len > 1) {
      vx /= len;
      vz /= len;
    }
    t.vx[i] = vx * def.speed;
    t.vz[i] = vz * def.speed;
    if (len > 1e-6) t.facing[i] = datan2(vx, vz);
  }
}
