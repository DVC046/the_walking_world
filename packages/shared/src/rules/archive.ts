// The Living Archive (docs/game/09-progression.md#the-living-archive): what a map met becomes Archive entries, each
// once, from discovering, never from repeating. One rule for the host's `finishMap` and `buyUpgrade` (M4.D3), read by
// the Archive screen (M4.C3) and the memory's scene (M4.C5). Rules read the data (an enemy's `rank`, a resource's
// `kind`), never an id.
import type { Enemy, Resource } from '../schemas';

/** The Archive's sections, in the order the Archive shows them. */
export const ARCHIVE_SECTIONS = [
  'colossus',
  'creatures',
  'bosses',
  'sites',
  'resources',
  'memories',
] as const;
export type ArchiveSection = (typeof ARCHIVE_SECTIONS)[number];

/**
 * The Archive's entries by section, each in the order first met (the profile's `archive`, M4.D1): `colossus` the
 * upgrades it has taken, `creatures` and `bosses` the Hollow defeated (by rank), `sites` the discoveries found (the
 * runs' `start.discovered`), `resources` those taken or delivered, `memories` those seen.
 */
export type ArchiveBook = { readonly [S in ArchiveSection]: readonly string[] };

export const EMPTY_ARCHIVE: ArchiveBook = {
  colossus: [],
  creatures: [],
  bosses: [],
  sites: [],
  resources: [],
  memories: [],
};

/** Counts by content id. */
type Counts = Readonly<Record<string, number>>;

/**
 * What a map met. A map's summary fits it (game-core's `MapSummary`, a saved journey's played summaries); an
 * upgrade bought passes `{ upgrades: [id] }`. Absent: nothing of that kind.
 */
export interface ArchiveSource {
  /** Hollow defeated by enemy id. */
  readonly defeatedKinds?: Counts;
  /** Discovery ids found. */
  readonly found?: readonly string[];
  /** Memory ids a site gave. */
  readonly memories?: readonly string[];
  /** Resources kept by id: materials taken, relics delivered. */
  readonly materials?: Counts;
  /** Resonance fragments taken: the resources of kind `fragment` are met. */
  readonly fragments?: number;
  /** Upgrades the colossus has taken. */
  readonly upgrades?: readonly string[];
}

/** What the rule reads of the content (the registry's `ENEMIES_BY_ID` and `RESOURCES_BY_ID` fit). */
export interface ArchiveContent {
  readonly enemies: Readonly<Record<string, Pick<Enemy, 'rank'>>>;
  readonly resources: Readonly<Record<string, Pick<Resource, 'kind'>>>;
}

export interface ArchiveEntry {
  readonly section: ArchiveSection;
  readonly id: string;
}

/** The Archive after a map, and what it added, in order. */
export interface ArchiveGain {
  readonly book: ArchiveBook;
  /** The new entries, by section in the Archive's order, each in the order met. */
  readonly added: readonly ArchiveEntry[];
  /**
   * The memories this map triggers, in order: those its sites gave that the Archive did not hold. Each plays once
   * (M4.C5); a memory given again (a `once: journey` shrine woken on a later journey) triggers nothing.
   */
  readonly memories: readonly string[];
}

/** The ids met of each section, in the order the source holds them. */
function met(source: ArchiveSource, content: ArchiveContent): Record<ArchiveSection, string[]> {
  const out: Record<ArchiveSection, string[]> = {
    colossus: [...(source.upgrades ?? [])],
    creatures: [],
    bosses: [],
    sites: [...(source.found ?? [])],
    resources: [],
    memories: [...(source.memories ?? [])],
  };
  for (const [id, n] of Object.entries(source.defeatedKinds ?? {})) {
    if (n <= 0) continue;
    const rank = Object.hasOwn(content.enemies, id) ? content.enemies[id]?.rank : undefined;
    out[rank === 'boss' ? 'bosses' : 'creatures'].push(id);
  }
  for (const [id, n] of Object.entries(source.materials ?? {})) if (n > 0) out.resources.push(id);
  if ((source.fragments ?? 0) > 0)
    for (const [id, r] of Object.entries(content.resources))
      if (r.kind === 'fragment') out.resources.push(id);
  return out;
}

/**
 * The Archive after what a map met: each id not yet in its section joins it, once (an id met twice in one source,
 * or met again by a later or a replayed summary, adds nothing). The book given is not changed.
 */
export function archiveGains(book: ArchiveBook, source: ArchiveSource, content: ArchiveContent): ArchiveGain {
  const ids = met(source, content);
  const next = {} as Record<ArchiveSection, readonly string[]>;
  const added: ArchiveEntry[] = [];
  for (const section of ARCHIVE_SECTIONS) {
    const have = book[section];
    const grown = [...have];
    for (const id of ids[section]) {
      if (grown.includes(id)) continue;
      grown.push(id);
      added.push({ section, id });
    }
    next[section] = grown.length === have.length ? have : grown;
  }
  const memories = added.filter((e) => e.section === 'memories').map((e) => e.id);
  return { book: next, added, memories };
}

/** The Archive after each source in order (a journey's played summaries), with everything they added. */
export function archiveAll(
  book: ArchiveBook,
  sources: readonly ArchiveSource[],
  content: ArchiveContent,
): ArchiveGain {
  let now = book;
  const added: ArchiveEntry[] = [];
  const memories: string[] = [];
  for (const source of sources) {
    const gain = archiveGains(now, source, content);
    now = gain.book;
    added.push(...gain.added);
    memories.push(...gain.memories);
  }
  return { book: now, added, memories };
}
