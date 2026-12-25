// The siege's tests (card M3.A3): the Hollow Ravine built from the game's modules with a script, and a run played to a
// little past the break with what it saw. Not exported from the package (ADR 0013: test ids).
import { COLOSSI_BY_ID, ENCOUNTERS_BY_ID, MAPS_BY_ID, MODULES, WAYFARERS_BY_ID } from '@ww/game-data';
import type { Encounter } from '@ww/shared/schemas';
import { assembleMap } from '@ww/worldgen';
import { GAME_CONTENT, SAMPLE_START } from '../golden/sample';
import { hashWorld } from '../hash';
import { createLog, recordFrame } from '../log';
import { run } from '../run';
import type { Player } from '../scripted';
import { step } from '../step';
import { createWorld, type World, type WorldOptions } from '../world';
import { SIEGE_WORKING } from './obstacle';

export const ravineSiege = ENCOUNTERS_BY_ID.ravine_siege as Encounter;
export const OBSTACLE = ravineSiege.obstacle ?? { every: 0, strikes: 0 };
/** The siege alone (`quiet_siege` in `ravine`'s content): one objective phase that sends nobody. */
const QUIET_SIEGE: Encounter = {
  ...ravineSiege,
  id: 'quiet_siege',
  phases: [{ at: 0, kind: 'objective', groups: [] }],
};

export function ravine(encounter: string, seed: string): WorldOptions {
  const map = MAPS_BY_ID.hollow_ravine;
  const wayfarer = WAYFARERS_BY_ID[SAMPLE_START.wayfarer];
  const colossus = COLOSSI_BY_ID[SAMPLE_START.colossus];
  if (!map || !wayfarer || !colossus) throw new Error('no Ravine');
  const built = assembleMap({ map, modules: MODULES, wayfarer, colossus });
  if (!built.map) throw new Error(`the Ravine did not build: ${built.problems.join('; ')}`);
  const content = { ...GAME_CONTENT, encounters: { ...GAME_CONTENT.encounters, quiet_siege: QUIET_SIEGE } };
  return { map: { ...built.map, encounter }, content, seed, start: SAMPLE_START };
}

export interface Played {
  world: World;
  /** The step the siege began, its strikes' steps, the step it broke through (−1: not yet). */
  began: number;
  strikes: number[];
  broke: number;
  /** The colossus's distance on each step of its work, and the most it walked before it began. */
  worked: number[];
  before: number;
  /** Steps of each event at the stand: the feet then, footfalls after the break. */
  feetDownAtStand: boolean;
  footfalls: { step: number; foot: number }[];
  zoneBroken: boolean;
  /** The step a zone first broke; −1: none did. */
  zoneBrokenAt: number;
  hash: string;
  replayed: string;
}

/** Plays `options` with `player` until the colossus has walked `after` steps past the break (or `limit`). */
export function play(
  options: WorldOptions,
  player: Player,
  after: number,
  limit: number,
  meddle?: (w: World) => void,
): Played {
  const world = createWorld(options);
  const log = createLog();
  const out: Omit<Played, 'hash' | 'replayed' | 'world'> = {
    began: -1,
    strikes: [],
    broke: -1,
    worked: [],
    before: 0,
    feetDownAtStand: false,
    footfalls: [],
    zoneBroken: false,
    zoneBrokenAt: -1,
  };
  while (world.step < limit && !world.ended && (out.broke < 0 || world.step < out.broke + after)) {
    meddle?.(world);
    const frame = player(world);
    recordFrame(log, frame);
    const at = world.step;
    step(world, frame);
    const c = world.colossus;
    if (out.began < 0) out.before = Math.max(out.before, c.distance);
    for (const e of world.events) {
      if (e.type === 'siege_began') {
        out.began = at;
        out.feetDownAtStand = c.feet.every((f) => !f.air);
      }
      if (e.type === 'obstacle_struck') out.strikes.push(at);
      if (e.type === 'objective' && e.ref === 'objective') out.broke = at;
      if (e.type === 'footfall' && out.broke >= 0) out.footfalls.push({ step: at, foot: e.subject ?? -1 });
      if (e.type === 'zone_broken' && !out.zoneBroken) {
        out.zoneBroken = true;
        out.zoneBrokenAt = at;
      }
    }
    if (world.siege.stage === SIEGE_WORKING) out.worked.push(c.distance);
  }
  return { ...out, world, hash: hashWorld(world), replayed: run({ ...options, log }).hash };
}
