import { describe, expect, it } from 'vitest';
import { SavedJourney } from '../schemas/profile';
import { type ArchiveContent, type ArchiveSource, archiveAll, archiveGains, EMPTY_ARCHIVE } from './archive';

// The MVP's ranks and kinds as their data has them (packages/game-data/data/enemies, resources).
const content: ArchiveContent = {
  enemies: {
    hollowling: { rank: 'common' },
    ravager: { rank: 'common' },
    hollow_stalker: { rank: 'elite' },
    ashen_maw: { rank: 'boss' },
  },
  resources: {
    ashstone: { kind: 'material' },
    relic_parts: { kind: 'material' },
    crystal_lens: { kind: 'relic' },
    resonance_fragment: { kind: 'fragment' },
  },
};

/** The causeway crossed: Hollow defeated, the shrine woken with its memory, ash stone taken. */
const causeway: ArchiveSource = {
  defeatedKinds: { hollowling: 40, ravager: 6 },
  found: ['forgotten_shrine'],
  memories: ['the_keepers_hands'],
  materials: { ashstone: 9 },
  fragments: 22,
};

/** The ravine: the hidden workshop opened and its lens carried home past the Stalker. */
const ravine: ArchiveSource = {
  defeatedKinds: { hollow_stalker: 1, hollowling: 50 },
  found: ['hidden_workshop'],
  memories: [],
  materials: { crystal_lens: 1, relic_parts: 4 },
  fragments: 0,
};

describe('the Living Archive (M4.A5)', () => {
  it('turns what a map met into entries by section, in the order met', () => {
    const gain = archiveGains(EMPTY_ARCHIVE, causeway, content);
    expect(gain.book).toEqual({
      colossus: [],
      creatures: ['hollowling', 'ravager'],
      bosses: [],
      sites: ['forgotten_shrine'],
      resources: ['ashstone', 'resonance_fragment'],
      memories: ['the_keepers_hands'],
    });
    expect(gain.added.map((e) => `${e.section}:${e.id}`)).toEqual([
      'creatures:hollowling',
      'creatures:ravager',
      'sites:forgotten_shrine',
      'resources:ashstone',
      'resources:resonance_fragment',
      'memories:the_keepers_hands',
    ]);
    expect(gain.memories).toEqual(['the_keepers_hands']);
  });

  it('keeps each entry once: a later map adds only what is new', () => {
    const first = archiveGains(EMPTY_ARCHIVE, causeway, content);
    const second = archiveGains(first.book, ravine, content);
    expect(second.added.map((e) => `${e.section}:${e.id}`)).toEqual([
      'creatures:hollow_stalker',
      'sites:hidden_workshop',
      'resources:crystal_lens',
      'resources:relic_parts',
    ]);
    expect(second.book.creatures).toEqual(['hollowling', 'ravager', 'hollow_stalker']);
    expect(second.memories).toEqual([]);
  });

  it('adds nothing from a summary replayed, and leaves the book as it was', () => {
    const once = archiveGains(EMPTY_ARCHIVE, causeway, content);
    const again = archiveGains(once.book, causeway, content);
    expect(again.added).toEqual([]);
    expect(again.memories).toEqual([]);
    expect(again.book).toEqual(once.book);
    for (const s of Object.keys(once.book) as (keyof typeof once.book)[])
      expect(again.book[s]).toBe(once.book[s]);
    expect(EMPTY_ARCHIVE.creatures).toEqual([]);
  });

  it('triggers the memory once: the shrine woken on a later journey plays nothing', () => {
    const journey1 = archiveAll(EMPTY_ARCHIVE, [causeway, ravine], content);
    expect(journey1.memories).toEqual(['the_keepers_hands']);
    const journey2 = archiveAll(journey1.book, [causeway, ravine], content);
    expect(journey2.memories).toEqual([]);
    expect(journey2.added).toEqual([]);
    // A memory met twice in one journey plays once.
    expect(archiveAll(EMPTY_ARCHIVE, [causeway, causeway], content).memories).toEqual(['the_keepers_hands']);
  });

  it('files a boss apart by its rank, and the colossus by the upgrades it takes', () => {
    const gate = archiveGains(EMPTY_ARCHIVE, { defeatedKinds: { ashen_maw: 1, screamer: 3 } }, content);
    expect(gate.book.bosses).toEqual(['ashen_maw']);
    // An enemy the content lacks is a creature still.
    expect(gate.book.creatures).toEqual(['screamer']);
    const bought = archiveGains(gate.book, { upgrades: ['stone_knuckles'] }, content);
    expect(bought.added).toEqual([{ section: 'colossus', id: 'stone_knuckles' }]);
    expect(archiveGains(bought.book, { upgrades: ['stone_knuckles'] }, content).added).toEqual([]);
  });

  it('reads nothing from zero counts, no fragments or an empty source', () => {
    const gain = archiveGains(
      EMPTY_ARCHIVE,
      { defeatedKinds: { hollowling: 0 }, materials: { ashstone: 0 } },
      content,
    );
    expect(gain.added).toEqual([]);
    expect(archiveGains(EMPTY_ARCHIVE, {}, content).added).toEqual([]);
  });

  it('reads a saved journey of before: its played maps meet nothing but what they kept', () => {
    const saved = SavedJourney.parse({
      journey: 'ashen_expedition',
      kind: 'expedition',
      maps: ['broken_causeway', 'hollow_ravine', 'black_gate'],
      seed: 'journey/1',
      wayfarer: 'wayfarer',
      colossus: 'last_pilgrim',
      next: 1,
      carry: { vitality: null, boons: [], upgrades: [], discovered: [] },
      played: [
        {
          map: 'broken_causeway',
          seed: 'journey/1/map:0',
          summary: {
            outcome: 'completed',
            steps: 14400,
            defeated: 61,
            lifted: 0,
            zonesBroken: 0,
            vitality: 640,
            fragments: 0,
            materials: { ashstone: 9 },
          },
        },
      ],
      materials: { ashstone: 9 },
      memories: [],
      end: null,
    });
    const summary = saved.played[0]?.summary;
    expect(summary).toMatchObject({ defeatedKinds: {}, found: [], memories: [] });
    const gain = archiveAll(
      EMPTY_ARCHIVE,
      saved.played.map((p) => p.summary),
      content,
    );
    expect(gain.added).toEqual([{ section: 'resources', id: 'ashstone' }]);
  });
});
