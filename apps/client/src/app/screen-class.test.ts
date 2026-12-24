import { describe, expect, it } from 'vitest';
import { layoutOf, screenClassOf } from './screen-class';

describe('screen classes', () => {
  it('names the reference sizes and the smallest phone', () => {
    expect(screenClassOf(390, 844)).toBe('phone');
    expect(screenClassOf(360, 640)).toBe('phone');
    expect(screenClassOf(844, 390)).toBe('phone');
    expect(screenClassOf(820, 1180)).toBe('tablet');
    expect(screenClassOf(1024, 768)).toBe('tablet');
    expect(screenClassOf(1180, 820)).toBe('desktop');
    expect(screenClassOf(1440, 900)).toBe('desktop');
  });

  it('gives each class its layout, and a phone one for each way it is held', () => {
    expect(layoutOf(390, 844)).toBe('column');
    expect(layoutOf(844, 390)).toBe('sideways');
    expect(layoutOf(820, 1180)).toBe('wide');
    expect(layoutOf(1024, 768)).toBe('docked');
    expect(layoutOf(1180, 820)).toBe('docked');
    expect(layoutOf(1440, 900)).toBe('docked');
  });
});
