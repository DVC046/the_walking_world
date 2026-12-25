import { ARCHIVE_SECTIONS, archiveGains } from '@ww/shared/rules/archive';
import {
  DEFAULT_SETTINGS,
  emptyArchive,
  newProfile,
  PROFILE_VERSION,
  Profile,
  type SavedJourney,
} from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import {
  ASIDE_KEY,
  BrowserHost,
  type KeyStore,
  MemoryHost,
  migrate,
  OLD_SETTINGS_KEY,
  PROFILE_FILE,
  PROFILE_KEY,
} from './index';

class TestStore implements KeyStore {
  readonly texts = new Map<string, string>();
  /** The error of every read or write from now on. */
  readFails: string | null = null;
  writeFails: string | null = null;

  async read(key: string) {
    if (this.readFails) throw named(this.readFails);
    return this.texts.get(key) ?? null;
  }
  async write(key: string, text: string) {
    if (this.writeFails) throw named(this.writeFails);
    this.texts.set(key, text);
  }
}

const named = (name: string) => Object.assign(new Error(name), { name });
const FULL = 'QuotaExceededError';
const rich: Profile = {
  ...newProfile(),
  settings: { ...DEFAULT_SETTINGS, language: 'hu' },
  materials: { ash_stone: 12 },
  upgrades: ['stone_knuckles'],
  archive: { ...emptyArchive(), creatures: ['hollowling'], sites: ['wayside_shrine'] },
  maps: ['broken_causeway'],
  awakening: true,
};
const copy = (profile: unknown, save = 'a', rev = 5) => JSON.stringify({ save, rev, profile });

function setup(first?: string, second?: string) {
  const idb = new TestStore();
  const local = new TestStore();
  if (first !== undefined) idb.texts.set(PROFILE_KEY, first);
  if (second !== undefined) local.texts.set(PROFILE_KEY, second);
  const open = () => new BrowserHost([idb, local], () => 'new');
  return { idb, local, open };
}
const profileIn = (store: TestStore) => JSON.parse(store.texts.get(PROFILE_KEY) ?? 'null')?.profile;

describe('a new profile', () => {
  it('starts empty and is saved in both stores', async () => {
    const { idb, local, open } = setup();
    expect(await open().load()).toEqual({ profile: newProfile(), saved: true, problems: [] });
    expect(profileIn(idb)).toEqual(newProfile());
    expect(profileIn(local)).toEqual(newProfile());
  });

  it('keeps its settings for the next visit', async () => {
    const { open } = setup();
    const host = open();
    await host.load();
    expect(await host.saveSettings({ ...DEFAULT_SETTINGS, language: 'hu' })).toMatchObject({
      ok: true,
      saved: true,
    });
    expect((await open().load()).profile.settings.language).toBe('hu');
  });

  it('remembers that the awakening has played (M4.C4)', async () => {
    const { open } = setup();
    const host = open();
    expect((await host.load()).profile.awakening).toBe(false);
    expect(await host.sawAwakening()).toMatchObject({ ok: true, saved: true, profile: { awakening: true } });
    expect((await open().load()).profile.awakening).toBe(true);
  });

  it('keeps the lessons seen, each once, and forgets them all for the settings', async () => {
    const { open } = setup();
    const host = open();
    expect((await host.load()).profile.lessons).toEqual([]);
    await host.sawLessons(['move', 'blade']);
    expect(await host.sawLessons(['blade', 'dash', 'dash'])).toMatchObject({
      ok: true,
      saved: true,
      profile: { lessons: ['move', 'blade', 'dash'] },
    });
    expect((await open().load()).profile.lessons).toEqual(['move', 'blade', 'dash']);
    expect((await host.forgetLessons()).profile.lessons).toEqual([]);
    expect((await open().load()).profile.lessons).toEqual([]);
  });

  it('stores changes in the order they were made', async () => {
    const { open } = setup();
    const host = open();
    void host.load();
    void host.saveSettings({ ...DEFAULT_SETTINGS, language: 'hu' });
    await host.saveSettings({ ...DEFAULT_SETTINGS, language: 'de' });
    expect((await open().load()).profile.settings.language).toBe('de');
  });
});

