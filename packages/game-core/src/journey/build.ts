// A journey's next map as a world to play (docs/systems/journey.md#a-journey): the map built by worldgen from its
// definition and the region's modules on the map's own seed, its script, and the start the journey carries.
import type { MapDef, MapModule } from '@ww/shared/schemas';
import { assembleMap, type WalkMap } from '@ww/worldgen';
import type { Content, WorldOptions, WorldStart } from '../world';
import { type JourneyState, nextMap } from './state';

/** The maps a journey names and the modules they are built from (the generated registry's `MAPS_BY_ID`, `MODULES`). */
export interface JourneyWorld {
  readonly maps: Readonly<Record<string, MapDef>>;
  readonly modules: readonly MapModule[];
}

export type MapOptions =
  | { readonly options: WorldOptions & { readonly map: WalkMap }; readonly problems: readonly [] }
  | { readonly options: null; readonly problems: readonly string[] };

/** The start of the journey's next map: who walks it and what the maps before carried in. */
export function journeyStart(state: JourneyState): WorldStart {
  const c = state.carry;
  return {
    wayfarer: state.wayfarer,
    colossus: state.colossus,
    upgrades: [...c.upgrades],
    boons: [...c.boons],
    ...(c.vitality === null ? {} : { vitality: c.vitality }),
    discovered: [...c.discovered],
  };
}

/**
 * The world options of the journey's next map, built by its seed (the same seed, the same map), or the problems that
 * stopped it: an ended journey, a map or a body the content lacks, a map worldgen could not build or check.
 */
export function mapOptions(state: JourneyState, content: Content, world: JourneyWorld): MapOptions {
  const next = nextMap(state);
  if (!next) return { options: null, problems: [`journey ${state.journey} has no map left to play`] };
  const def = Object.hasOwn(world.maps, next.map) ? world.maps[next.map] : undefined;
  const wayfarer = Object.hasOwn(content.wayfarers, state.wayfarer)
    ? content.wayfarers[state.wayfarer]
    : undefined;
  const colossus = Object.hasOwn(content.colossi, state.colossus)
    ? content.colossi[state.colossus]
    : undefined;
  if (!def || !wayfarer || !colossus)
    return {
      options: null,
      problems: [`journey ${state.journey}: no map ${next.map}, wayfarer or colossus`],
    };
  const built = assembleMap({ map: def, modules: world.modules, seed: next.seed, wayfarer, colossus });
  if (!built.map || built.problems.length)
    return { options: null, problems: [`map ${next.map}: ${built.problems.join('; ')}`] };
  return {
    options: {
      map: { ...built.map, encounter: def.encounter },
      content,
      seed: next.seed,
      start: journeyStart(state),
    },
    problems: [],
  };
}
