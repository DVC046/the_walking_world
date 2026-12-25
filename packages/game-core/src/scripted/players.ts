// The scripted players (card M1.D1, docs/systems/scripted.md): each turns the world as it stands into this step's
// frame, reading only what a player sees on screen (the Wayfarer, the colossus and its Wake, the Hollow and their
// roles, the warnings) and never writing it. Beyond the world a player keeps only its own seeded Rng and the stick it
// holds between decisions, so the same seed and world give the same frames: a run they play is reproducible and its
// log replays to the same hash. No content id: they go by roles (ADR 0013).
import { Rng } from '@ww/shared';
import { inShape, type Shape } from '../attack/shape';
import { poseAt } from '../colossus/path';
import { wakeBand } from '../colossus/wake';
import { aimFlow, createFlowField, type FlowField, flowAt } from '../hollow/flow';
import { defOf } from '../hollow/table';
import { Button, type InputFrame, NEUTRAL_FRAME, quantizeMove } from '../input';
import { overlapsBlocked } from '../move/collide';
import type { World } from '../world';

/** A scripted player: this step's frame from the world as it stands (read, never written). */
export type Player = (world: World) => InputFrame;

/**
 * A busy random player: a new random frame now and then, any buttons, any aim; it goes where the stick says. Lost (beyond
 * the Wake's lost band) it stands and holds the recall until it is pulled back, as a lost player would (M5.A3).
 */
export function random(seed: string): Player {
  const rng = new Rng(seed);
  let current: InputFrame = NEUTRAL_FRAME;
  return (world) => {
    if (wakeBand(world) === 'lost') {
      current = NEUTRAL_FRAME;
      return { ...NEUTRAL_FRAME, buttons: Button.recall };
    }
    if (rng.chance(0.15)) {
      current = {
        x: rng.int(-127, 127),
        y: rng.int(-127, 127),
        ax: rng.int(-40, 40),
        ay: rng.int(-40, 40),
        buttons: rng.chance(0.3) ? rng.int(0, 63) : 0,
        choose: rng.chance(0.05) ? rng.int(0, 2) : -1,
      };
    }
    return current;
  };
}

/**
 * A player who walks the colossus's way a few metres behind it (the way is clear for its width) until the map ends,
 * pressing a button now and then. It steers again every quarter second, as a thumb does, so its log stays short.
 */
export function follower(seed: string): Player {
  const rng = new Rng(seed);
  const behind = { x: 0, z: 0, heading: 0 };
  let move = { x: 0, y: 0 };
  return (world) => {
    if (world.step % 15 === 0) {
      poseAt(world.colossusPath, Math.max(0, world.colossus.distance - 8), behind);
      const dx = behind.x - world.wayfarer.x;
      const dz = behind.z - world.wayfarer.z;
      move = dx * dx + dz * dz < 1 ? { x: 0, y: 0 } : quantizeMove(dx / 3, dz / 3);
    }
    const buttons = rng.chance(0.01) ? rng.int(1, 63) : 0;
    return { ...NEUTRAL_FRAME, ...move, buttons };
  };
}

/** How far behind the colossus's centre the guardian keeps, along its way, in m (clear of the rear feet's footfalls). */
const GUARD_BEHIND = 3;
/** The guardian goes for a pursuer only this far inside the Wake's edge, in m, so it never leaves the Wake. */
const GUARD_INSIDE = 3;
/** The core energy the guardian keeps for a lift before it marks. */
const GUARD_RESERVE = 25;
/** The careless player keeps this far from a pursuer, in m, beyond its blade's reach. */
const SHY = 4;

/** How far apart the guardian looks along a straight way for a wall, in m. */
const SIGHT_STEP = 0.25;

/**
 * Whether the straight way from (x0, z0) to (x1, z1) is open for a body of radius `r`: no wall stands across it, as the
 * player sees on screen. The guardian goes only for a pursuer it can walk straight to (M5.A4: one across a wall pinned
 * it pressing into a corner while the colossus walked on).
 */
export function openWay(world: World, x0: number, z0: number, x1: number, z1: number, r: number): boolean {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const n = Math.ceil(Math.sqrt(dx * dx + dz * dz) / SIGHT_STEP);
  for (let k = 1; k <= n; k++) {
    if (overlapsBlocked(world.map, x0 + (dx * k) / n, z0 + (dz * k) / n, r)) return false;
  }
  return true;
}

/** Where the guardian steps to out of a warning it stands in: away from a circle's centre, across a line. */
function dodge(shape: Shape, x: number, z: number): { x: number; z: number } {
  if (shape.kind === 'line') {
    const px = -shape.dz;
    const pz = shape.dx;
    const side = (x - shape.x) * px + (z - shape.z) * pz >= 0 ? 1 : -1;
    return { x: px * side, z: pz * side };
  }
  const dx = x - shape.x;
  const dz = z - shape.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  return d > 1e-6 ? { x: dx / d, z: dz / d } : { x: 1, z: 0 };
}

/**
 * A player who guards the colossus from inside its Wake (M1.A6): it keeps a few metres behind the giant, goes for a
 * pursuer near its legs, steps out of a warning it stands in, bursts a crowd round it and marks a group when the core
 * can spare it. It decides every tenth of a second; a button is pressed for one frame.
 */
export function guardian(_seed: string): Player {
  return guard(true);
}

