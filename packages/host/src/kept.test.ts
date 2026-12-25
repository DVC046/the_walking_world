// What a map and a purchase give the profile (card M4.D3, docs/systems/host.md#what-a-map-gives): the shared rules
// applied by the host, each map once, however it ended.
import { newProfile, type Profile, type SavedJourney, type Upgrade } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { type HostContent, MemoryHost } from './index';

const upgrade = (id: string, cost: Record<string, number>, requires?: string) =>
  ({ id, cost, ...(requires ? { requires } : {}) }) as Upgrade;

/** The content the rules read: ranks, kinds and costs alone, as the data has them. */
const content: HostContent = {
  enemies: { hollowling: { rank: 'common' }, ashen_maw: { rank: 'boss' } },
  resources: {
    ashstone: { kind: 'material' },
    relic_parts: { kind: 'material' },
    crystal_lens: { kind: 'relic' },
    resonance_fragment: { kind: 'fragment' },
  },
  upgrades: {
    stone_knuckles: upgrade('stone_knuckles', { ashstone: 15, relic_parts: 3 }),
    quake_fists: upgrade('quake_fists', { ashstone: 30, relic_parts: 6 }, 'stone_knuckles'),
    turret_mount: upgrade('turret_mount', { relic_parts: 4, crystal_lens: 1 }),
  },
};

type Summary = SavedJourney['played'][number]['summary'];
const summary = (more: Partial<Summary>): Summary => ({
  outcome: 'completed',
  steps: 14400,
  defeated: 0,
  lifted: 0,
  zonesBroken: 0,
  vitality: 640,
  fragments: 0,
  materials: {},
  defeatedKinds: {},
  found: [],
  memories: [],
  ...more,
});

const MAPS = ['broken_causeway', 'hollow_ravine', 'black_gate'];
const first = summary({
  defeated: 40,
  fragments: 18,
  materials: { ashstone: 9, relic_parts: 2 },
  defeatedKinds: { hollowling: 40 },
  found: ['roadside_shrine'],
  memories: ['first_memory'],
});
const second = summary({
  defeated: 1,
  materials: { ashstone: 6, crystal_lens: 1 },
  defeatedKinds: { ashen_maw: 1 },
  found: ['hidden_workshop'],
});

/** The expedition after `n` maps played with these summaries; `end` once it ended. */
function journeyAfter(summaries: Summary[], end: SavedJourney['end'] = null): SavedJourney {
  return {
    journey: 'ashen_expedition',
    kind: 'expedition',
    maps: MAPS,
    seed: 'journey/1',
    wayfarer: 'wayfarer',
    colossus: 'last_pilgrim',
    next: summaries.length,
    carry: { vitality: null, boons: [], upgrades: [], discovered: [] },
    played: summaries.map((s, i) => ({ map: MAPS[i] ?? '', seed: `journey/1/map:${i}`, summary: s })),
    materials: {},
    memories: [],
    end,
  };
}

const host = (profile: Profile = newProfile()) => new MemoryHost(profile, () => content);

