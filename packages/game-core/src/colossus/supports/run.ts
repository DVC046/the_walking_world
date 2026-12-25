// The supports' part of a step (docs/game/04-colossus.md#supports, docs/systems/colossus.md#supports), after the
// colossus's walk: each support is a machine, idle → wind-up (`support_charged`, its shape fixed and shown) → strike
// (`support_fired`) → rest. A wind-up is paid for in core energy when it starts; a stagger, or the zone it needs
// breaking, cancels it. Triggers come from the data's kinds (ADR 0013):
// - `mark`: the Guardian's Mark placed this step. The first mark-triggered support starts at once and strikes at the
//   mark's `answerAt` (never sooner than its own wind-up); when it cannot (no energy, its zone broken, a stagger, busy),
//   or when no support answers marks, the mark fails (`support_failed`) and half its rest comes back.
// - `zone_attacked`: at least `count` Hollow at that zone (`attackersAt`); it strikes the side with the most of them.
// - `crowd`: at least `count` Hollow within `radius` of its centre.
// - `wayfarer_low`: the Wayfarer in the Wake below `below` of its health (`wayfarerLow`); the Resonance Pulse's wave
//   round the centre heals it (pulse.ts, which also winds it up for a fallen Wayfarer's lift).
import { dcos, dsin } from '@ww/shared';
import type { Support } from '@ww/shared/schemas';
import { circle, line, type Shape } from '../../attack/shape';
import { AIM, defOf } from '../../hollow/table';
import { refundCooldown } from '../../wayfarer/skills/state';
import { emit, type World } from '../../world';
import { forbids } from '../combat/state';
import { strikeBlow } from '../combat/strike';
import { healInPulse, wayfarerLow } from './pulse';
import type { SupportState } from './state';

/** A body this near a zone (a foot's edge for the legs, the body's reach for the rest) attacks it, in m. */
export const ZONE_REACH = 1.5;
/** The share of the mark's rest a failed answer gives back (03-wayfarer.md#skills). */
export const MARK_REFUND = 0.5;

/** Hollow counted on each side of the colossus's body: left (−x in its frame) and right. */
export interface Sides {
  left: number;
  right: number;
}

const sides: Sides = { left: 0, right: 0 };

/** Where (x, z) lies across the colossus's body: negative left, positive right, in m. */
function lateral(world: World, x: number, z: number): number {
  const c = world.colossus;
  return (x - c.x) * dcos(c.heading) - (z - c.z) * dsin(c.heading);
}

/** How far the body reaches from its centre: its farthest foot's edge, in m. */
function bodyReach(world: World): number {
  let r = 0;
  for (const f of world.colossusDef.feet) r = Math.max(r, Math.sqrt(f.x * f.x + f.z * f.z) + f.radius);
  return r;
}

/** The Hollow going for `zone` and at it: within `ZONE_REACH` of a foot's edge for the legs, of the body's reach else. */
export function attackersAt(world: World, zone: string, out: Sides = sides): Sides {
  const t = world.hollow.table;
  const c = world.colossus;
  const feet = world.colossusDef.feet;
  const reach = bodyReach(world) + ZONE_REACH;
  out.left = 0;
  out.right = 0;
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1 || !((t.health[i] ?? 0) > 0) || t.aim[i] !== AIM.colossus) continue;
    if ((defOf(t, i).targets.zone ?? 'legs') !== zone) continue;
    const x = t.x[i] ?? 0;
    const z = t.z[i] ?? 0;
    const r = t.radius[i] ?? 0;
    let at = false;
    if (zone === 'legs') {
      c.feet.forEach((f, k) => {
        const gap = Math.sqrt((f.x - x) ** 2 + (f.z - z) ** 2) - (feet[k]?.radius ?? 0) - r;
        if (gap <= ZONE_REACH) at = true;
      });
    } else at = Math.sqrt((c.x - x) ** 2 + (c.z - z) ** 2) - r <= reach;
    if (!at) continue;
    if (lateral(world, x, z) < 0) out.left++;
    else out.right++;
  }
  return out;
}

/** The Hollow within `radius` of the colossus's centre, by side. */
export function crowdAround(world: World, radius: number, out: Sides = sides): Sides {
  const t = world.hollow.table;
  const c = world.colossus;
  out.left = 0;
  out.right = 0;
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1 || !((t.health[i] ?? 0) > 0)) continue;
    const x = t.x[i] ?? 0;
    const z = t.z[i] ?? 0;
    if ((c.x - x) ** 2 + (c.z - z) ** 2 > radius * radius) continue;
    if (lateral(world, x, z) < 0) out.left++;
    else out.right++;
  }
  return out;
}

/** Whether it may start now: idle, rested, its action allowed, the energy there. */
function ready(world: World, s: SupportState): boolean {
  return (
    s.windup === 0 &&
    s.cooldown === 0 &&
    !forbids(world, s.def.action.kind) &&
    world.colossus.energy >= s.def.energy
  );
}

