// The lessons' signals (docs/systems/lessons.md#signals): each a primitive the rules read from the world as it stands
// and this step's events: roles, kinds, triggers and bands, never a content id (ADR 0013).
import { resonatorBar } from '@ww/shared/rules/offer';
import type { LessonPlace, LessonWhen } from '@ww/shared/schemas';
import { inShape } from '../attack/shape';
import { fragmentsTaken } from '../pickups/state';
import type { World } from '../world';

/** The Wayfarer is `moving` above this speed, in m/s. */
export const MOVING_SPEED = 1;
/** A warning this near the Wayfarer (m from its shape) holds a lesson back: none shows while one stands. */
export const WARNING_NEAR = 10;

/** Whether the signal holds now (a state) or happened this step (an event). */
export function signalled(world: World, when: LessonWhen): boolean {
  const w = world.wayfarer;
  switch (when.signal) {
    case 'start':
      return true;
    case 'moving':
      return w.vx * w.vx + w.vz * w.vz > MOVING_SPEED * MOVING_SPEED;
    case 'hollow_near':
      return nearestHollow(world, when.amount ?? 0) >= 0;
    case 'site_near':
      return nearestSite(world, when.amount ?? 0) >= 0;
    case 'quiet': {
      const e = world.encounter;
      return e.def !== null && e.def.phases[e.phase]?.kind === 'quiet';
    }
    case 'outside':
      return world.wake.band !== 'wake';
    case 'resonator': {
      const bar = resonatorBar(fragmentsTaken(world.pickups));
      return bar.size > 0 && bar.into >= (when.amount ?? 1) * bar.size;
    }
    case 'blade_hit':
      return world.events.some(
        (e) => e.type === 'swung' && e.ref === world.weapon.def.id && (e.subject ?? 0) > 0,
      );
    case 'dashed':
    case 'burst': {
      const kind = when.signal === 'dashed' ? 'dash' : 'burst';
      return world.events.some(
        (e) =>
          e.type === 'skill_used' &&
          e.ref !== undefined &&
          Object.hasOwn(world.content.skills, e.ref) &&
          world.content.skills[e.ref]?.action.kind === kind,
      );
    }
    case 'marked':
      return world.events.some((e) => e.type === 'mark_placed');
    case 'answered':
      return world.events.some(
        (e) => e.type === 'support_fired' && world.supports[e.subject ?? -1]?.def.trigger.kind === 'mark',
      );
    case 'left_wake':
      return world.events.some((e) => e.type === 'wake_left');
    case 'recalled':
      return world.events.some((e) => e.type === 'recalled');
    case 'site_found':
      return world.events.some((e) => e.type === 'site_found');
    case 'resonator_full':
      return world.events.some((e) => e.type === 'resonator_full');
  }
}

/** Whether an attack is warning within `WARNING_NEAR` of the Wayfarer now (every attack is the Hollow's). */
export function warningNear(world: World): boolean {
  const w = world.wayfarer;
  return world.attacks.some((a) => !a.struck && inShape(a.shape, w.x, w.z, WARNING_NEAR));
}

/** The slot of the living Hollow nearest the Wayfarer within `range` m; −1: none. */
export function nearestHollow(world: World, range: number): number {
  const t = world.hollow.table;
  const w = world.wayfarer;
  let best = range * range;
  let found = -1;
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1) continue;
    const d = ((t.x[i] ?? 0) - w.x) ** 2 + ((t.z[i] ?? 0) - w.z) ** 2;
    if (d <= best) {
      best = d;
      found = i;
    }
  }
  return found;
}

/** The index in `world.sites.list` of the site not yet found nearest the Wayfarer within `range` m; −1: none. */
export function nearestSite(world: World, range: number): number {
  const w = world.wayfarer;
  let best = range * range;
  let found = -1;
  world.sites.list.forEach((s, i) => {
    if (s.found) return;
    const d = (s.site.at.x - w.x) ** 2 + (s.site.at.z - w.z) ** 2;
    if (d <= best) {
      best = d;
      found = i;
    }
  });
  return found;
}

/** Where an arrow to `place` points now, or null when there is none (no Hollow, no mark yet, every site found). */
export function placeOf(world: World, place: LessonPlace): { x: number; z: number } | null {
  switch (place) {
    case 'colossus':
      return { x: world.colossus.x, z: world.colossus.z };
    case 'hollow': {
      const i = nearestHollow(world, Number.POSITIVE_INFINITY);
      const t = world.hollow.table;
      return i < 0 ? null : { x: t.x[i] ?? 0, z: t.z[i] ?? 0 };
    }
    case 'mark': {
      const s = world.skills;
      return s.markAt < 0 ? null : { x: s.markX, z: s.markZ };
    }
    case 'site': {
      const site = world.sites.list[nearestSite(world, Number.POSITIVE_INFINITY)];
      return site ? { x: site.site.at.x, z: site.site.at.z } : null;
    }
  }
}
