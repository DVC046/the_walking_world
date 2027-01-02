// The journey's tests (card M3.A5): the game's expedition from its data, played map by map by a scripted player. Not
// exported from the package (ADR 0013: test ids).
import { JOURNEYS_BY_ID, MAPS_BY_ID, MODULES } from '@ww/game-data';
import { GAME_CONTENT, PLAYERS, SAMPLE_START } from '../golden/sample';
import { hashWorld } from '../hash';
import { run } from '../run';
import { type PlayerName, playOut, type RunMeasure } from '../scripted';
import { type JourneyWorld, mapOptions } from './build';
import { finishMap, journeySummary, mapResult } from './play';
import { hashJourney, type JourneyState, startJourney } from './state';

/** The region's maps and modules, the Black Gate's gate module among them (M3.B2). */
export const JOURNEY_WORLD: JourneyWorld = { maps: MAPS_BY_ID, modules: MODULES };

/** An expedition of the game on `seed`: the first one's three maps, or the journey named. */
export function expedition(seed: string, id = 'ashen_expedition'): JourneyState {
  const def = JOURNEYS_BY_ID[id];
  if (!def) throw new Error(`no ${id}`);
  return startJourney(def, seed, SAMPLE_START);
}

/** The next map's options, or a throw with its problems. */
export function nextOptions(state: JourneyState) {
  const built = mapOptions(state, GAME_CONTENT, JOURNEY_WORLD);
  if (!built.options) throw new Error(built.problems.join('; '));
  return built.options;
}

export interface JourneyPlayed {
  state: JourneyState;
  /** Each map's world hash when it ended (or was cut), and the hash its log replays to. */
  hashes: string[];
  replayed: string[];
  journeyHash: string;
}

/**
 * Plays the journey's maps in order with `player`, each until it ends or `limit` steps; a map cut at the limit is
 * counted completed when `cut` says so (the fast tests), else it is left.
 */
export function playJourney(
  state: JourneyState,
  player: PlayerName,
  limit: number,
  cut: 'completed' | 'left' = 'left',
): JourneyPlayed {
  let s = state;
  const hashes: string[] = [];
  const replayed: string[] = [];
  while (s.end === null) {
    const options = nextOptions(s);
    const played = playOut(options, PLAYERS[player](options.seed as string), limit);
    hashes.push(hashWorld(played.world));
    replayed.push(run({ ...options, log: played.log }).hash);
    const result = mapResult(played.world);
    s = finishMap(
      s,
      played.world.ended ? result : { ...result, summary: { ...result.summary, outcome: cut } },
    );
  }
  return { state: s, hashes, replayed, journeyHash: hashJourney(s) };
}

/** A journey played for `pnpm balance --expedition` (card M5.A2): each map's measure and what the journey kept. */
export interface JourneyMeasure {
  readonly seed: string;
  readonly maps: readonly { readonly map: string; readonly measure: RunMeasure }[];
  readonly end: JourneyState['end'];
  readonly steps: number;
  readonly materials: Readonly<Record<string, number>>;
}

/** The expedition (or the journey `id`) on `seed` played by `player`, each map measured (no replay: the slow test holds that). */
export function measureJourney(player: PlayerName, seed: string, limit: number, id?: string): JourneyMeasure {
  let s = expedition(seed, id);
  const maps: { map: string; measure: RunMeasure }[] = [];
  while (s.end === null) {
    const options = nextOptions(s);
    const played = playOut(options, PLAYERS[player](options.seed as string), limit);
    maps.push({ map: s.maps[s.next] ?? '?', measure: played.measure });
    s = finishMap(s, mapResult(played.world));
  }
  const sum = journeySummary(s);
  return { seed, maps, end: s.end, steps: sum.steps, materials: sum.materials };
}
