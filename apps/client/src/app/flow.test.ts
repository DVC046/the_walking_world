import { describe, expect, it } from 'vitest';
import { initialScreen } from './flow';

describe('the flow', () => {
  it('opens on the title, and on the gallery only in development', () => {
    expect(initialScreen('', true)).toBe('title');
    expect(initialScreen('?gallery', true)).toBe('gallery');
    expect(initialScreen('?gallery', false)).toBe('title');
    expect(initialScreen('?lang=qps&gl=webgl2', true)).toBe('title');
  });
});
