import { describe, expect, it } from 'vitest';
import { detectPlatform } from './platform';

describe('platform', () => {
  it('is the web unless a shell says otherwise', () => {
    expect(detectPlatform({})).toBe('web');
    expect(detectPlatform({ Capacitor: { isNativePlatform: () => false } })).toBe('web');
    expect(detectPlatform({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' } })).toBe(
      'ios',
    );
    expect(
      detectPlatform({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' } }),
    ).toBe('android');
    expect(detectPlatform({ walkingWorldDesktop: {} })).toBe('desktop');
  });
});
