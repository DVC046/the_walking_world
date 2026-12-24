// The map's sites in the world (docs/systems/exploration.md#sites, docs/game/05-exploration.md#sites): each site's
// discovery, the channel held there, whether it was found this map, its guard; and what the sites gave, for the
// pickups (M2.A3), the boon offer (M4) and the profile (the journey writes what was found).
import type { Vec2 } from '@ww/shared';
import type { Discovery, Enemy } from '@ww/shared/schemas';
import type { Hasher } from '../hash';

/** What the simulation needs of a map's site; worldgen's `MapSite` fits it as it is. */
export interface SimSite {
  /** Its index in the map definition's `sites`: the `subject` of its events. */
  readonly index: number;
  readonly discovery: string;
  /** An enemy's id, or null: the guard spawned on approach. */
  readonly guard: string | null;
  /** The centre of its `S` cell: interaction is measured from here. */
  readonly at: Vec2;
  /** Where its guard stands (`g`), when its module marks one; else at the site. */
  readonly post: Vec2 | null;
}

/** A resource a site gave: how many (rolled within the reward's range). */
export interface SiteGain {
  readonly resource: string;
  readonly amount: number;
}

export interface SiteState {
  readonly site: SimSite;
  readonly def: Discovery;
  /** The profile found it before this run: a once-per-profile site gives only its common rewards. */
  readonly known: boolean;
  /** Steps of channel held so far; at the discovery's `channel` it is found. Letting go keeps it; a hit restarts it. */
  progress: number;
  /** Found on this map: nothing more to take. */
  found: boolean;
  /** Its guard's kind in the Hollow table (−1: none); its slot while it lives (−1: not yet, never, or fallen). */
  readonly guardKind: number;
  guardSlot: number;
  guardSpawned: boolean;
  /** What it gave when found. */
  readonly gained: SiteGain[];
}

export interface SitesState {
  /** In the map's order; a site whose discovery the content lacks is left out (the worldgen samples' placeholders). */
  readonly list: SiteState[];
  /** The site the Wayfarer channels now (an index into `list`), −1: none. */
  channel: number;
  /** Discovery ids found on this map, in order (the profile's `archive.discovered` takes them). */
  readonly found: string[];
  /** Memory ids the sites gave, in order. */
  readonly memories: string[];
  /** Boon offers the sites gave, for the Resonator to make (M4). */
  boonOffers: number;
}

export function createSitesState(list: SiteState[]): SitesState {
  return { list, channel: -1, found: [], memories: [], boonOffers: 0 };
}

export function hashSites(h: Hasher, state: SitesState): void {
  h.u32(state.list.length).int(state.channel).int(state.boonOffers);
  for (const s of state.list) {
    h.int(s.site.index).int(s.progress).bool(s.found).bool(s.guardSpawned).int(s.guardSlot);
    h.u32(s.gained.length);
    for (const g of s.gained) h.str(g.resource).int(g.amount);
  }
  h.u32(state.found.length);
  for (const id of state.found) h.str(id);
  h.u32(state.memories.length);
  for (const id of state.memories) h.str(id);
}

/**
 * The map's sites with their discoveries from the content, `known` from the ids the profile found before; each guard's
 * enemy joins `enemies` (the Hollow table's kinds) when it is not there yet. Returns the sites and how many guards they
 * bring (room the table must keep beside the encounter's cap). Throws on a guard the content lacks.
 */
export function buildSites(
  sites: readonly SimSite[],
  content: {
    readonly discoveries: Readonly<Record<string, Discovery>>;
    readonly enemies: Readonly<Record<string, Enemy>>;
  },
  discovered: readonly string[],
  enemies: Enemy[],
): { list: SiteState[]; guards: number } {
  const list: SiteState[] = [];
  let guards = 0;
  for (const site of sites) {
    const def = Object.hasOwn(content.discoveries, site.discovery)
      ? content.discoveries[site.discovery]
      : undefined;
    if (!def) continue;
    let guardKind = -1;
    if (site.guard !== null) {
      const enemy = Object.hasOwn(content.enemies, site.guard) ? content.enemies[site.guard] : undefined;
      if (!enemy) throw new RangeError(`createWorld: no enemy "${site.guard}" in the content`);
      guardKind = enemies.findIndex((e) => e.id === enemy.id);
      if (guardKind < 0) guardKind = enemies.push(enemy) - 1;
      guards++;
    }
    list.push({
      site,
      def,
      known: discovered.includes(def.id),
      progress: 0,
      found: false,
      guardKind,
      guardSlot: -1,
      guardSpawned: false,
      gained: [],
    });
  }
  return { list, guards };
}