/**
 * Its shape and shove: a slam a circle at (x, z); a sweep a strip of its `length` along the body on one side (`side`
 * −1 left, 1 right), its inner edge on the feet's mean line, shoving outward.
 */
function aimSupport(world: World, s: SupportState, x: number, z: number, side: number): void {
  const a = s.def.action;
  s.pushX = 0;
  s.pushZ = 0;
  if (a.kind === 'sweep') {
    const c = world.colossus;
    const fx = dsin(c.heading);
    const fz = dcos(c.heading);
    const rx = side * dcos(c.heading);
    const rz = side * -dsin(c.heading);
    const feet = world.colossusDef.feet;
    let mean = 0;
    for (const f of feet) mean += Math.abs(f.x);
    const off = mean / feet.length + a.width / 2;
    const sx = c.x + rx * off - (fx * a.length) / 2;
    const sz = c.z + rz * off - (fz * a.length) / 2;
    s.shape = line(sx, sz, sx + fx, sz + fz, a.length, a.width);
    s.pushX = rx;
    s.pushZ = rz;
  } else s.shape = circle(x, z, 'radius' in a ? a.radius : 0);
}

/** Starts its wind-up: the energy, the shape, `support_charged` (`amount` the steps to the strike). */
function start(world: World, s: SupportState, index: number, steps: number): void {
  world.colossus.energy -= s.def.energy;
  s.windup = steps;
  const shape = s.shape as Shape;
  emit(world, 'support_charged', shape.x, shape.z, { subject: index, amount: steps, ref: s.def.id, shape });
}

/** The mark failed: half its rest back, `support_failed` at the mark (`subject` the support, −1 for none). */
function failMark(world: World, index: number, ref?: string): void {
  const k = world.skills;
  refundCooldown(k, 'mark', MARK_REFUND);
  emit(world, 'support_failed', k.markX, k.markZ, { subject: index, ...(ref === undefined ? {} : { ref }) });
}

function stop(world: World, s: SupportState, index: number): void {
  s.windup = 0;
  s.shape = null;
  if (s.mark >= 0) failMark(world, index, s.def.id);
  s.mark = -1;
}

function fire(world: World, s: SupportState, index: number): void {
  const a = s.def.action;
  const shape = s.shape as Shape;
  const hits = strikeBlow(world, {
    shape,
    damage: a.damage,
    knockback: 'knockback' in a ? a.knockback : 0,
    pushX: s.pushX,
    pushZ: s.pushZ,
    stun: a.kind === 'slam' ? a.stun : 0,
    interrupts: a.kind === 'slam' && a.interrupts,
    sparesWayfarer: a.kind === 'pulse',
    ref: s.def.id,
  });
  if (a.kind === 'pulse') healInPulse(world, shape, a.heal);
  emit(world, 'support_fired', shape.x, shape.z, { subject: index, amount: hits, ref: s.def.id, shape });
  s.cooldown = s.def.cooldown;
  s.fired++;
  s.shape = null;
  s.mark = -1;
}

/** The Guardian's Mark placed this step: the first mark-triggered support takes it, or it fails. */
function answerMark(world: World): void {
  const k = world.skills;
  const index = world.supports.findIndex((s) => s.def.trigger.kind === 'mark');
  const s = world.supports[index];
  if (!s) {
    failMark(world, -1);
    return;
  }
  if (!ready(world, s)) {
    failMark(world, index, s.def.id);
    return;
  }
  const side = lateral(world, k.markX, k.markZ) < 0 ? -1 : 1;
  aimSupport(world, s, k.markX, k.markZ, side);
  s.mark = k.markAt;
  start(world, s, index, Math.max(s.def.windup, k.answerAt - world.step));
}

/** Whether an automatic trigger holds now; `sides` then counts the Hollow that set it off. */
function triggered(world: World, def: Support): boolean {
  const t = def.trigger;
  if (t.kind === 'zone_attacked') {
    const n = attackersAt(world, t.zone);
    return n.left + n.right >= t.count;
  }
  if (t.kind === 'crowd') {
    const n = crowdAround(world, t.radius);
    return n.left + n.right >= t.count;
  }
  if (t.kind === 'wayfarer_low') return wayfarerLow(world, t.below);
  return false;
}

export function runSupports(world: World): void {
  const list = world.supports;
  list.forEach((s, i) => {
    if (s.cooldown > 0) s.cooldown--;
    if (s.windup === 0) return;
    if (forbids(world, s.def.action.kind)) stop(world, s, i);
    else if (--s.windup === 0) fire(world, s, i);
  });
  if (world.skills.markAt === world.step) answerMark(world);
  list.forEach((s, i) => {
    if (s.def.trigger.kind === 'mark' || !ready(world, s) || !triggered(world, s.def)) return;
    const c = world.colossus;
    aimSupport(world, s, c.x, c.z, sides.right > sides.left ? 1 : -1);
    start(world, s, i, s.def.windup);
  });
}