describe('an old profile', () => {
  it('version 0, the settings alone, becomes a profile', async () => {
    const { idb, local, open } = setup();
    local.texts.set(OLD_SETTINGS_KEY, JSON.stringify({ version: 1, language: 'hu' }));
    const { profile, problems } = await open().load();
    expect(profile).toEqual({ ...newProfile(), settings: { ...DEFAULT_SETTINGS, language: 'hu' } });
    expect(problems).toEqual([]);
    expect(profileIn(idb)).toEqual(profile);
  });

  it('is written back in the current version', async () => {
    const { idb, open } = setup(copy({ version: 0, settings: { ...DEFAULT_SETTINGS, language: 'hu' } }));
    expect((await open().load()).profile.settings.language).toBe('hu');
    expect(profileIn(idb).version).toBe(PROFILE_VERSION);
  });

  it('version 1, with no journey, keeps everything', () => {
    const v1 = {
      version: 1,
      settings: { ...DEFAULT_SETTINGS, language: 'hu' },
      materials: { ash_stone: 12 },
      archive: { discovered: [] },
    };
    expect(migrate(v1)).toEqual({
      ok: true,
      profile: {
        ...newProfile(),
        settings: { ...DEFAULT_SETTINGS, language: 'hu' },
        materials: { ash_stone: 12 },
      },
      from: 1,
      journeyLost: false,
    });
  });

  it('version 2: its discoveries become the Archive’s sites, nothing bought, reached or seen yet', () => {
    const v2 = {
      version: 2,
      settings: { ...DEFAULT_SETTINGS, language: 'hu' },
      materials: { ash_stone: 12 },
      archive: { discovered: ['wayside_shrine', 'old_workshop'] },
      journey: null,
    };
    expect(migrate(v2)).toEqual({
      ok: true,
      profile: {
        ...newProfile(),
        settings: { ...DEFAULT_SETTINGS, language: 'hu' },
        materials: { ash_stone: 12 },
        archive: { ...emptyArchive(), sites: ['wayside_shrine', 'old_workshop'] },
      },
      from: 2,
      journeyLost: false,
    });
    expect(migrate({ ...v2, archive: { discovered: 'all' } })).toEqual({ ok: false, why: 'corrupt' });
  });

  it('version 0, the settings alone, reaches today’s', () => {
    expect(migrate({ version: 0, settings: { ...DEFAULT_SETTINGS, language: 'hu' } })).toEqual({
      ok: true,
      profile: { ...newProfile(), settings: { ...DEFAULT_SETTINGS, language: 'hu' } },
      from: 0,
      journeyLost: false,
    });
  });

  it('the Archive is the shared rule’s book', () => {
    const content = { enemies: { ravager: { rank: 'common' as const } }, resources: {} };
    const gain = archiveGains(rich.archive, { defeatedKinds: { hollowling: 2, ravager: 1 } }, content);
    expect(Profile.shape.archive.parse(gain.book)).toEqual({
      ...rich.archive,
      creatures: ['hollowling', 'ravager'],
    });
    expect(Object.keys(emptyArchive())).toEqual([...ARCHIVE_SECTIONS]);
  });

  it('has a migration from every version: each one’s new profile becomes today’s', () => {
    // A new version adds its new profile here, as it was saved.
    const v1 = { version: 1, settings: { language: null }, materials: {}, archive: { discovered: [] } };
    const fresh: Record<number, object> = {
      0: { version: 0 },
      1: v1,
      2: { ...v1, version: 2, journey: null },
      3: {
        ...v1,
        version: 3,
        journey: null,
        upgrades: [],
        archive: { colossus: [], creatures: [], bosses: [], sites: [], resources: [], memories: [] },
        maps: [],
        awakening: false,
      },
    };
    for (let version = 0; version < PROFILE_VERSION; version++) {
      expect(fresh[version], `version ${version}`).toBeDefined();
      expect(migrate(fresh[version])).toEqual({
        ok: true,
        profile: newProfile(),
        from: version,
        journeyLost: false,
      });
    }
  });
});

