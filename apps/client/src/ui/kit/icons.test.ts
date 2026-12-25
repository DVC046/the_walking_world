import { BOONS, DISCOVERIES, MEMORIES, UPGRADES } from '@ww/game-data';
import { ARCHIVE_SECTIONS } from '@ww/shared/rules/archive';
import { Zone } from '@ww/shared/schemas';
import { describe, expect, it } from 'vitest';
import { ARCHIVE_ICONS, isIconName, memoryIcon, siteIcon, upgradeIcon, ZONE_ICONS } from './icons';

describe('the icon set', () => {
  it('draws the icon every boon names', () => {
    expect(BOONS.map((b) => b.icon).filter((name) => !isIconName(name))).toEqual([]);
  });

  it('draws every upgrade and memory its own icon', () => {
    expect(UPGRADES.filter((u) => upgradeIcon(u) !== u.id).map((u) => u.id)).toEqual([]);
    expect(MEMORIES.filter((m) => memoryIcon(m.id) !== m.id).map((m) => m.id)).toEqual([]);
  });

  it('draws every zone, every site kind the content places and every Archive section, each its own', () => {
    expect(Object.keys(ZONE_ICONS).sort()).toEqual([...Zone.options].sort());
    expect(Object.keys(ARCHIVE_ICONS)).toEqual([...ARCHIVE_SECTIONS]);
    expect(new Set(Object.values(ARCHIVE_ICONS)).size).toBe(ARCHIVE_SECTIONS.length);
    expect(DISCOVERIES.filter((d) => siteIcon(d.kind) !== d.kind).map((d) => d.id)).toEqual([]);
    for (const name of [...Object.values(ZONE_ICONS), ...Object.values(ARCHIVE_ICONS)]) {
      expect(isIconName(name), name).toBe(true);
    }
  });

  it('falls back to the zone, a discovery and a memory for what has no icon of its own', () => {
    expect(upgradeIcon({ id: 'unknown_upgrade', zone: 'legs' })).toBe('zone_legs');
    expect(siteIcon('grove')).toBe('discovery');
    expect(memoryIcon('unknown_memory')).toBe('memory');
  });
});
