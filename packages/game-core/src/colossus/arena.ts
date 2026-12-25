// A boss's arena (docs/systems/journey.md#the-boss): on a map whose encounter has a boss phase, the colossus walks no
// farther than the middle of the map's `arena` slot (the first), standing there on a footfall (all four feet down)
// until the encounter's last boss has fallen; then it walks on to the gate, and the map ends there as any other. While
// it stands held the encounter's clock runs as if it walked (the adds' waves keep their time). A map without such a
// slot, or an encounter without a boss phase, has no arena. Fixed by the map and its script: not hashed.
import { type Encounter, MODULE_SIZE } from '@ww/shared/schemas';
import { bossBeaten } from '../encounter/director';
import type { SimMap, World } from '../world';
import { gaitOf } from './gait';
import { distanceAtZ, SHORT } from './obstacle';
import { type Path, type Pose, poseAt } from './path';

export interface ArenaState {
  /** Where the colossus stands while the boss lives, along its path in m; −1: no arena on this map. */
  readonly stopAt: number;
  /** Where it stands (the client's frame for the fight). */
  readonly x: number;
  readonly z: number;
}

const pose: Pose = { x: 0, z: 0, heading: 0 };

/** The arena of a map: its arena slot (the first), its encounter's boss phase, the colossus's way and gait. */
export function createArena(
  map: SimMap,
  path: Path,
  encounter: Encounter | null,
  gait: Parameters<typeof gaitOf>[0],
): ArenaState {
  const none: ArenaState = { stopAt: -1, x: 0, z: 0 };
  const slot = map.slots?.find((s) => s.role === 'arena');
  if (!slot || !encounter?.phases.some((p) => p.kind === 'boss')) return none;
  const middle = distanceAtZ(path, slot.z + MODULE_SIZE / 2);
  // Footfalls land at (j + ½) swings along the way (gait.ts): stand on the last one short of the middle.
  const swing = gaitOf(gait).swing;
  const j = Math.floor(middle / swing - 0.5);
  const stopAt = (j + 0.5) * swing - SHORT;
  if (j < 0 || stopAt >= path.length) return none;
  poseAt(path, stopAt, pose);
  return { stopAt, x: pose.x, z: pose.z };
}

/** Whether the arena holds the colossus: the map has one and its boss has not yet fallen. */
export function arenaHolds(world: World): boolean {
  return world.arena.stopAt >= 0 && !bossBeaten(world);
}

/** Whether it stands at its arena's stand, held or just released and not yet stepped on (its feet stay down). */
export function standsAtArena(world: World, distance: number): boolean {
  return world.arena.stopAt >= 0 && distance === world.arena.stopAt;
}

/** Whether it stands held at its arena this step: the encounter's clock runs as if it walked. */
export function heldAtArena(world: World): boolean {
  return standsAtArena(world, world.colossus.distance) && arenaHolds(world);
}
