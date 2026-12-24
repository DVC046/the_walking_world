// The golden runs' world (tests and `pnpm balance` only; not exported from the package). The map is worldgen's sample
// causeway from the game's modules; the Wayfarer and the colossus are the ones a golden file names. The players are
// the scripted ones (scripted/players.ts), so a recording is reproducible (docs/systems/simulation.md#golden-runs).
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
import { causeway } from '@ww/worldgen';
import { hashWorld } from '../hash';
import { PLAYERS, type PlayerName, playOut, type RunMeasure } from '../scripted';
import { type Content, RULES_VERSION, type WorldOptions, type WorldStart } from '../world';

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

export { PLAYERS };

/** The start every golden run and the balance play: the game's Wayfarer and the Last Pilgrim. */
export const SAMPLE_START: WorldStart = { wayfarer: 'wayfarer', colossus: 'last_pilgrim' };
/** The encounter the sample causeway runs. */
export const SAMPLE_ENCOUNTER = 'causeway_crossing';

/** One scripted player's run on the sample causeway with its encounter, measured (`pnpm balance`). */
export function measureSample(player: PlayerName, seed: string, limit: number): RunMeasure {
  return playOut(sampleOptions(seed, SAMPLE_START, SAMPLE_ENCOUNTER), PLAYERS[player](seed), limit).measure;
}

/** A golden run as its file holds it (`golden/*.json`). */
export interface GoldenRun {
  readonly about: string;
  /** Who played it, and for at most how many steps (to record it again). */
  readonly player: PlayerName;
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
  player: PlayerName,
  seed: string,
  start: WorldStart,
  limit: number,
  encounter?: string,
): GoldenRun {
  const { world, log } = playOut(sampleOptions(seed, start, encounter), PLAYERS[player](seed), limit);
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
    log,
    hash: hashWorld(world),
  };
}