describe('a corrupt profile', () => {
  const broken = [
    '{"save":',
    'null',
    '[]',
    copy({ ...rich, materials: { ash_stone: 'lots' } }),
    JSON.stringify({ profile: rich }),
  ];

  it.each(broken)('is reported and kept aside: %s', async (text) => {
    const { idb, open } = setup(text);
    const loaded = await open().load();
    expect(loaded).toEqual({ profile: newProfile(), saved: true, problems: ['set_aside'] });
    expect(idb.texts.get(`${ASIDE_KEY}.1`)).toBe(text);
    expect((await open().load()).problems).toEqual([]);
  });

  it('never replaces one set aside before', async () => {
    const { idb, open } = setup('second');
    idb.texts.set(`${ASIDE_KEY}.1`, 'first');
    await open().load();
    expect(idb.texts.get(`${ASIDE_KEY}.1`)).toBe('first');
    expect(idb.texts.get(`${ASIDE_KEY}.2`)).toBe('second');
  });

  it('comes back from the other store', async () => {
    const { idb, open } = setup('broken', copy(rich));
    expect(await open().load()).toEqual({ profile: rich, saved: true, problems: ['recovered'] });
    expect(profileIn(idb)).toEqual(rich);
  });

  it('is left where it is when it cannot be set aside', async () => {
    const { idb, local, open } = setup('broken');
    idb.writeFails = FULL;
    local.writeFails = FULL;
    const host = open();
    expect(await host.load()).toMatchObject({ saved: false, problems: ['set_aside', 'full'] });
    idb.writeFails = null;
    await host.saveSettings({ ...DEFAULT_SETTINGS, language: 'hu' });
    expect(idb.texts.get(PROFILE_KEY)).toBe('broken');
  });
});

describe('a profile of a newer version', () => {
  it('is reported and never touched', async () => {
    const text = copy({ version: PROFILE_VERSION + 1 });
    const { idb, local, open } = setup(text);
    const host = open();
    expect(await host.load()).toMatchObject({ saved: false, problems: ['newer'] });
    expect(await host.saveSettings({ ...DEFAULT_SETTINGS, language: 'hu' })).toMatchObject({
      saved: false,
      problem: 'newer',
    });
    expect([...idb.texts]).toEqual([[PROFILE_KEY, text]]);
    expect(local.texts.size).toBe(0);
  });
});

describe('storage that fails', () => {
  it('full: the change holds for the visit, the last save stays', async () => {
    const { idb, local, open } = setup(copy(rich), copy(rich));
    const host = open();
    await host.load();
    idb.writeFails = FULL;
    local.writeFails = FULL;
    expect(await host.saveSettings({ ...DEFAULT_SETTINGS, language: 'de' })).toEqual({
      ok: true,
      profile: { ...rich, settings: { ...DEFAULT_SETTINGS, language: 'de' } },
      saved: false,
      problem: 'full',
    });
    expect((await open().load()).profile).toEqual(rich);
  });

  it('one store full: the other has the latest copy', async () => {
    const { idb, open } = setup(copy(rich), copy(rich));
    const host = open();
    await host.load();
    idb.writeFails = FULL;
    expect(await host.saveSettings({ ...DEFAULT_SETTINGS, language: 'de' })).toMatchObject({
      saved: true,
      problem: null,
    });
    expect((await open().load()).profile.settings.language).toBe('de');
  });

  it('none at all: the game plays on, unsaved', async () => {
    const { idb, local, open } = setup();
    for (const store of [idb, local]) store.readFails = store.writeFails = 'SecurityError';
    expect(await open().load()).toEqual({
      profile: newProfile(),
      saved: false,
      problems: ['unavailable'],
    });
  });

  it('a store that could not be read is not written over, and its save returns', async () => {
    const { idb, local, open } = setup(copy(rich));
    idb.readFails = 'UnknownError';
    const host = open();
    expect((await host.load()).profile).toEqual(newProfile());
    await host.saveSettings({ ...DEFAULT_SETTINGS, language: 'de' });
    expect(profileIn(idb)).toEqual(rich);

    idb.readFails = null;
    expect(await open().load()).toEqual({ profile: rich, saved: true, problems: ['set_aside'] });
    expect(JSON.parse(local.texts.get(`${ASIDE_KEY}.1`) ?? '').save).toBe('new');
  });
});

