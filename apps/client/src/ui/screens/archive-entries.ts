// What the Living Archive shows (card M4.C3; docs/game/09-progression.md#the-living-archive): each section's entries
// from the data, in the data's order, each known when the profile's Archive holds it (the shared rule writes it,
// packages/shared/src/rules/archive.ts), else a silhouette with the section's hint. The colossus heads its own section,
// always known; its upgrades follow. Rules read the data (a Hollow's `rank`), never an id.
import { COLOSSI, DISCOVERIES, ENEMIES, MEMORIES, RESOURCES, UPGRADES } from '@ww/game-data';
import { ARCHIVE_SECTIONS, type ArchiveBook, type ArchiveSection } from '@ww/shared/rules/archive';
import { enemyIcon, type IconName, memoryIcon, resourceIcon, siteIcon, upgradeIcon } from '../kit/icons';

export interface ArchiveItem {
  readonly id: string;
  /** Text keys: the entry's name and its words (the data's `hint`). */
  readonly name: string;
  readonly hint: string;
  readonly icon: IconName;
  readonly known: boolean;
  /** The colossus itself, not an upgrade. */
  readonly colossus?: true;
  /** A memory's lines (text keys), for its replay. */
  readonly lines?: readonly string[];
}

interface Source {
  readonly id: string;
  readonly name: string;
  readonly hint: string;
}

const item = (book: ArchiveBook, section: ArchiveSection, e: Source, icon: IconName): ArchiveItem => ({
  id: e.id,
  name: e.name,
  hint: e.hint,
  icon,
  known: book[section].includes(e.id),
});

/** A section's entries, in the data's order. */
export function archiveItems(book: ArchiveBook, section: ArchiveSection): ArchiveItem[] {
  switch (section) {
    case 'colossus':
      return [
        ...COLOSSI.map((c) => ({
          id: c.id,
          name: c.name,
          hint: c.hint,
          icon: 'colossus' as const,
          known: true,
          colossus: true as const,
        })),
        ...UPGRADES.map((u) => item(book, section, u, upgradeIcon(u))),
      ];
    case 'creatures':
    case 'bosses':
      return ENEMIES.filter((e) => (e.rank === 'boss') === (section === 'bosses')).map((e) =>
        item(book, section, e, enemyIcon(e.id, e.rank)),
      );
    case 'sites':
      return DISCOVERIES.map((d) => item(book, section, d, siteIcon(d.kind)));
    case 'resources':
      return RESOURCES.map((r) => item(book, section, r, resourceIcon(r.id, r.kind)));
    case 'memories':
      return MEMORIES.map((m) => ({ ...item(book, section, m, memoryIcon(m.id)), lines: m.lines }));
  }
}

/** Every section's entries, and how many of them are known. */
export function archiveView(
  book: ArchiveBook,
): Record<ArchiveSection, { items: ArchiveItem[]; known: number }> {
  const out = {} as Record<ArchiveSection, { items: ArchiveItem[]; known: number }>;
  for (const section of ARCHIVE_SECTIONS) {
    const items = archiveItems(book, section);
    out[section] = { items, known: items.filter((i) => i.known).length };
  }
  return out;
}
