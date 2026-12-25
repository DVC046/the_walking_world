// A map's objective and its end (docs/systems/journey.md#the-end-of-a-map, docs/game/10-journey.md#ending-a-journey):
// what the map counts while it runs, the Wayfarer's fall and lift, and the summary written when it ends.
import type { Hasher } from '../hash';

/** How a map ended: the colossus reached its end with the Wayfarer beside it, or something fell. */
export type MapOutcome = 'completed' | 'fallen';
/** What fell: the colossus (no vitality), or the Wayfarer with no core energy to lift them. */
export type MapFall = 'colossus' | 'wayfarer';

/** The map's summary (the result screen and the sanctuary read it). */
export interface MapSummary {
  readonly outcome: MapOutcome;
  /** What fell, for a fallen map. */
  readonly fell?: MapFall;
  /** The step it ended in. */
  readonly steps: number;
  /** Hollow defeated. */
  readonly defeated: number;
  /** Times the colossus lifted the fallen Wayfarer. */
  readonly lifted: number;
  /** Zones that broke (a zone mended and broken again counts twice). */
  readonly zonesBroken: number;
  /** The colossus's vitality left, whole. */
  readonly vitality: number;
  /** Resonance fragments taken (they fill the Resonator; gone at the journey's end). */
  readonly fragments: number;
  /**
   * What the map keeps, by resource id in id order: materials taken and relics delivered, counted however the map
   * ended (docs/game/09-progression.md#resources). A relic still carried when it ends is not delivered.
   */
  readonly materials: Readonly<Record<string, number>>;
  /** Hollow defeated by enemy id, in id order (the Living Archive's creatures: `@ww/shared/rules/archive`). */
  readonly defeatedKinds: Readonly<Record<string, number>>;
  /** Discovery ids the map's sites gave, in the order found (`world.sites.found`). */
  readonly found: readonly string[];
  /** Memory ids the map's sites gave, in order (`world.sites.memories`). */
  readonly memories: readonly string[];
}

export interface ObjectiveState {
  /** The step the Wayfarer fell (−1: standing). */
  fellAt: number;
  /** The step it is lifted (−1: no lift under way). */
  liftAt: number;
  defeated: number;
  /**
   * Hollow defeated by enemy id. Not hashed: a tally of `hollow_died` whose sum, `defeated`, is hashed, of Hollow the
   * hash covered while they lived.
   */
  kinds: Record<string, number>;
  lifted: number;
  zonesBroken: number;
  /** Written once, when the map ends. */
  summary: MapSummary | null;
}

export function createObjective(): ObjectiveState {
  return { fellAt: -1, liftAt: -1, defeated: 0, kinds: {}, lifted: 0, zonesBroken: 0, summary: null };
}

/** Counts in id order, as the summary keeps them. */
export function sortedCounts(counts: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of Object.keys(counts).sort()) out[id] = counts[id] ?? 0;
  return out;
}

const OUTCOME_CODE = { completed: 1, fallen: 2 } as const;
const FALL_CODE = { colossus: 1, wayfarer: 2 } as const;

export function hashObjective(h: Hasher, o: ObjectiveState): void {
  h.int(o.fellAt).int(o.liftAt).int(o.defeated).int(o.lifted).int(o.zonesBroken);
  const s = o.summary;
  if (!s) {
    h.u32(0);
    return;
  }
  h.u32(OUTCOME_CODE[s.outcome])
    .u32(s.fell ? FALL_CODE[s.fell] : 0)
    .int(s.steps)
    .int(s.defeated)
    .int(s.lifted)
    .int(s.zonesBroken)
    .int(s.vitality)
    .int(s.fragments);
  const ids = Object.keys(s.materials);
  h.u32(ids.length);
  for (const id of ids) h.str(id).int(s.materials[id] ?? 0);
}
