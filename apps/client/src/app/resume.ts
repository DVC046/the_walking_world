// The journey to resume (card M3.D1, ADR 0025, docs/systems/expedition.md#saved-between-maps): the flow's journey saved
// at the rest between two maps and cleared when it ends, and the title's Continue that plays it again from its next
// map's start. A save is game-core's `JourneyState` as it is (types only here: the title's chunk stays light).
import type { JourneyState } from '@ww/game-core';
import type { SavedJourney } from '@ww/shared/schemas';
import { finishJourney, finishMap, useSaves } from '../platform/host';
import { type JourneyOutcome, useFlow } from './flow';

/** The two shapes agree: a saved journey is a journey to play, and a journey played (read only) one to save. */
type Frozen<T> = T extends readonly (infer U)[]
  ? readonly Frozen<U>[]
  : T extends object
    ? { readonly [K in keyof T]: Frozen<T[K]> }
    : T;
const toPlay = (saved: SavedJourney): JourneyState => saved;
const toSave = (journey: JourneyState): Frozen<SavedJourney> => journey;

/** The flow's journey end as the host's. */
const HOST_OUTCOME = { completed: 'completed', fallen: 'lost', left: 'abandoned' } as const;

/** What the title's Continue shows: the map to come of how many, or nothing saved. */
export function resumeAt(saved: SavedJourney | null): { at: number; of: number } | null {
  return saved ? { at: saved.next + 1, of: saved.maps.length } : null;
}

/** Continue (the title): the saved journey's next map, from its start, with what the maps before carried. */
export function resume(): void {
  const saved = useSaves.getState().journey;
  if (!saved) return;
  useFlow.setState({ screen: 'play', journey: toPlay(saved), journeyed: true, rest: null, result: null });
}

/**
 * Keeps the save in step with the flow, for the visit: the journey at the rest is saved; a journey's end (its last
 * map, a fall, Leave) and a new journey begun clear it. Returns the unsubscribe.
 */
export function keepJourney(): () => void {
  return useFlow.subscribe((now, before) => {
    if (now.screen === 'rest' && now.journey && now.journey !== before.journey) {
      void finishMap(toSave(now.journey) as SavedJourney);
    } else if (now.screen === 'result' && before.screen !== 'result' && before.journey) {
      const outcome: JourneyOutcome = now.result?.outcome ?? 'left';
      void finishJourney({ journey: before.journey.journey, outcome: HOST_OUTCOME[outcome] });
    } else if (now.journeys !== before.journeys) {
      const saved = useSaves.getState().journey;
      if (saved) void finishJourney({ journey: saved.journey, outcome: 'abandoned' });
    }
  });
}
