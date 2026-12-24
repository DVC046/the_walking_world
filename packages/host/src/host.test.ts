import { newProfile, PROFILE_VERSION, type Profile } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import {
  ASIDE_KEY,
  BrowserHost,
  type KeyStore,
  MemoryHost,
  migrate,
  OLD_SETTINGS_KEY,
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
  settings: { language: 'hu' },
  materials: { ash_stone: 12 },
  archive: { discovered: ['hollowling'] },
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
    expect(await host.saveSettings({ language: 'hu' })).toMatchObject({ ok: true, saved: true });
    expect((await open().load()).profile.settings.language).toBe('hu');
  });

  it('stores changes in the order they were made', async () => {
    const { open } = setup();
    const host = open();
    void host.load();
    void host.saveSettings({ language: 'hu' });
    await host.saveSettings({ language: 'de' });
    expect((await open().load()).profile.settings.language).toBe('de');
  });
});

describe('an old profile', () => {
  it('version 0, the settings alone, becomes a profile', async () => {
    const { idb, local, open } = setup();
    local.texts.set(OLD_SETTINGS_KEY, JSON.stringify({ version: 1, language: 'hu' }));
    const { profile, problems } = await open().load();
    expect(profile).toEqual({ ...newProfile(), settings: { language: 'hu' } });
    expect(problems).toEqual([]);
    expect(profileIn(idb)).toEqual(profile);
  });

  it('is written back in the current version', async () => {
    const { idb, open } = setup(copy({ version: 0, settings: { language: 'hu' } }));
    expect((await open().load()).profile.settings.language).toBe('hu');
    expect(profileIn(idb).version).toBe(PROFILE_VERSION);
  });

  it('has a migration from every version', () => {
    for (let version = 0; version < PROFILE_VERSION; version++) {
      expect(migrate({ version })).toMatchObject({ ok: true, from: version });
    }
  });
});

describe('a corrupt profile', () => {
  const broken = [
    '{"save":',
    'null',
    '[]',
    copy({ ...rich, materials: { ash_stone: 'lots' } }),
    copy({ ...rich, journey: { map: 2 } }),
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
    await host.saveSettings({ language: 'hu' });
    expect(idb.texts.get(PROFILE_KEY)).toBe('broken');
  });
});

describe('a profile of a newer version', () => {
  it('is reported and never touched', async () => {
    const text = copy({ version: PROFILE_VERSION + 1 });
    const { idb, local, open } = setup(text);
    const host = open();
    expect(await host.load()).toMatchObject({ saved: false, problems: ['newer'] });
    expect(await host.saveSettings({ language: 'hu' })).toMatchObject({ saved: false, problem: 'newer' });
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
    expect(await host.saveSettings({ language: 'de' })).toEqual({
      ok: true,
      profile: { ...rich, settings: { language: 'de' } },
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
    expect(await host.saveSettings({ language: 'de' })).toMatchObject({ saved: true, problem: null });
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
    await host.saveSettings({ language: 'de' });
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
    await host.saveSettings({ language: 'hu' });
    expect((await host.load()).profile.settings.language).toBe('hu');
  });

  it('answers the ops of later cards with `not_yet`', async () => {
    const host = new MemoryHost();
    const notYet = { ok: false, reason: 'not_yet' };
    expect(await host.buyUpgrade('stone_knuckles')).toEqual(notYet);
    expect(await host.finishJourney({ journey: 'quick_causeway', outcome: 'lost' })).toEqual(notYet);
    expect(await host.exportProfile()).toEqual(notYet);
  });
});

describe('a settings field that cannot be read', () => {
  it('falls back alone and keeps the rest of the profile', async () => {
    const { open } = setup(copy({ ...rich, settings: { language: '<script>' } }));
    expect(await open().load()).toEqual({
      profile: { ...rich, settings: { language: null } },
      saved: true,
      problems: [],
    });
  });

  it('in the old settings too', async () => {
    const { local, open } = setup();
    local.texts.set(OLD_SETTINGS_KEY, JSON.stringify({ version: 1, language: 42 }));
    expect((await open().load()).profile).toEqual(newProfile());
  });
});
