// The journey's tests (card M3.A5): the game's expedition from its data, played map by map by a scripted player. Not
// exported from the package (ADR 0013: test ids).
import { JOURNEYS_BY_ID, MAPS_BY_ID, MODULES } from '@ww/game-data';
import type { MapDef } from '@ww/shared/schemas';
import { GAME_CONTENT, PLAYERS, SAMPLE_START } from '../golden/sample';
import { hashWorld } from '../hash';
import { run } from '../run';
import { type PlayerName, playOut } from '../scripted';
import { type JourneyWorld, mapOptions } from './build';
import { finishMap, mapResult } from './play';
import { hashJourney, type JourneyState, startJourney } from './state';

/** The region's maps; until it has a gate module (M3.B2) a road stands in for the Black Gate's last slot. */
function journeyMaps(): Record<string, MapDef> {
  const gate = MODULES.some((m) => m.kind === 'route' && m.role === 'gate');
  const maps: Record<string, MapDef> = {};
  for (const [id, def] of Object.entries(MAPS_BY_ID))
    maps[id] = gate ? def : { ...def, slots: def.slots.map((s) => (s === 'gate' ? 'road' : s)) };
  return maps;
}

export const JOURNEY_WORLD: JourneyWorld = { maps: journeyMaps(), modules: MODULES };

/** The game's three-map expedition on `seed`. */
export function expedition(seed: string): JourneyState {
  const def = JOURNEYS_BY_ID.ashen_expedition;
  if (!def) throw new Error('no ashen_expedition');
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
