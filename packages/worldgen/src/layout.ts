// Which modules a map is made of (docs/systems/worldgen.md#the-fixed-layout). For now a fixed choice: the first
// module of each role in the map's region (by id), none mirrored but the side modules west of the route; sites on
// the side the slot's module opens to (east first). The seeded choice, by weight and with coins, replaces this
// with M2.A6. Modules are picked by role and region, never by id (ADR 0013).
import type { MapDef, MapModule } from '@ww/shared/schemas';
import { type Assembly, assembleLayout, type Layout, type SideChain } from './assemble';
import type { Bodies } from './checks';
import type { Side } from './map';
import { doorsOf, type Placement } from './orient';

/** What the layout reads of a map definition. */
export type MapShape = Pick<MapDef, 'id' | 'region' | 'slots' | 'sites'>;

/** A site at the end of a chain is in one of these; the fixed choice takes them in turn, site by site. */
const END_ROLES = ['pocket', 'clearing'] as const;

export interface LayoutChoice {
  readonly layout: Layout | null;
  readonly problems: string[];
}

/** The fixed layout of a map: the first module of every role, in a stable order whatever order they come in. */
export function fixedLayout(map: MapShape, modules: readonly MapModule[]): LayoutChoice {
  const problems: string[] = [];
  const pool = modules.filter((m) => m.region === map.region).sort((a, b) => (a.id < b.id ? -1 : 1));
  const first = (role: MapModule['role']): MapModule | undefined => pool.find((m) => m.role === role);

  const slots: Placement[] = [];
  map.slots.forEach((role, i) => {
    const module = first(role);
    if (module) slots.push({ module, mirrored: false });
    else problems.push(`slot ${i}: no ${role} module in ${map.region}`);
  });
  if (problems.length) return { layout: null, problems };

  const sides: SideChain[] = [];
  map.sites.forEach((site, index) => {
    const beside = slots[site.slot];
    if (!beside) {
      problems.push(`site ${index} sits beside slot ${site.slot}, which the map does not have`);
      return;
    }
    const doors = doorsOf(beside);
    const side: Side | undefined =
      site.side === 'either' ? (['e', 'w'] as const).find((d) => doors.includes(d)) : site.side;
    if (!side || !doors.includes(side)) {
      problems.push(
        `site ${index}: ${beside.module.id} at slot ${site.slot} opens no door to the ${site.side === 'either' ? 'side' : site.side}`,
      );
      return;
    }
    const canyon = first('canyon');
    const end =
      first(END_ROLES[index % END_ROLES.length] as MapModule['role']) ?? END_ROLES.map(first).find(Boolean);
    if (!end || (site.depth > 1 && !canyon)) {
      problems.push(`site ${index}: no ${end ? 'canyon' : 'pocket or clearing'} module in ${map.region}`);
      return;
    }
    const mirrored = side === 'w';
    const chain = [...Array.from({ length: site.depth - 1 }, () => canyon as MapModule), end];
    sides.push({
      slot: site.slot,
      side,
      modules: chain.map((module) => ({ module, mirrored })),
      site: { index, discovery: site.discovery, guard: site.guard },
    });
  });
  return { layout: { id: map.id, slots, sides }, problems };
}

export interface AssembleOptions extends Bodies {
  readonly map: MapShape;
  readonly modules: readonly MapModule[];
}

/**
 * A map from its definition and the region's modules, checked for the bodies that walk it. A choice that cannot be
 * built gives no map; one that can gives the map and whatever its checks found.
 */
export function assembleMap({ map, modules, wayfarer, colossus }: AssembleOptions): Assembly {
  const choice = fixedLayout(map, modules);
  if (!choice.layout) return { map: null, problems: choice.problems };
  const built = assembleLayout(choice.layout, { wayfarer, colossus });
  return { map: built.map, problems: [...choice.problems, ...built.problems] };
}
