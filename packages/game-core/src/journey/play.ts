// A map's end in its journey (docs/game/10-journey.md#between-maps, docs/systems/journey.md#a-journey): what the map
// hands on, the rest between maps (vitality recovers `REST_RECOVERY` of its whole; the Wayfarer heals and the zones
// mend because every map starts them whole), the journey's end, and its summary.

import type { MapFall } from '../objective/state';
import { fragmentsTaken, keptTaken } from '../pickups/state';
import type { World } from '../world';
import { type JourneyEnd, type JourneyState, mapSeed, type PlayedSummary } from './state';

/** The share of the colossus's whole vitality it recovers in the sanctuary between two maps. */
export const REST_RECOVERY = 0.3;

/** What a map hands its journey: its summary and what the next map starts with. */
export interface MapResult {
  readonly summary: PlayedSummary;
  readonly maxVitality: number;
  readonly boons: readonly string[];
  readonly upgrades: readonly string[];
  /** Discovery ids and memory ids the map's sites gave, in order. */
  readonly found: readonly string[];
  readonly memories: readonly string[];
}

/** A map's result from its world: the summary once it has ended, else the counts so far as a map left. */
export function mapResult(world: World): MapResult {
  const o = world.objective;
  const c = world.colossus;
  const summary: PlayedSummary = o.summary ?? {
    outcome: 'left',
    steps: world.step,
    defeated: o.defeated,
    lifted: o.lifted,
    zonesBroken: o.zonesBroken,
    vitality: Math.max(0, Math.round(c.vitality)),
    fragments: fragmentsTaken(world.pickups),
    materials: keptTaken(world.pickups),
  };
  return {
    summary,
    maxVitality: c.maxVitality,
    boons: [...world.boons],
    upgrades: [...world.upgrades],
    found: [...world.sites.found],
    memories: [...world.sites.memories],
  };
}

function addCounts(
  into: Readonly<Record<string, number>>,
  more: Readonly<Record<string, number>>,
): Record<string, number> {
  const sum: Record<string, number> = {};
  for (const id of [...new Set([...Object.keys(into), ...Object.keys(more)])].sort())
    sum[id] = (into[id] ?? 0) + (more[id] ?? 0);
  return sum;
}

function joined(list: readonly string[], more: readonly string[]): string[] {
  const out = [...list];
  for (const id of more) if (!out.includes(id)) out.push(id);
  return out;
}

/**
 * The journey after its current map, from that map's result: kept (materials, memories, discoveries) however it
 * ended; completed, the journey moves to the next map with the boons and upgrades held and the colossus's vitality
 * plus `REST_RECOVERY` of its whole, or ends completed after the last; fallen or left, it ends so.
 */
export function finishMap(state: JourneyState, result: MapResult): JourneyState {
  const map = state.maps[state.next];
  if (state.end !== null || map === undefined)
    throw new RangeError(`finishMap: journey ${state.journey} has no map under way`);
  const s = result.summary;
  const next = s.outcome === 'completed' ? state.next + 1 : state.next;
  let end: JourneyEnd | null = null;
  if (s.outcome === 'fallen') end = 'fallen';
  else if (s.outcome === 'left') end = 'left';
  else if (next >= state.maps.length) end = 'completed';
  const vitality = Math.min(result.maxVitality, Math.round(s.vitality + REST_RECOVERY * result.maxVitality));
  return {
    ...state,
    next,
    carry: {
      vitality,
      boons: [...result.boons],
      upgrades: [...result.upgrades],
      discovered: joined(state.carry.discovered, result.found),
    },
    played: [...state.played, { map, seed: mapSeed(state.seed, state.next), summary: s }],
    materials: addCounts(state.materials, s.materials),
    memories: joined(state.memories, result.memories),
    end,
    ...(s.fell === undefined ? {} : { fell: s.fell }),
  };
}

/** Left between two maps (from the sanctuary): the journey ends with what it holds. */
export function leaveJourney(state: JourneyState): JourneyState {
  return state.end === null ? { ...state, end: 'left' } : state;
}

/** The journey's summary for its result: the maps played, the totals over them, what it keeps and how it ended. */
export interface JourneySummary {
  readonly journey: string;
  readonly end: JourneyEnd | null;
  readonly fell?: MapFall;
  /** Maps completed, of `maps`. */
  readonly completed: number;
  readonly maps: number;
  readonly steps: number;
  readonly defeated: number;
  readonly lifted: number;
  readonly zonesBroken: number;
  readonly fragments: number;
  /** The colossus's vitality when the last map played ended, whole (null: none played). */
  readonly vitality: number | null;
  readonly materials: Readonly<Record<string, number>>;
  readonly memories: readonly string[];
}

export function journeySummary(state: JourneyState): JourneySummary {
  const sum = (key: 'steps' | 'defeated' | 'lifted' | 'zonesBroken' | 'fragments') =>
    state.played.reduce((n, p) => n + p.summary[key], 0);
  return {
    journey: state.journey,
    end: state.end,
    ...(state.fell === undefined ? {} : { fell: state.fell }),
    completed: state.played.filter((p) => p.summary.outcome === 'completed').length,
    maps: state.maps.length,
    steps: sum('steps'),
    defeated: sum('defeated'),
    lifted: sum('lifted'),
    zonesBroken: sum('zonesBroken'),
    fragments: sum('fragments'),
    vitality: state.played.at(-1)?.summary.vitality ?? null,
    materials: state.materials,
    memories: state.memories,
  };
}
