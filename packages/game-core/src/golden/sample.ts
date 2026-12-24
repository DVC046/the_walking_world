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
import { poseAt } from '../colossus/path';
import { hashWorld } from '../hash';
import { type InputFrame, NEUTRAL_FRAME, quantizeMove } from '../input';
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

export const PLAYERS = { wanderer, follower } as const;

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
