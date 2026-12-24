// The golden runs' world and players (tests only; not exported from the package). The map is worldgen's sample
// causeway from the game's modules; the Wayfarer and the colossus are the ones a golden file names. Players are
// scripted from their own Rng, so a recording is reproducible (docs/systems/simulation.md#golden-runs).
import {
  BOONS_BY_ID,
  COLOSSI_BY_ID,
  DISCOVERIES_BY_ID,
  ENCOUNTERS_BY_ID,
  ENEMIES_BY_ID,
  MEMORIES_BY_ID,
  MODULES,
  REGIONS,
  RESOURCES_BY_ID,
  SKILLS_BY_ID,
  STRUCTURES_BY_ID,
  SUPPORTS_BY_ID,
  UPGRADES_BY_ID,
  WAYFARERS_BY_ID,
  WEAPONS_BY_ID,
} from '@ww/game-data';
import { Rng } from '@ww/shared';
import { causeway } from '@ww/worldgen';
import { inShape } from '../attack/shape';
import { poseAt } from '../colossus/path';
import { hashWorld } from '../hash';
import { defOf } from '../hollow/table';
import { Button, type InputFrame, NEUTRAL_FRAME, quantizeMove } from '../input';
import { createLog, encodeLog, recordFrame } from '../log';
import { step } from '../step';
import {
  type Content,
  createWorld,
  RULES_VERSION,
  type World,
  type WorldOptions,
  type WorldStart,
} from '../world';

export const GAME_CONTENT: Content = {
  wayfarers: WAYFARERS_BY_ID,
  weapons: WEAPONS_BY_ID,
  skills: SKILLS_BY_ID,
  colossi: COLOSSI_BY_ID,
  supports: SUPPORTS_BY_ID,
  structures: STRUCTURES_BY_ID,
  upgrades: UPGRADES_BY_ID,
  boons: BOONS_BY_ID,
  enemies: ENEMIES_BY_ID,
  resources: RESOURCES_BY_ID,
  discoveries: DISCOVERIES_BY_ID,
  memories: MEMORIES_BY_ID,
  encounters: ENCOUNTERS_BY_ID,
};

/** The sample causeway for this start, with the game's content and, when named, an encounter's Hollow. */
export function sampleOptions(seed: string, start: WorldStart, encounter?: string): WorldOptions {
  const wayfarer = WAYFARERS_BY_ID[start.wayfarer];
  const colossus = COLOSSI_BY_ID[start.colossus];
  const region = REGIONS[0]?.id;
  if (!wayfarer || !colossus || !region)
    throw new Error(`the sample: no ${start.wayfarer}, ${start.colossus} or region`);
  const { map, problems } = causeway(region, MODULES, { wayfarer, colossus });
  if (!map || problems.length) throw new Error(`the sample: ${problems.join('; ')}`);
  return { map: encounter === undefined ? map : { ...map, encounter }, content: GAME_CONTENT, seed, start };
}

/** A scripted player: this step's frame from the world as it stands. */
export type Player = (world: World) => InputFrame;

/** A busy player: a new random frame now and then, any buttons, any aim. */
export function wanderer(seed: string): Player {
  const rng = new Rng(seed);
  let current: InputFrame = NEUTRAL_FRAME;
  return () => {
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
const GUARD_BEHIND = 6;
/** The guardian goes for a pursuer only this far inside the Wake's edge, in m, so it never leaves the Wake. */
const GUARD_INSIDE = 3;
/** The core energy the guardian keeps for a lift before it marks. */
const GUARD_RESERVE = 25;
/** The bystander keeps this far from a pursuer, in m, beyond its blade's reach. */
const SHY = 4;

/** Where the guardian steps to out of a warning it stands in: away from a circle's centre, across a line. */
function dodge(shape: Parameters<typeof inShape>[0], x: number, z: number): { x: number; z: number } {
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
 * The guardian who ignores the pursuers: it keeps its place behind the giant, dodges, bursts and never marks, and it
 * steps aside from a pursuer so its blade never meets one (the legs are left to them).
 */
export function bystander(_seed: string): Player {
  return guard(false);
}

function guard(hunts: boolean): Player {
  const spot = { x: 0, z: 0, heading: 0 };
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
      if (defOf(t, i).role !== 'pursuer') continue;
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
      if (dc2 <= (wake - GUARD_INSIDE) ** 2 && dw2 < best) {
        best = dw2;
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
    move = dx * dx + dz * dz <= stop * stop ? { x: 0, y: 0 } : quantizeMove(dx / 2, dz / 2);
    let buttons = 0;
    if (near >= 3) buttons |= Button.burst;
    if (hunts && around >= 5 && c.energy >= world.colossusDef.coreEnergy.lift + GUARD_RESERVE)
      buttons |= Button.mark;
    return { ...NEUTRAL_FRAME, ...move, buttons };
  };
}

export const PLAYERS = { wanderer, follower, guardian, bystander } as const;

/** A golden run as its file holds it (`golden/*.json`). */
export interface GoldenRun {
  readonly about: string;
  /** Who played it, and for at most how many steps (to record it again). */
  readonly player: keyof typeof PLAYERS;
  readonly limit: number;
  readonly rulesVersion: number;
  /** The worldgen sample it plays on. */
  readonly map: 'sample_causeway';
  readonly seed: string;
  readonly start: WorldStart;
  /** The encounter the map runs (its Hollow come); none when left out. */
  readonly encounter?: string;
  readonly steps: number;
  readonly ended: boolean;
  readonly log: string;
  readonly hash: string;
}

/**
 * Plays a player step by step (as the client does), recording its log, for at most `limit` steps or until the map
 * ends: the golden run it makes. A failing golden test prints this to re-pin with.
 */
export function recordRun(
  about: string,
  player: keyof typeof PLAYERS,
  seed: string,
  start: WorldStart,
  limit: number,
  encounter?: string,
): GoldenRun {
  const world = createWorld(sampleOptions(seed, start, encounter));
  const play = PLAYERS[player](seed);
  const log = createLog();
  while (world.step < limit && !world.ended) {
    const frame = play(world);
    recordFrame(log, frame);
    step(world, frame);
  }
  return {
    about,
    player,
    limit,
    rulesVersion: RULES_VERSION,
    map: 'sample_causeway',
    seed,
    start,
    ...(encounter === undefined ? {} : { encounter }),
    steps: world.step,
    ended: world.ended,
    log: encodeLog(log),
    hash: hashWorld(world),
  };
}
