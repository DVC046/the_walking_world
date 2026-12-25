// A journey (docs/systems/journey.md#a-journey, docs/game/10-journey.md#sessions): its maps in order, each on a seed
// forked from the journey's, and what crosses from one map to the next. Plain data that only grows by whole maps, so
// a save between maps is this state as it is (ADR 0025); the functions return a new state and never touch the old.
import { Rng } from '@ww/shared';
import type { Journey } from '@ww/shared/schemas';
import { Hasher } from '../hash';
import type { MapFall, MapOutcome, MapSummary } from '../objective/state';
import type { WorldStart } from '../world';

/** How a journey ended: every map completed, a map fallen, or left from the pause. */
export type JourneyEnd = 'completed' | 'fallen' | 'left';

/** What the next map starts with (docs/game/10-journey.md#between-maps): the Wayfarer heals and zones mend anyway. */
export interface Carry {
  /** The colossus's vitality at the next map's start; null: full (the first map). */
  readonly vitality: number | null;
  /** Boons and upgrades held, in the order they were taken. */
  readonly boons: readonly string[];
  readonly upgrades: readonly string[];
  /** Discoveries found before: the profile's, then this journey's in order (a once-per-profile site gives its rare rewards once). */
  readonly discovered: readonly string[];
}

/** A map's summary as the journey keeps it: a map left from the pause has `left` and the counts so far. */
export type PlayedSummary = Omit<MapSummary, 'outcome'> & { readonly outcome: MapOutcome | 'left' };

/** A map played: which, on what seed, and its summary. */
export interface MapPlayed {
  readonly map: string;
  readonly seed: string;
  readonly summary: PlayedSummary;
}

export interface JourneyState {
  readonly journey: string;
  readonly kind: Journey['kind'];
  /** The map ids in order. */
  readonly maps: readonly string[];
  readonly seed: string;
  /** Who walks it (the Wayfarer and the colossus); boons, upgrades and vitality come from `carry`. */
  readonly wayfarer: string;
  readonly colossus: string;
  /** The next map's index; `maps.length` once all are played. */
  readonly next: number;
  readonly carry: Carry;
  readonly played: readonly MapPlayed[];
  /** What the journey keeps, by resource id in id order: the maps' materials and relics delivered, summed. */
  readonly materials: Readonly<Record<string, number>>;
  /** Memory ids the sites gave, in order. */
  readonly memories: readonly string[];
  /** Set once, when it ends; nothing more is played after. */
  readonly end: JourneyEnd | null;
  /** What fell, for a fallen journey. */
  readonly fell?: MapFall;
}

/** The journey of `def` on `seed`, before its first map; `discovered` is the profile's (`archive.discovered`). */
export function startJourney(
  def: Pick<Journey, 'id' | 'kind' | 'maps'>,
  seed: string | number,
  start: Pick<WorldStart, 'wayfarer' | 'colossus' | 'upgrades' | 'discovered'>,
): JourneyState {
  if (!def.maps.length) throw new RangeError(`startJourney: ${def.id} has no maps`);
  return {
    journey: def.id,
    kind: def.kind,
    maps: [...def.maps],
    seed: String(seed),
    wayfarer: start.wayfarer,
    colossus: start.colossus,
    next: 0,
    carry: {
      vitality: null,
      boons: [],
      upgrades: [...(start.upgrades ?? [])],
      discovered: [...(start.discovered ?? [])],
    },
    played: [],
    materials: {},
    memories: [],
    end: null,
  };
}

/**
 * The seed of a journey's map `index`: a fork of the journey's seed by the index (`<seed>/map:<i>`), so a map's layout
 * and its run do not shift when another map of the journey changes.
 */
export function mapSeed(journeySeed: string, index: number): string {
  return new Rng(journeySeed).fork(`map:${index}`).seed;
}

/** The map to play next, or null once the journey has ended or every map is played. */
export function nextMap(
  state: JourneyState,
): { readonly index: number; readonly map: string; readonly seed: string } | null {
  const map = state.maps[state.next];
  if (state.end !== null || map === undefined) return null;
  return { index: state.next, map, seed: mapSeed(state.seed, state.next) };
}

const END_CODE = { completed: 1, fallen: 2, left: 3 } as const;
const FALL_CODE = { colossus: 1, wayfarer: 2 } as const;

function hashSummary(h: Hasher, s: PlayedSummary): void {
  h.str(s.outcome)
    .u32(s.fell ? FALL_CODE[s.fell] : 0)
    .int(s.steps)
    .int(s.defeated)
    .int(s.lifted)
    .int(s.zonesBroken)
    .int(s.vitality)
    .int(s.fragments);
  hashCounts(h, s.materials);
}

function hashCounts(h: Hasher, counts: Readonly<Record<string, number>>): void {
  const ids = Object.keys(counts).sort();
  h.u32(ids.length);
  for (const id of ids) h.str(id).int(counts[id] ?? 0);
}

function hashList(h: Hasher, list: readonly string[]): void {
  h.u32(list.length);
  for (const id of list) h.str(id);
}

/** The journey's fingerprint: equal seeds and equal plays give equal hashes (with each map's `hashWorld`). */
export function hashJourney(state: JourneyState): string {
  const h = new Hasher();
  h.str(state.journey).str(state.seed).str(state.wayfarer).str(state.colossus).int(state.next);
  hashList(h, state.maps);
  const c = state.carry;
  h.int(c.vitality ?? -1);
  hashList(h, c.boons);
  hashList(h, c.upgrades);
  hashList(h, c.discovered);
  h.u32(state.played.length);
  for (const p of state.played) {
    h.str(p.map).str(p.seed);
    hashSummary(h, p.summary);
  }
  hashCounts(h, state.materials);
  hashList(h, state.memories);
  h.u32(state.end ? END_CODE[state.end] : 0).u32(state.fell ? FALL_CODE[state.fell] : 0);
  return h.digest();
}
