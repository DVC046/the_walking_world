// What the journey hub offers (card M4.D2; docs/game/10-journey.md#sessions, 13-ui-ux.md#screens): the journeys of the
// data, expeditions first in the data's order, then the quick journeys in the order the expeditions walk their maps; each open from the start or once the map it names has
// been reached in another journey (the profile's `maps`), else shown locked with the map that opens it. A journey saved
// between two maps comes first, to continue (app/resume.ts). Rules read the data (`kind`, `unlock`), never an id.
import type { Journey, MapDef } from '@ww/shared/schemas';

export interface JourneyOffer {
  readonly id: string;
  /** Text keys: the journey's name and its words. */
  readonly name: string;
  readonly hint: string;
  readonly kind: Journey['kind'];
  /** Its first map, by id. */
  readonly first: string;
  /** How many maps it walks. */
  readonly maps: number;
  readonly open: boolean;
  /** Locked: the name (a text key) of the map that opens it. */
  readonly needs: string | null;
}

export interface Hub {
  /** The longer journeys (expeditions, later deep ones), then the quick ones: one map each. */
  readonly long: readonly JourneyOffer[];
  readonly quick: readonly JourneyOffer[];
}

/** Whether a journey is open to a profile that has reached `reached`. */
export function isOpen(journey: Pick<Journey, 'unlock'>, reached: readonly string[]): boolean {
  return journey.unlock === 'start' || reached.includes(journey.unlock.reached);
}

export function journeyHub(
  journeys: readonly Journey[],
  reached: readonly string[],
  maps: Readonly<Record<string, Pick<MapDef, 'name'>>>,
): Hub {
  const offers = journeys.map((j): JourneyOffer => {
    const open = isOpen(j, reached);
    const needs =
      open || j.unlock === 'start'
        ? null
        : Object.hasOwn(maps, j.unlock.reached)
          ? (maps[j.unlock.reached]?.name ?? null)
          : null;
    return {
      id: j.id,
      name: j.name,
      hint: j.hint,
      kind: j.kind,
      first: j.maps[0] ?? '',
      maps: j.maps.length,
      open,
      needs,
    };
  });
  const long = offers.filter((o) => o.kind !== 'quick');
  const walked = journeys.filter((j) => j.kind !== 'quick').flatMap((j) => j.maps);
  const at = (o: JourneyOffer) => {
    const i = walked.indexOf(o.first);
    return i < 0 ? walked.length : i;
  };
  // A stable sort: journeys on no expedition's way keep the data's order, after the rest.
  const quick = offers.filter((o) => o.kind === 'quick').sort((a, b) => at(a) - at(b));
  return { long, quick };
}
