import { describe, expect, it } from 'vitest';
import { Upgrade } from '../schemas';
import { buyUpgrade, canBuyUpgrade, type ResourceKinds } from './upgrades';

// The MVP's upgrades as their data has them (packages/game-data/data/upgrades), parsed by the schema.
const knuckles = Upgrade.parse({
  id: 'stone_knuckles',
  name: 'upgrade.stone_knuckles.name',
  hint: 'upgrade.stone_knuckles.hint',
  zone: 'arms',
  rank: 1,
  cost: { ashstone: 15, relic_parts: 3 },
  effects: [{ kind: 'support_mod', action: 'slam', field: 'radius', add: 1 }],
});
const fists = Upgrade.parse({
  ...knuckles,
  id: 'quake_fists',
  name: 'upgrade.quake_fists.name',
  hint: 'upgrade.quake_fists.hint',
  rank: 2,
  requires: 'stone_knuckles',
  cost: { ashstone: 30, relic_parts: 6 },
});
const turret = Upgrade.parse({
  id: 'turret_mount',
  name: 'upgrade.turret_mount.name',
  hint: 'upgrade.turret_mount.hint',
  zone: 'back',
  rank: 1,
  cost: { relic_parts: 4, crystal_lens: 1 },
  effects: [{ kind: 'structure', structure: 'crystal_turret' }],
});

const resources: ResourceKinds = {
  ashstone: { kind: 'material' },
  relic_parts: { kind: 'material' },
  crystal_lens: { kind: 'relic' },
  resonance_fragment: { kind: 'fragment' },
};

describe('canBuyUpgrade', () => {
  it('lets a rank 1 upgrade be bought with its cost, and more', () => {
    expect(canBuyUpgrade(knuckles, [], { ashstone: 15, relic_parts: 3 }, resources)).toEqual({ ok: true });
    expect(canBuyUpgrade(knuckles, ['turret_mount'], { ashstone: 99, relic_parts: 9 }, resources).ok).toBe(
      true,
    );
  });

  it('refuses one held already', () => {
    expect(canBuyUpgrade(knuckles, ['stone_knuckles'], { ashstone: 99, relic_parts: 99 }, resources)).toEqual(
      {
        ok: false,
        reason: 'owned',
      },
    );
  });

  it('refuses a later rank before the one it requires, whatever the materials', () => {
    expect(canBuyUpgrade(fists, [], { ashstone: 99, relic_parts: 99 }, resources)).toEqual({
      ok: false,
      reason: 'rank',
      needs: 'stone_knuckles',
    });
    expect(canBuyUpgrade(fists, ['stone_knuckles'], { ashstone: 30, relic_parts: 6 }, resources).ok).toBe(
      true,
    );
  });

  it('refuses short materials, counting what is missing', () => {
    expect(canBuyUpgrade(knuckles, [], { ashstone: 10 }, resources)).toEqual({
      ok: false,
      reason: 'materials',
      missing: { ashstone: 5, relic_parts: 3 },
    });
  });

  it('refuses without the relic, even with every material', () => {
    expect(canBuyUpgrade(turret, [], { relic_parts: 40 }, resources)).toEqual({
      ok: false,
      reason: 'relic',
      missing: { crystal_lens: 1 },
    });
    expect(canBuyUpgrade(turret, [], {}, resources)).toEqual({
      ok: false,
      reason: 'relic',
      missing: { crystal_lens: 1, relic_parts: 4 },
    });
    expect(canBuyUpgrade(turret, [], { relic_parts: 4, crystal_lens: 1 }, resources).ok).toBe(true);
  });

  it('asks in order: held, then rank, then the cost', () => {
    expect(canBuyUpgrade(fists, ['quake_fists'], {}, resources)).toMatchObject({ reason: 'owned' });
    expect(canBuyUpgrade(fists, [], {}, resources)).toMatchObject({ reason: 'rank' });
  });
});

describe('buyUpgrade', () => {
  it('adds the upgrade and spends its cost, the relic with it, leaving no zero counts', () => {
    const materials = { relic_parts: 5, crystal_lens: 1, ashstone: 7 };
    const owned = ['stone_knuckles'];
    const after = buyUpgrade(turret, owned, materials, resources);
    expect(after).toEqual({
      owned: ['stone_knuckles', 'turret_mount'],
      materials: { ashstone: 7, relic_parts: 1 },
    });
    expect(materials).toEqual({ relic_parts: 5, crystal_lens: 1, ashstone: 7 });
    expect(owned).toEqual(['stone_knuckles']);
  });

  it('throws on a refusal', () => {
    expect(() => buyUpgrade(turret, [], { relic_parts: 4 }, resources)).toThrow(
      /turret_mount refused \(relic\)/,
    );
    expect(() => buyUpgrade(knuckles, ['stone_knuckles'], {}, resources)).toThrow(/owned/);
  });
});
