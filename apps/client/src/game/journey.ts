// A journey on screen (card M3.C1, docs/systems/expedition.md#on-screen): the title's journey started from the data, its
// next map as the play screen's sample, and a map's end moved on in game-core's journey: the rest between maps, or the
// journey's result. No three, no React: the flow store holds what this returns (app/flow.ts).
import {
  finishMap,
  type JourneyState,
  journeySummary,
  leaveJourney,
  mapOptions,
  mapResult,
  nextMap,
  startJourney,
  type World,
} from '@ww/game-core';
import {
  COLOSSI,
  JOURNEYS,
  JOURNEYS_BY_ID,
  MAPS_BY_ID,
  MODULES,
  RESOURCES_BY_ID,
  WAYFARERS,
} from '@ww/game-data';
import { type Profile, STEPS_PER_SECOND } from '@ww/shared/schemas';
import { type JourneyResult, journeySeed, type RestView, stonesOf } from '../app/flow';
import { keepMap } from '../app/resume';
import { currentProfile } from '../platform/host';
import { isIconName } from '../ui/kit/icons';
import { withLessons } from './lessons/teach';
import { GAME_CONTENT, type Sample } from './sample';

/**
 * The journey the title's first Begin starts (the awakening's, before the journey hub opens; card M4.D2): the first
 * expedition open from the start, else the first journey open from the start.
 */
export function defaultJourney(): string | undefined {
  const open = JOURNEYS.filter((j) => j.unlock === 'start');
  return (open.find((j) => j.kind === 'expedition') ?? open[0])?.id;
}

/**
 * The `n`th journey begun this visit: the one chosen in the hub, else the default (development: `&journey=<id>`
 * another) on `&seed=` or the visit's nth seed, before its first map, with the profile's upgrades and the discoveries
 * it found (a once-per-profile site keeps its rare reward); or the problems that stopped it.
 */
export function beginJourney(
  search: string,
  n: number,
  profile: Pick<Profile, 'upgrades' | 'archive'> = currentProfile(),
  chosen: string | null = null,
): JourneyState | { problems: string[] } {
  const params = new URLSearchParams(search);
  const asked = import.meta.env.DEV ? params.get('journey') : null;
  const id = asked || chosen || defaultJourney();
  const def = id && Object.hasOwn(JOURNEYS_BY_ID, id) ? JOURNEYS_BY_ID[id] : undefined;
  const wayfarer = WAYFARERS[0];
  const colossus = COLOSSI[0];
  if (!def) return { problems: [`no journey '${id ?? ''}'`] };
  if (!wayfarer || !colossus) return { problems: ['the content has no wayfarer or no colossus'] };
  const seed = params.get('seed') || journeySeed(n) || 'journey';
  return startJourney(def, seed, {
    wayfarer: wayfarer.id,
    colossus: colossus.id,
    upgrades: profile.upgrades,
    discovered: profile.archive.sites,
  });
}

/**
 * The journey's next map as the play screen's sample: built by its seed, its look and name, the start it carries, and
 * the first journey's lessons the profile has not seen (card M5.C5).
 */
export function journeySample(
  state: JourneyState,
  profile: Pick<Profile, 'lessons'> = currentProfile(),
): Sample | { problems: string[] } {
  const built = mapOptions(state, GAME_CONTENT, { maps: MAPS_BY_ID, modules: MODULES });
  const next = nextMap(state);
  if (!built.options || !next) return { problems: [...built.problems] };
  const def = MAPS_BY_ID[next.map];
  return {
    name: next.map,
    options: withLessons(built.options, profile.lessons),
    look: def ? { sky: def.sky, landmark: def.landmark, gate: def.gate } : null,
    title: def?.name ?? null,
    layout: 'seeded',
    crowd: null,
  };
}

/** The kit's icon for a resource: its own (ashstone), its kind's (a relic), else gathering's. */
function resourceIcon(id: string): string {
  if (isIconName(id)) return id;
  return RESOURCES_BY_ID[id]?.kind === 'relic' ? 'relic' : 'gather';
}

/** The journey's result: how it ended and its counts over every map played; the zones as the last map left them. */
export function journeyResult(state: JourneyState, world: World): JourneyResult {
  const s = journeySummary(state);
  const last = state.played.at(-1)?.map;
  const c = world.colossus;
  return {
    outcome: s.end ?? 'left',
    ...(s.fell ? { fell: s.fell } : {}),
    map: (last && MAPS_BY_ID[last]?.name) || null,
    seconds: Math.floor(s.steps / STEPS_PER_SECOND),
    defeated: s.defeated,
    lifted: s.lifted,
    zonesBroken: s.zonesBroken,
    vitality: s.vitality ?? Math.max(0, Math.ceil(c.vitality)),
    maxVitality: c.maxVitality,
    zones: c.zones.map((z) => ({ zone: z.zone, broken: z.broken })),
  };
}

/** Whether a journey ended plays the ending before its result: an expedition completed. */
export function endsStory(journey: Pick<JourneyState, 'kind' | 'end'>): boolean {
  return journey.kind === 'expedition' && journey.end === 'completed';
}

/** After a map: the journey moved on, and the rest before its next map or, ended, its result. */
export type AfterMap =
  | { readonly journey: JourneyState; readonly rest: RestView }
  | { readonly journey: JourneyState; readonly result: JourneyResult; readonly ending: boolean };

/**
 * The journey after the map `world` played: ended (the map's end) or not (left from the pause), handed to the host
 * (app/resume.ts `keepMap`); completed with a map still to come, the rest's view of what it counted and what comes
 * next; else the journey's result, after the ending when an expedition was completed (card M4.C4: the Black Gate's,
 * the MVP's one expedition; docs/game/02-story.md#chapters).
 */
export function afterMap(state: JourneyState, world: World): AfterMap {
  const map = state.maps[state.next] ?? '';
  const journey = finishMap(state, mapResult(world));
  void keepMap(journey);
  const upcoming = nextMap(journey);
  if (journey.end !== null || !upcoming)
    return { journey, result: journeyResult(journey, world), ending: endsStory(journey) };
  const s = journey.played.at(-1)?.summary;
  return {
    journey,
    rest: {
      map: MAPS_BY_ID[map]?.name ?? map,
      seconds: Math.floor((s?.steps ?? 0) / STEPS_PER_SECOND),
      defeated: s?.defeated ?? 0,
      found: world.sites.found.length,
      materials: Object.entries(s?.materials ?? {})
        .filter(([, count]) => count > 0)
        .map(([id, count]) => ({
          id,
          name: RESOURCES_BY_ID[id]?.name ?? id,
          icon: resourceIcon(id),
          count,
        })),
      vitality: journey.carry.vitality ?? world.colossus.maxVitality,
      maxVitality: world.colossus.maxVitality,
      next: MAPS_BY_ID[upcoming.map]?.name ?? upcoming.map,
      sky: MAPS_BY_ID[upcoming.map]?.sky ?? 'dusk',
      stones: stonesOf(journey.maps.length, journey.next),
      left: journeyResult(leaveJourney(journey), world),
    },
  };
}
