import { DISCOVERIES, ENEMIES, MEMORIES, RESOURCES, UPGRADES } from '@ww/game-data';
import { ARCHIVE_SECTIONS, EMPTY_ARCHIVE } from '@ww/shared/rules/archive';
import { describe, expect, it } from 'vitest';
import { archiveItems, archiveView } from './archive-entries';

describe('the entries of the Living Archive', () => {
  it('an empty Archive knows only the colossus; every other entry is a silhouette', () => {
    const view = archiveView(EMPTY_ARCHIVE);
    expect(Object.keys(view)).toEqual([...ARCHIVE_SECTIONS]);
    expect(view.colossus.known).toBe(1);
    expect(view.colossus.items[0]).toMatchObject({ colossus: true, known: true, icon: 'colossus' });
    for (const section of ARCHIVE_SECTIONS.filter((s) => s !== 'colossus'))
      expect(view[section].known).toBe(0);
  });

  it('shows every entry of the data once, the bosses apart from the creatures', () => {
    const ids = (s: (typeof ARCHIVE_SECTIONS)[number]) => archiveItems(EMPTY_ARCHIVE, s).map((i) => i.id);
    expect(ids('colossus').slice(1)).toEqual(UPGRADES.map((u) => u.id));
    expect([...ids('creatures'), ...ids('bosses')].sort()).toEqual(ENEMIES.map((e) => e.id).sort());
    expect(ids('bosses').length).toBeGreaterThan(0);
    for (const id of ids('bosses')) expect(ENEMIES.find((e) => e.id === id)?.rank).toBe('boss');
    expect(ids('sites')).toEqual(DISCOVERIES.map((d) => d.id));
    expect(ids('resources')).toEqual(RESOURCES.map((r) => r.id));
    expect(ids('memories')).toEqual(MEMORIES.map((m) => m.id));
  });

  it('knows what the profile holds, by section, and gives a memory its lines', () => {
    const memory = MEMORIES[0];
    const creature = ENEMIES.find((e) => e.rank !== 'boss');
    if (!memory || !creature) throw new Error('the data has a memory and a creature');
    const book = { ...EMPTY_ARCHIVE, creatures: [creature.id], memories: [memory.id] };
    const view = archiveView(book);
    expect(view.creatures.items.filter((i) => i.known).map((i) => i.id)).toEqual([creature.id]);
    expect(view.memories.items[0]).toMatchObject({ known: true, lines: memory.lines });
    // An id held in another section is not this one's.
    expect(archiveView({ ...EMPTY_ARCHIVE, sites: [creature.id] }).creatures.known).toBe(0);
  });
});