describe('the memory host', () => {
  it('keeps changes for the visit and says they are not saved', async () => {
    const host = new MemoryHost();
    expect(await host.load()).toEqual({ profile: newProfile(), saved: false, problems: [] });
    await host.saveSettings({ ...DEFAULT_SETTINGS, language: 'hu' });
    expect((await host.load()).profile.settings.language).toBe('hu');
  });
});

describe('the profile as a file', () => {
  const exported = async (profile: Profile) => {
    const answer = await new MemoryHost(profile).exportProfile();
    return answer.text;
  };

  it('exports the whole profile and imports it back, stored at once', async () => {
    const text = await exported(rich);
    expect(JSON.parse(text)).toEqual({ game: PROFILE_FILE, profile: rich });
    const { idb, local, open } = setup();
    const host = open();
    await host.load();
    expect(await host.importProfile(text)).toEqual({ ok: true, profile: rich, saved: true, problem: null });
    expect(profileIn(idb)).toEqual(rich);
    expect(profileIn(local)).toEqual(rich);
    expect((await open().load()).profile).toEqual(rich);
  });

  it('migrates a file of an older version', async () => {
    const v2 = {
      version: 2,
      settings: { ...DEFAULT_SETTINGS, language: 'hu' },
      materials: {},
      archive: { discovered: ['x'] },
      journey: null,
    };
    const answer = await new MemoryHost().importProfile(JSON.stringify({ game: PROFILE_FILE, profile: v2 }));
    expect(answer).toMatchObject({
      ok: true,
      profile: { settings: { ...DEFAULT_SETTINGS, language: 'hu' }, archive: { sites: ['x'] } },
    });
  });

  it('reports a bad file and keeps the profile', async () => {
    const good = await exported(rich);
    const bad = [
      '',
      'not json',
      '{"game":',
      'null',
      '[]',
      JSON.stringify(rich),
      JSON.stringify({ game: 'another_game', profile: rich }),
      JSON.stringify({ game: PROFILE_FILE }),
      JSON.stringify({ game: PROFILE_FILE, profile: { ...rich, materials: { ash_stone: -1 } } }),
      good.slice(0, good.length / 2),
    ];
    for (const text of bad) {
      const { idb, open } = setup(copy(rich));
      const host = open();
      await host.load();
      const before = idb.texts.get(PROFILE_KEY);
      expect(await host.importProfile(text), text).toEqual({ ok: false, reason: 'unreadable' });
      expect(idb.texts.get(PROFILE_KEY)).toBe(before);
      expect(await host.exportProfile()).toEqual({ ok: true, text: good });
    }
  });

  it('refuses a file of a newer game', async () => {
    const host = new MemoryHost(rich);
    const text = JSON.stringify({ game: PROFILE_FILE, profile: { ...rich, version: PROFILE_VERSION + 1 } });
    expect(await host.importProfile(text)).toEqual({ ok: false, reason: 'newer' });
    expect((await host.load()).profile).toEqual(rich);
  });

  it('leaves out a journey that cannot be read, and says so', async () => {
    const text = JSON.stringify({ game: PROFILE_FILE, profile: { ...rich, journey: { map: 2 } } });
    const answer = await new MemoryHost().importProfile(text);
    expect(answer).toEqual({ ok: true, profile: rich, saved: false, problem: 'journey_set_aside' });
  });

  it('holds for the visit when the storage is full, and says so', async () => {
    const { idb, local, open } = setup();
    const host = open();
    await host.load();
    idb.writeFails = FULL;
    local.writeFails = FULL;
    expect(await host.importProfile(await exported(rich))).toEqual({
      ok: true,
      profile: rich,
      saved: false,
      problem: 'full',
    });
  });
});

