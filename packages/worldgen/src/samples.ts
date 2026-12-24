// Fixed layouts to play and test on, whatever the map data and the seeded assembly do. Modules and bodies arrive as
// arguments and are picked by role, never by id (ADR 0013).
import type { MapModule } from '@ww/shared/schemas';
import type { Assembly } from './assemble';
import type { Bodies } from './checks';
import type { MapShape } from './layout';
import { assembleMap } from './seeded';

/** The Broken Causeway's shape (docs/game/06-maps.md#maps): eight slots, a site one deep and one two deep. */
const CAUSEWAY: Omit<MapShape, 'region'> = {
  id: 'sample_causeway',
  slots: ['start', 'road', 'road', 'narrows', 'road', 'bend', 'arena', 'road'],
  sites: [
    { slot: 2, side: 'either', depth: 1, discovery: 'sample_near_site' },
    { slot: 5, side: 'either', depth: 2, discovery: 'sample_far_site' },
  ],
};

/** The sample causeway, from the first module of each role of `region`. */
export function causeway(region: string, modules: readonly MapModule[], bodies: Bodies): Assembly {
  return assembleMap({ map: { ...CAUSEWAY, region }, modules, ...bodies });
}