/**
 * The guardian who ignores the legs: it keeps its place behind the giant, dodges, bursts and never marks, and it
 * steps aside from a pursuer so its blade never meets one (the legs are left to them).
 */
export function careless(_seed: string): Player {
  return guard(false);
}

function guard(hunts: boolean): Player {
  const spot = { x: 0, z: 0, heading: 0 };
  const way = { x: 0, z: 0 };
  // Its way round a wall: the cells' steps to where it goes, made when a wall first stands across its straight way.
  let field: FlowField | null = null;
  let move = { x: 0, y: 0 };
  return (world) => {
    if (world.step % 6 !== 0) return { ...NEUTRAL_FRAME, ...move };
    const w = world.wayfarer;
    const c = world.colossus;
    const t = world.hollow.table;
    const r = world.wayfarerDef.radius;
    const wake = world.colossusDef.wake.radius;

    const cx = c.x - w.x;
    const cz = c.z - w.z;
    const edge = cx * cx + cz * cz > (wake - GUARD_INSIDE) ** 2;
    for (const a of world.attacks) {
      if (a.struck || a.damage <= 0 || !inShape(a.shape, w.x, w.z, r + 0.5)) continue;
      const away = dodge(a.shape, w.x, w.z);
      // Near the Wake's edge it steps out of the warning on the colossus's side.
      if (edge && away.x * cx + away.z * cz < 0) {
        const side = away.z * cx - away.x * cz >= 0 ? -1 : 1;
        const ax = away.x;
        away.x = a.shape.kind === 'line' ? -ax : -away.z * side;
        away.z = a.shape.kind === 'line' ? -away.z : ax * side;
      }
      move = quantizeMove(away.x * 2, away.z * 2);
      return { ...NEUTRAL_FRAME, ...move };
    }

    poseAt(world.colossusPath, Math.max(0, c.distance - GUARD_BEHIND), spot);
    let tx = spot.x;
    let tz = spot.z;
    let stop = 1;
    let best = Number.POSITIVE_INFINITY;
    let near = 0;
    let around = 0;
    let shy = false;
    let ax = 0;
    let az = 0;
    for (let i = 0; i < t.count; i++) {
      if (t.used[i] !== 1) continue;
      const x = t.x[i] ?? 0;
      const z = t.z[i] ?? 0;
      const dw2 = (x - w.x) ** 2 + (z - w.z) ** 2;
      if (dw2 <= 9) near++;
      if (dw2 <= 64) around++;
      // The legs' foes: the pursuers and a breaker (the Ashen Maw).
      const role = defOf(t, i).role;
      if (role !== 'pursuer' && role !== 'breaker') continue;
      if (!hunts) {
        if (dw2 <= SHY * SHY) {
          shy = true;
          const d = Math.sqrt(dw2) || 1;
          ax += (w.x - x) / d;
          az += (w.z - z) / d;
        }
        continue;
      }
      const dc2 = (x - c.x) ** 2 + (z - c.z) ** 2;
      if (dc2 <= (wake - GUARD_INSIDE) ** 2 && dc2 < best && openWay(world, w.x, w.z, x, z, r / 2)) {
        best = dc2;
        tx = x;
        tz = z;
        stop = 1.5;
      }
    }
    const dx = tx - w.x;
    const dz = tz - w.z;
    if (shy) {
      // Away from the pursuers, and back toward its place so it keeps inside the Wake.
      const d = Math.sqrt(dx * dx + dz * dz) || 1;
      move = quantizeMove(ax * 2 + dx / d, az * 2 + dz / d);
      return { ...NEUTRAL_FRAME, ...move };
    }
    if (dx * dx + dz * dz <= stop * stop) move = { x: 0, y: 0 };
    else if (!hunts || openWay(world, w.x, w.z, tx, tz, r / 2)) move = quantizeMove(dx / 2, dz / 2);
    else {
      // A wall across the straight way: the guardian walks round it, cell by cell, as a player does (M5.A4); the careless
      // player keeps its straight walk.
      field ??= createFlowField(world.map);
      aimFlow(field, world.map, tx, tz);
      move = flowAt(field, world.map, w.x, w.z, way)
        ? quantizeMove(way.x, way.z)
        : quantizeMove(dx / 2, dz / 2);
    }
    let buttons = 0;
    if (near >= 3) buttons |= Button.burst;
    if (hunts && around >= 5 && c.energy >= world.colossusDef.coreEnergy.lift + GUARD_RESERVE)
      buttons |= Button.mark;
    return { ...NEUTRAL_FRAME, ...move, buttons };
  };
}

/**
 * A player who takes the first card of a boon offer at once (M4.A1): while one stands the game is paused, so the player
 * itself is not asked; otherwise its own frame.
 */
export function choosing(player: (seed: string) => Player): (seed: string) => Player {
  return (seed) => {
    const play = player(seed);
    return (world) => (world.resonator.offer ? { ...NEUTRAL_FRAME, choose: 0 } : play(world));
  };
}

/** Every scripted player by name (a golden run's file names its player); each takes an offer's first card. */
export const PLAYERS = {
  random: choosing(random),
  follower: choosing(follower),
  guardian: choosing(guardian),
  careless: choosing(careless),
} as const;
export type PlayerName = keyof typeof PLAYERS;