describe('a settings field that cannot be read', () => {
  it('falls back alone and keeps the rest of the profile', async () => {
    const { open } = setup(copy({ ...rich, settings: { language: '<script>' } }));
    expect(await open().load()).toEqual({
      profile: { ...rich, settings: { ...DEFAULT_SETTINGS, language: null } },
      saved: true,
      problems: [],
    });
  });

  it('a profile written before a setting reads its default; a volume that cannot be read, its own', async () => {
    const settings = {
      language: 'hu',
      volumes: { music: 'loud', effects: 0.4, colossus: 2 },
      stick: 'right',
    };
    const { open } = setup(copy({ ...rich, settings }));
    expect((await open().load()).profile.settings).toEqual({
      ...DEFAULT_SETTINGS,
      language: 'hu',
      volumes: { music: 0.7, effects: 0.4, colossus: 1 },
      stick: 'right',
    });
  });

  it('in the old settings too', async () => {
    const { local, open } = setup();
    local.texts.set(OLD_SETTINGS_KEY, JSON.stringify({ version: 1, language: 42 }));
    expect((await open().load()).profile).toEqual(newProfile());
  });
});

/** An expedition after its first map, as game-core's journey keeps it (docs/systems/expedition.md). */
const between: SavedJourney = {
  journey: 'ashen_expedition',
  kind: 'expedition',
  maps: ['broken_causeway', 'hollow_ravine', 'black_gate'],
  seed: 'journey/1',
  wayfarer: 'wayfarer',
  colossus: 'last_pilgrim',
  next: 1,
  carry: { vitality: 812.5, boons: ['keen_edge'], upgrades: [], discovered: ['roadside_shrine'] },
  played: [
    {
      map: 'broken_causeway',
      seed: 'journey/1/map:0',
      summary: {
        outcome: 'completed',
        steps: 14400,
        defeated: 61,
        lifted: 1,
        zonesBroken: 0,
        vitality: 640,
        fragments: 22,
        materials: { ashstone: 9 },
        defeatedKinds: { hollowling: 61 },
        found: [],
        memories: [],
      },
    },
  ],
  materials: { ashstone: 9 },
  memories: [],
  end: null,
};

describe('the journey to resume (ADR 0025)', () => {
  it('is saved between two maps and comes back on the next visit', async () => {
    const { open } = setup();
    const host = open();
    await host.load();
    expect(await host.finishMap(between)).toMatchObject({
      ok: true,
      saved: true,
      profile: { journey: between },
    });
    expect((await open().load()).profile.journey).toEqual(between);
  });

  it('is cleared when the journey ends, at its last map or from the pause', async () => {
    const host = new MemoryHost();
    await host.finishMap(between);
    const ended = { ...between, next: 3, end: 'completed' as const };
    expect(await host.finishMap(ended)).toMatchObject({ ok: true, profile: { journey: null } });
    await host.finishMap(between);
    expect(await host.finishJourney({ journey: between.journey, outcome: 'abandoned' })).toMatchObject({
      ok: true,
      profile: { journey: null },
    });
  });

  it('is never one before its first map, nor ended', async () => {
    const host = new MemoryHost();
    for (const journey of [
      { ...between, next: 0 },
      { ...between, end: 'left' as const },
    ]) {
      expect(await host.finishMap(journey)).toMatchObject({ ok: true, profile: { journey: null } });
    }
  });

  it.each([
    ['not a journey', { map: 2 }],
    ['a count that is not one', { ...between, materials: { ashstone: 'lots' } }],
    ['past its last map', { ...between, next: 3 }],
  ])('that cannot be read (%s) is reported and set aside; the profile is kept', async (_, journey) => {
    const text = copy({ ...rich, journey });
    const { idb, local, open } = setup(text, text);
    expect(await open().load()).toEqual({ profile: rich, saved: true, problems: ['journey_set_aside'] });
    expect(idb.texts.get(`${ASIDE_KEY}.1`)).toBe(text);
    expect(profileIn(idb)).toEqual(rich);
    expect(profileIn(local)).toEqual(rich);
    expect(await open().load()).toEqual({ profile: rich, saved: true, problems: [] });
  });

  it('that cannot be read nor set aside is left where it is', async () => {
    const text = copy({ ...rich, journey: { map: 2 } });
    const { idb, local, open } = setup(text);
    idb.writeFails = FULL;
    local.writeFails = FULL;
    expect(await open().load()).toMatchObject({
      profile: rich,
      saved: false,
      problems: ['journey_set_aside', 'full'],
    });
    expect(idb.texts.get(PROFILE_KEY)).toBe(text);
  });
});
