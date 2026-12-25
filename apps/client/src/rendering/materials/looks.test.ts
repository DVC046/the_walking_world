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

  // Phones outdoors wash the hue out: what must read on the ash differs from it in lightness (WCAG contrast).
  it('set what must be seen apart from the ash by lightness, not hue alone', () => {
    const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const luminance = (rgb: number) =>
      0.2126 * linear(((rgb >> 16) & 255) / 255) +
      0.7152 * linear(((rgb >> 8) & 255) / 255) +
      0.0722 * linear((rgb & 255) / 255);
    const contrast = (a: number, b: number) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
      return (hi + 0.05) / (lo + 0.05);
    };
    const ash = SLOT_LOOKS.ash.color;
    // The Hollow dark against it (11-art-direction.md#silhouettes), their bodies darker than the ground.
    for (const slot of ['hollow_flesh', 'hollow_shell'] as const) {
      expect(luminance(SLOT_LOOKS[slot].color)).toBeLessThan(luminance(ash));
      expect(contrast(SLOT_LOOKS[slot].color, ash), slot).toBeGreaterThanOrEqual(1.4);
    }
    // The Wayfarer's cloak, the warnings' ember, discoveries' gold and the road light on it.
    expect(contrast(SCENE.cloth, ash)).toBeGreaterThanOrEqual(3);
    expect(contrast(SCENE.ember, ash)).toBeGreaterThanOrEqual(3);
    expect(contrast(SCENE.gold, ash)).toBeGreaterThanOrEqual(3);
    expect(contrast(SCENE.road, ash)).toBeGreaterThanOrEqual(1.8);
  });
});
