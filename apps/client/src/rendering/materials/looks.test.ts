import { MATERIAL_SLOTS } from '@ww/shared/rules/assets';
import { describe, expect, it } from 'vitest';
import { SCENE } from '../palette';
import { isGlow, mix, SLOT_LOOKS } from './looks';

describe('the material looks', () => {
  it('give every slot a colour, and exactly the glow slots a light', () => {
    expect(Object.keys(SLOT_LOOKS).sort()).toEqual([...MATERIAL_SLOTS].sort());
    for (const slot of MATERIAL_SLOTS) {
      const look = SLOT_LOOKS[slot];
      expect(Number.isInteger(look.color) && look.color >= 0 && look.color <= 0xffffff).toBe(true);
      expect(look.roughness).toBeGreaterThan(0);
      expect(isGlow(slot)).toBe(slot.startsWith('glow_'));
    }
  });

  it('take their colours from the scene palette', () => {
    expect(SLOT_LOOKS.stone.color).toBe(SCENE.stone);
    expect(SLOT_LOOKS.glow_core.emissive?.color).toBe(SCENE.core);
    expect(mix(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(mix(SCENE.ash, SCENE.road, 0)).toBe(SCENE.ash);
  });
});
