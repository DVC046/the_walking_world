// The siege's obstacle (docs/game/10-journey.md#the-siege, docs/systems/journey.md#the-siege): fallen rocks across the
// route at the middle of the map's `obstacle` slot. The colossus brakes to a stand `STAND_OFF` short of them, on a
// footfall (all four feet down), opens the encounter's objective and works: a strike every `every` steps of work (none
// in a stagger), and the last of its `strikes` breaks them; the objective is met and it walks on. A map without such a
// slot, or an encounter without an `obstacle`, has no siege. The walk asks `stopAhead` how far it may go.
import { type Encounter, MODULE_SIZE } from '@ww/shared/schemas';
import { meetObjective, openObjective } from '../encounter/director';
import type { Hasher } from '../hash';
import { emit, type SimMap, type World } from '../world';
import { arenaHolds } from './arena';
import { isStaggered } from './combat/state';
import { gaitOf } from './gait';
import { type Path, type Pose, poseAt } from './path';

/** How far short of the rocks the colossus's centre stands, along its way, in m: its fore feet clear, its fists reach. */
export const STAND_OFF = 6;
/** It brakes no slower than this, in m/s, so it reaches its stand. */
export const CRAWL = 0.05;
/** Short of the footfall it stands on, in m: that foot is still in the air there and the stand sets it down. */
export const SHORT = 1e-4;

/** No siege ahead or under way (none on the map, or broken through). */
export const SIEGE_NONE = 0;
/** The obstacle lies ahead: the colossus walks no farther than its stand. */
export const SIEGE_AHEAD = 1;
/** It stands at the obstacle and strikes it. */
export const SIEGE_WORKING = 2;
/** Broken through: it walks on. */
export const SIEGE_BROKEN = 3;

export interface SiegeState {
  /** Where the colossus stands to work, along its path in m; −1: no siege on this map. */
  readonly stopAt: number;
  /** Where the rocks lie: the route at the obstacle slot's middle (the client's prop and the HUD's bar). */
  readonly x: number;
  readonly z: number;
  /** Steps of work between strikes, and the strikes that break the rocks (the encounter's `obstacle`). */
  readonly every: number;
  readonly strikes: number;
  /** `SIEGE_*`. */
  stage: number;
  /** Strikes landed. */
  struck: number;
  /** Steps worked since the last strike. */
  work: number;
}

const pose: Pose = { x: 0, z: 0, heading: 0 };

/** The distance along `path` where it first comes level with `z` (bisection: the way runs south to north). */
export function distanceAtZ(path: Path, z: number): number {
  let lo = 0;
  let hi = path.length;
  for (let k = 0; k < 48; k++) {
    const mid = (lo + hi) / 2;
    if (poseAt(path, mid, pose).z < z) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** The siege of a map: its obstacle slot (the first), its encounter's `obstacle`, the colossus's way and gait. */
export function createSiege(
  map: SimMap,
  path: Path,
  encounter: Encounter | null,
  gait: Parameters<typeof gaitOf>[0],
): SiegeState {
  const none: SiegeState = {
    stopAt: -1,
    x: 0,
    z: 0,
    every: 0,
    strikes: 0,
    stage: SIEGE_NONE,
    struck: 0,
    work: 0,
  };
  const obstacle = encounter?.obstacle;
  const slot = map.slots?.find((s) => s.role === 'obstacle');
  if (!obstacle || !slot) return none;
  const rocks = distanceAtZ(path, slot.z + MODULE_SIZE / 2);
  poseAt(path, rocks, pose);
  // Footfalls land at (j + ½) swings along the way (gait.ts): stand on the last one short of the stand-off.
  const swing = gaitOf(gait).swing;
  const j = Math.floor((rocks - STAND_OFF) / swing - 0.5);
  const stopAt = (j + 0.5) * swing - SHORT;
  if (j < 0 || stopAt >= path.length) return none;
  return {
    ...none,
    stopAt,
    x: pose.x,
    z: pose.z,
    every: obstacle.every,
    strikes: obstacle.strikes,
    stage: SIEGE_AHEAD,
  };
}

export function hashSiege(h: Hasher, s: SiegeState): void {
  h.f64(s.stopAt).int(s.stage).int(s.struck).int(s.work);
}

/**
 * How far along its path the colossus may walk: its stand while the obstacle lies ahead, its arena's while the boss
 * lives (`arena.ts`), else the path's end.
 */
export function stopAhead(world: World): number {
  const s = world.siege;
  if (s.stage === SIEGE_AHEAD) return s.stopAt;
  return arenaHolds(world) ? world.arena.stopAt : world.colossusPath.length;
}

/** Whether the colossus stands at the obstacle, or has just broken it and not yet stepped on (its feet stay down). */
export function standsAtObstacle(world: World, distance: number): boolean {
  const s = world.siege;
  return s.stopAt >= 0 && s.stage !== SIEGE_AHEAD && distance <= s.stopAt;
}

/** Whether it works at the obstacle this step (not in a stagger): the encounter's clock runs as if it walked. */
export function besieging(world: World): boolean {
  return world.siege.stage === SIEGE_WORKING && !isStaggered(world);
}

/** It has come to its stand: the siege begins (`siege_began` at the rocks, `amount` the strikes), the objective opens. */
export function reachObstacle(world: World): void {
  const s = world.siege;
  if (s.stage !== SIEGE_AHEAD || world.colossus.distance < s.stopAt) return;
  s.stage = SIEGE_WORKING;
  world.colossus.speed = 0;
  openObjective(world);
  emit(world, 'siege_began', s.x, s.z, { amount: s.strikes });
}

/**
 * A step of work at the obstacle (none in a stagger): each `every` steps a strike (`obstacle_struck` at the rocks,
 * `amount` the strikes landed); the last breaks it, meets the objective, and the colossus walks on from the next step.
 */
export function workObstacle(world: World): void {
  const s = world.siege;
  if (!besieging(world)) return;
  s.work++;
  if (s.work < s.every) return;
  s.work = 0;
  s.struck++;
  emit(world, 'obstacle_struck', s.x, s.z, { amount: s.struck });
  if (s.struck < s.strikes) return;
  s.stage = SIEGE_BROKEN;
  meetObjective(world);
}

/** The work done, 0 to 1 (the HUD's bar): strikes landed and the swing toward the next. */
export function siegeProgress(s: SiegeState): number {
  if (s.stage === SIEGE_BROKEN) return 1;
  if (s.strikes <= 0) return 0;
  return Math.min(1, (s.struck + s.work / s.every) / s.strikes);
}
