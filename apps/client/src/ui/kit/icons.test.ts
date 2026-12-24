import { BOONS } from '@ww/game-data';
import { describe, expect, it } from 'vitest';
import { isIconName } from './icons';

describe('the icon set', () => {
  it('draws the icon every boon names', () => {
    expect(BOONS.map((b) => b.icon).filter((name) => !isIconName(name))).toEqual([]);
  });
});
