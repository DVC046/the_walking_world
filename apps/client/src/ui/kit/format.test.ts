import { describe, expect, it } from 'vitest';
import { amount, cx, percent, signed } from './format';

describe('kit formatting', () => {
  it('writes signed amounts with a true minus', () => {
    expect(signed(4)).toBe('+4');
    expect(signed(-1)).toBe('−1');
    expect(signed(0)).toBe('0');
    expect(amount(-2)).toBe('−2');
    expect(amount(14)).toBe('14');
  });

  it('clamps a share to a whole percentage', () => {
    expect(percent(14, 22)).toBe('64%');
    expect(percent(30, 22)).toBe('100%');
    expect(percent(-3, 22)).toBe('0%');
    expect(percent(1, 0)).toBe('0%');
  });

  it('joins class names, skipping what is off', () => {
    expect(cx('a', false, 'b', undefined, null)).toBe('a b');
  });
});
