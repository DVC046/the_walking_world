// The Guardian's Mark (docs/game/03-wayfarer.md#skills, docs/game/14-controls.md#rules): a place within the skill's
// `range` the colossus answers. Auto-aim (a tap: no aim in the frame) takes the largest group of Hollow in range, a group
// with an elite or a breaker winning ties, then the nearest; nothing in range, `MARK_AHEAD` m ahead. An aimed mark (the
// frame's aim offset, held to the range) snaps to the best group whose centre lies within `MARK_SNAP` m of it. A group is
// the Hollow within the answer's radius of one Hollow (the colossus's mark-triggered support, so it counts what the blow
// would hit), and the mark lands on that Hollow. The colossus answers after `response.inWake` steps inside the Wake,
// `response.outside` beyond it, and only while the Wayfarer is within `reach` of its body; the cooldown is ×`nearCooldown`
// inside the Wake. The answer itself (Groundbreaker, its energy) is the colossus's (M1.A5): it reads the state's mark.
import { dcos, dsin } from '@ww/shared';
import { frameAim, type InputFrame } from '../../input';
import { emit, type World } from '../../world';
import { type SkillsState, startCooldown } from './state';
import type { SkillTargets } from './targets';

/** With nothing in range, a tap marks this far ahead of the Wayfarer, in m. */
export const MARK_AHEAD = 4;
/** An aimed mark snaps to a group whose centre lies this near, in m. */
export const MARK_SNAP = 1.5;
/** A group's radius when the colossus has no mark-triggered support with a radius, in m. */
export const MARK_GROUP_RADIUS = 3;

/** The radius the colossus answers a mark with: its first support triggered by a mark that has one. */
export function markGroupRadius(world: World): number {
  for (const id of world.colossusDef.supports) {
    const s = Object.hasOwn(world.content.supports, id) ? world.content.supports[id] : undefined;
    if (s?.trigger.kind === 'mark' && 'radius' in s.action) return s.action.radius;
  }
  return MARK_GROUP_RADIUS;
}

const dist2 = (ax: number, az: number, bx: number, bz: number) => (ax - bx) ** 2 + (az - bz) ** 2;

/** Whether the Wayfarer stands inside the colossus's Wake (its `wake.radius` round its body). */
export function inWake(world: World): boolean {
  const w = world.wayfarer;
  const c = world.colossus;
  return dist2(w.x, w.z, c.x, c.z) <= world.colossusDef.wake.radius ** 2;
}

/** Whether the colossus can answer a mark now: the Wayfarer within the skill's `reach` of its body (the button shows it). */
export function markInReach(world: World, state: SkillsState): boolean {
  const w = world.wayfarer;
  const c = world.colossus;
  return dist2(w.x, w.z, c.x, c.z) <= state.mark.action.reach ** 2;
}

/** A group: the Hollow it is centred on, how many it holds and whether an elite or a breaker is among them. */
interface Group {
  readonly centre: number;
  readonly count: number;
  readonly priority: number;
}

function groupAt(targets: SkillTargets, centre: number, radius: number): Group {
  const cx = targets.x[centre] ?? 0;
  const cz = targets.z[centre] ?? 0;
  let count = 0;
  let priority = 0;
  for (let i = 0; i < targets.count; i++) {
    if (!((targets.health[i] ?? 0) > 0)) continue;
    if (dist2(targets.x[i] ?? 0, targets.z[i] ?? 0, cx, cz) > radius * radius) continue;
    count++;
    priority = Math.max(priority, targets.priority?.[i] ?? 0);
  }
  return { centre, count, priority };
}

/**
 * The best group centred on a Hollow within `within` m of (x, z): the most Hollow, then an elite's or a breaker's, then
 * the centre nearest (x, z), then the lowest index. −1 when no Hollow stands there.
 */
export function bestGroup(
  targets: SkillTargets,
  x: number,
  z: number,
  within: number,
  radius: number,
): number {
  let best: Group | undefined;
  let bestD = 0;
  for (let i = 0; i < targets.count; i++) {
    if (!((targets.health[i] ?? 0) > 0)) continue;
    const d = dist2(targets.x[i] ?? 0, targets.z[i] ?? 0, x, z);
    if (d > within * within) continue;
    const g = groupAt(targets, i, radius);
    const better =
      best === undefined ||
      g.count > best.count ||
      (g.count === best.count && (g.priority > best.priority || (g.priority === best.priority && d < bestD)));
    if (better) {
      best = g;
      bestD = d;
    }
  }
  return best === undefined ? -1 : best.centre;
}

/** Where a mark lands for this frame, and the Hollow it centres on (−1: a place, no Hollow). */
export function aimMark(
  world: World,
  state: SkillsState,
  frame: InputFrame,
  targets: SkillTargets,
): { x: number; z: number; centre: number } {
  const w = world.wayfarer;
  const range = state.mark.action.range;
  const radius = markGroupRadius(world);
  if (frame.ax === 0 && frame.ay === 0) {
    const centre = bestGroup(targets, w.x, w.z, range, radius);
    if (centre >= 0) return { x: targets.x[centre] ?? w.x, z: targets.z[centre] ?? w.z, centre };
    const ahead = Math.min(MARK_AHEAD, range);
    return { x: w.x + dsin(w.facing) * ahead, z: w.z + dcos(w.facing) * ahead, centre: -1 };
  }
  const aim = frameAim(frame);
  const len = Math.sqrt(aim.x * aim.x + aim.z * aim.z);
  const k = len > range ? range / len : 1;
  const ax = w.x + aim.x * k;
  const az = w.z + aim.z * k;
  const centre = bestGroup(targets, ax, az, MARK_SNAP, radius);
  // A snapped mark still lies within range of the Wayfarer.
  if (centre >= 0 && dist2(targets.x[centre] ?? 0, targets.z[centre] ?? 0, w.x, w.z) <= range * range)
    return { x: targets.x[centre] ?? ax, z: targets.z[centre] ?? az, centre };
  return { x: ax, z: az, centre: -1 };
}

/** Places the mark: the state keeps it for the colossus, the cooldown starts, `mark_placed`. False out of reach. */
export function placeMark(
  world: World,
  state: SkillsState,
  frame: InputFrame,
  targets: SkillTargets,
): boolean {
  if (!markInReach(world, state)) return false;
  const action = state.mark.action;
  const near = inWake(world);
  const { x, z, centre } = aimMark(world, state, frame, targets);
  const response = near ? action.response.inWake : action.response.outside;
  state.markX = x;
  state.markZ = z;
  state.markAt = world.step;
  state.answerAt = world.step + response;
  startCooldown(state, 'mark', state.mark.cooldown * (near ? action.nearCooldown : 1));
  emit(world, 'mark_placed', x, z, { subject: centre, amount: response, ref: state.mark.id });
  return true;
}