describe('a map’s end', () => {
  it('gives the profile its materials, its Archive entries and the map reached, and says what was added', async () => {
    const answer = await host().finishMap(journeyAfter([first]));
    expect(answer.profile).toMatchObject({
      materials: { ashstone: 9, relic_parts: 2 },
      maps: ['broken_causeway'],
      archive: {
        creatures: ['hollowling'],
        bosses: [],
        sites: ['roadside_shrine'],
        resources: ['ashstone', 'relic_parts', 'resonance_fragment'],
        memories: ['first_memory'],
      },
      journey: journeyAfter([first]),
    });
    expect(answer.added).toContainEqual({ section: 'sites', id: 'roadside_shrine' });
    expect(answer.memories).toEqual(['first_memory']);
  });

  it('gives each map once along an expedition, the save marking what was given', async () => {
    const h = host();
    await h.finishMap(journeyAfter([first]));
    expect((await h.finishMap(journeyAfter([first]))).profile.materials).toEqual({
      ashstone: 9,
      relic_parts: 2,
    });
    const answer = await h.finishMap(
      journeyAfter([first, second, summary({ materials: { ashstone: 1 } })], 'completed'),
    );
    expect(answer.profile).toMatchObject({
      materials: { ashstone: 16, relic_parts: 2, crystal_lens: 1 },
      maps: MAPS,
      archive: { bosses: ['ashen_maw'], sites: ['roadside_shrine', 'hidden_workshop'] },
      journey: null,
    });
    expect(answer.memories).toEqual([]);
  });

  it('keeps the materials of a failed journey, and the map where it fell', async () => {
    const h = host();
    await h.finishMap(journeyAfter([first]));
    const fell = summary({ outcome: 'fallen', fell: 'colossus', materials: { ashstone: 4 } });
    const answer = await h.finishMap({ ...journeyAfter([first, fell], 'fallen'), fell: 'colossus' });
    expect(answer.profile).toMatchObject({
      materials: { ashstone: 13, relic_parts: 2 },
      maps: ['broken_causeway', 'hollow_ravine'],
      journey: null,
    });
  });

  it('keeps a map left from the pause', async () => {
    const left = summary({ outcome: 'left', materials: { relic_parts: 1 } });
    const answer = await host().finishMap(journeyAfter([left], 'left'));
    expect(answer.profile).toMatchObject({ materials: { relic_parts: 1 }, maps: ['broken_causeway'] });
  });

  it('of a journey resumed on a later visit gives only the maps since its save', async () => {
    const saved = (await host().finishMap(journeyAfter([first]))).profile;
    const answer = await host(saved).finishMap(journeyAfter([first, second]));
    expect(answer.profile.materials).toEqual({ ashstone: 15, relic_parts: 2, crystal_lens: 1 });
  });

  it('adds nothing the Archive holds; a memory given again triggers nothing', async () => {
    const h = host();
    await h.finishMap(journeyAfter([first], 'completed'));
    const again = await h.finishMap({ ...journeyAfter([first], 'completed'), seed: 'journey/2' });
    expect(again.added).toEqual([]);
    expect(again.memories).toEqual([]);
    expect(again.profile.materials).toEqual({ ashstone: 18, relic_parts: 4 });
  });

  it('of a journey that cannot be read gives nothing and clears the save', async () => {
    const answer = await host().finishMap({
      ...journeyAfter([first]),
      played: 'lots',
    } as unknown as SavedJourney);
    expect(answer.profile).toMatchObject({ materials: {}, maps: [], journey: null });
  });

  it('without its content still counts materials and maps; the content is asked for again', async () => {
    let calls = 0;
    const h = new MemoryHost(newProfile(), () => {
      calls += 1;
      if (calls === 1) throw new Error('offline');
      return content;
    });
    const answer = await h.finishMap(journeyAfter([second], 'completed'));
    expect(answer.profile).toMatchObject({
      materials: { ashstone: 6, crystal_lens: 1 },
      archive: { creatures: ['ashen_maw'] },
    });
    await h.finishMap({ ...journeyAfter([second], 'completed'), seed: 'journey/2' });
    expect(calls).toBe(2);
  });
});

describe('buying an upgrade', () => {
  const rich = (more: Partial<Profile> = {}): Profile => ({
    ...newProfile(),
    materials: { ashstone: 50, relic_parts: 10 },
    ...more,
  });

  it('spends its cost, holds it, writes it in the Archive, and the saved journey carries it', async () => {
    const h = host(rich({ journey: journeyAfter([first]) }));
    const answer = await h.buyUpgrade('stone_knuckles');
    expect(answer).toMatchObject({
      ok: true,
      profile: {
        materials: { ashstone: 35, relic_parts: 7 },
        upgrades: ['stone_knuckles'],
        archive: { colossus: ['stone_knuckles'] },
        journey: { carry: { upgrades: ['stone_knuckles'] } },
      },
    });
    expect(await h.buyUpgrade('quake_fists')).toMatchObject({
      ok: true,
      profile: { materials: { ashstone: 5, relic_parts: 1 }, upgrades: ['stone_knuckles', 'quake_fists'] },
    });
  });

  it('with the lens carried home spends it', async () => {
    const h = host(rich());
    await h.finishMap(journeyAfter([second], 'completed'));
    expect(await h.buyUpgrade('turret_mount')).toMatchObject({
      ok: true,
      profile: { materials: { ashstone: 56, relic_parts: 6 }, upgrades: ['turret_mount'] },
    });
  });

  it.each([
    ['an unknown upgrade', 'gilded_horns', rich(), { ok: false, reason: 'unknown' }],
    ['one held', 'stone_knuckles', rich({ upgrades: ['stone_knuckles'] }), { ok: false, reason: 'owned' }],
    ['a rank before its own', 'quake_fists', rich(), { ok: false, reason: 'rank', needs: 'stone_knuckles' }],
    [
      'the lens never carried home',
      'turret_mount',
      rich(),
      { ok: false, reason: 'relic', missing: { crystal_lens: 1 } },
    ],
    [
      'short of materials',
      'stone_knuckles',
      rich({ materials: { ashstone: 10 } }),
      { ok: false, reason: 'materials', missing: { ashstone: 5, relic_parts: 3 } },
    ],
  ])('refuses %s and changes nothing', async (_, id, profile, refusal) => {
    const h = host(profile);
    expect(await h.buyUpgrade(id)).toEqual(refusal);
    expect((await h.load()).profile).toEqual(profile);
  });

  it('knows no upgrade without its content', async () => {
    expect(await new MemoryHost(rich()).buyUpgrade('stone_knuckles')).toEqual({
      ok: false,
      reason: 'unknown',
    });
  });
});
