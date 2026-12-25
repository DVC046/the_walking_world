// The journey to resume (card M3.D1, ADR 0025, docs/systems/expedition.md#saved-between-maps): every map's end handed
// to the host (what it gave joins the profile, M4.D3; the journey saved at the rest between two maps), the save cleared
// when the journey ends, and the journey hub's Continue (card M4.D2) that plays it again from its next map's start. A save is game-core's
// `JourneyState` as it is (types only here: the title's chunk stays light).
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

/** What the hub's Continue shows: the map to come of how many, or nothing saved. */
export function resumeAt(saved: SavedJourney | null): { at: number; of: number } | null {
  return saved ? { at: saved.next + 1, of: saved.maps.length } : null;
}

/**
 * Continue (the hub): the saved journey's next map, from its start, with what the maps before carried; Again after it
 * begins the same journey anew.
 */
export function resume(): void {
  const saved = useSaves.getState().journey;
  if (!saved) return;
  useFlow.setState({
    screen: 'play',
    chosen: saved.journey,
    journey: toPlay(saved),
    journeyed: true,
    rest: null,
    result: null,
  });
}

/**
 * A map of the journey has ended, however (its last, a fall, Leave from the pause too): `journey` is the journey after
 * it (game/journey.ts `afterMap`). The host keeps what the map gave, and the journey when it stands between two maps;
 * the promise settles once it has (the host downloads the content the first time). The memories the map triggered
 * (card M4.C5: a site gave them and the Archive did not hold them) go to the flow, which plays them before the rest or
 * the result.
 */
export async function keepMap(journey: JourneyState): Promise<void> {
  const kept = await finishMap(toSave(journey) as SavedJourney);
  if (kept.memories.length > 0) useFlow.getState().remember(kept.memories);
}

/**
 * Keeps the save in step with the flow, for the visit: a journey's end (its last map, a fall, Leave) and a new journey
 * begun clear it. Returns the unsubscribe.
 */
export function keepJourney(): () => void {
  return useFlow.subscribe((now, before) => {
    if (now.screen === 'result' && before.screen !== 'result' && before.journey) {
      const outcome: JourneyOutcome = now.result?.outcome ?? 'left';
      void finishJourney({ journey: before.journey.journey, outcome: HOST_OUTCOME[outcome] });
    } else if (now.journeys !== before.journeys) {
      const saved = useSaves.getState().journey;
      if (saved) void finishJourney({ journey: saved.journey, outcome: 'abandoned' });
    }
  });
}
