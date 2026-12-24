// The recall (docs/systems/exploration.md#the-recall, docs/game/05-exploration.md#the-way-back): outside the Wake, holding
// `recall` for `RECALL_HOLD` steps pulls the Wayfarer back to a free place beside the colossus, on its side away from
// the Hollow. A hit restarts the hold, letting go loses it; after a recall it rests `RECALL_COOLDOWN` steps, except
// beyond the lost band, where it never makes the Wayfarer wait. A carried relic comes too (the pickups deliver it in
// the Wake). Its slot comes after the damage, so this step's hit is seen, and before the pickups.
import { dcos, dsin } from '@ww/shared';
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { inShape } from '../attack/shape';
import { wakeBand } from '../colossus/wake';
import type { Hasher } from '../hash';
import { Button } from '../input';
import { overlapsBlocked } from '../move/collide';
import { emit, type World } from '../world';

/** Steps `recall` is held before the pull (1 s). */
export const RECALL_HOLD = STEPS_PER_SECOND;
/** Steps after a recall before the next one (60 s); none beyond the lost band. */
export const RECALL_COOLDOWN = 60 * STEPS_PER_SECOND;
/** The rings round the colossus's centre a landing is tried on, in m, nearest first (beyond its feet, inside the Wake). */
export const LANDING_RINGS = [5, 7, 9] as const;
/** Bearings tried on each ring, from straight behind the colossus round both sides to ahead. */
const LANDING_BEARINGS = 12;
/** A landing keeps this much room, in m, beyond the Wayfarer's radius from a foot, a Hollow and a warned area. */
const LANDING_ROOM = 0.5;
/** Hollow farther than this, in m, make no place safer: the landings beyond it are all as good, the first one wins. */
const SAFE_DISTANCE = 12;

export interface RecallState {
  /** Steps `recall` has been held while it may run (0: none); at `RECALL_HOLD` the Wayfarer is pulled. */
  progress: number;
  /** The first step a recall may start again (the cooldown's end; 0 before the first). */
  readyAt: number;
  /** Recalls this map (the playtest's "recall used, rarely needed", 16-design-guidance.md). */
  count: number;
}

export function createRecallState(): RecallState {
  return { progress: 0, readyAt: 0, count: 0 };
}

export function hashRecall(h: Hasher, state: RecallState): void {
  h.int(state.progress).int(state.readyAt).int(state.count);
}

/** Steps until the recall is ready again (0: ready); beyond the lost band always 0. */
export function recallCooldown(world: World): number {
  if (wakeBand(world) === 'lost') return 0;
  return Math.max(0, world.recall.readyAt - world.step);
}

/** Whether the recall applies now (the button shows): standing, outside the Wake, before the map's end. */
export function recallOffered(world: World): boolean {
  return !world.ended && world.wayfarer.health > 0 && wakeBand(world) !== 'wake';
}

/** Whether a Wayfarer may land at (x, z): on the map, on open ground, clear of the feet, the Hollow and warned areas. */
export function canLand(world: World, x: number, z: number): boolean {
  const map = world.map;
  const r = world.wayfarerDef.radius;
  if (x - r < 0 || z - r < 0 || x + r > map.width || z + r > map.height) return false;
  if (overlapsBlocked(map, x, z, r)) return false;
  const room = r + LANDING_ROOM;
  const defs = world.colossusDef.feet;
  for (let k = 0; k < world.colossus.feet.length; k++) {
    const f = world.colossus.feet[k];
    const reach = (defs[k]?.radius ?? 0) + room;
    if (!f) continue;
    // Where it stands and, in the air, where it comes down.
    if ((f.x - x) ** 2 + (f.z - z) ** 2 < reach * reach) return false;
    if ((f.tx - x) ** 2 + (f.tz - z) ** 2 < reach * reach) return false;
  }
  const t = world.hollow.table;
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1) continue;
    const reach = (t.radius[i] ?? 0) + room;
    if (((t.x[i] ?? 0) - x) ** 2 + ((t.z[i] ?? 0) - z) ** 2 < reach * reach) return false;
  }
  for (const a of world.attacks)
    if (a.damage > 0 && world.step <= a.strikeAt && inShape(a.shape, x, z, room)) return false;
  return true;
}

/** The squared distance from (x, z) to the nearest Hollow, at most `SAFE_DISTANCE`². */
function safety(world: World, x: number, z: number): number {
  let best = SAFE_DISTANCE * SAFE_DISTANCE;
  const t = world.hollow.table;
  for (let i = 0; i < t.count; i++) {
    if (t.used[i] !== 1 || (t.health[i] ?? 0) <= 0) continue;
    const d2 = ((t.x[i] ?? 0) - x) ** 2 + ((t.z[i] ?? 0) - z) ** 2;
    if (d2 < best) best = d2;
  }
  return best;
}

/**
 * Where a recall lands: on the rings round the colossus inside its Wake, from behind it round both sides, the free
 * place farthest from the Hollow (the first one tried when they are as far); null when no place is free.
 */
export function landingSpot(world: World): { x: number; z: number } | null {
  const c = world.colossus;
  const wake = world.colossusDef.wake.radius - world.wayfarerDef.radius;
  let spot: { x: number; z: number } | null = null;
  let score = -1;
  for (const ring of LANDING_RINGS) {
    if (ring > wake) break;
    for (let k = 0; k < LANDING_BEARINGS; k++) {
      // 0, then +1, −1, +2, −2 … steps from straight behind.
      const side = k === 0 ? 0 : (k % 2 === 1 ? 1 : -1) * Math.ceil(k / 2);
      const a = c.heading + Math.PI + (side * 2 * Math.PI) / LANDING_BEARINGS;
      const x = c.x + dsin(a) * ring;
      const z = c.z + dcos(a) * ring;
      if (!canLand(world, x, z)) continue;
      const s = safety(world, x, z);
      if (s > score) {
        score = s;
        spot = { x, z };
      }
    }
  }
  return spot;
}

/** Pulls the Wayfarer to `spot`: still, unshoved, facing the colossus's way; `recalled` where it lands. */
function pull(world: World, spot: { x: number; z: number }, from: string): void {
  const w = world.wayfarer;
  const state = world.recall;
  const flown = Math.hypot(spot.x - w.x, spot.z - w.z);
  w.x = spot.x;
  w.z = spot.z;
  w.vx = 0;
  w.vz = 0;
  w.kx = 0;
  w.kz = 0;
  w.knockSteps = 0;
  w.facing = world.colossus.heading;
  state.progress = 0;
  state.readyAt = world.step + RECALL_COOLDOWN;
  state.count++;
  emit(world, 'recalled', w.x, w.z, { ref: from, amount: flown });
}

/** The `recall` system: the hold, its interruption, the pull. */
export function runRecall(world: World): void {
  const state = world.recall;
  const held = (world.input.held & Button.recall) !== 0;
  if (!held || !recallOffered(world) || recallCooldown(world) > 0) {
    state.progress = 0;
    return;
  }
  // A hit this step restarts the hold; still held, it counts again from the next step.
  if (world.wayfarer.hurtAt === world.step) {
    state.progress = 0;
    return;
  }
  if (state.progress < RECALL_HOLD) state.progress++;
  if (state.progress < RECALL_HOLD) return;
  // Charged: it waits, held, for a free place (the feet and the Hollow move on).
  const spot = landingSpot(world);
  if (spot) pull(world, spot, wakeBand(world));
}
