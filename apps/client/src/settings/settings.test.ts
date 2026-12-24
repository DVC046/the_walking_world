import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, sanitize } from './settings';

describe('settings', () => {
  it('keeps a well-formed document', () => {
    expect(sanitize({ version: 1, language: 'hu' })).toEqual({ version: 1, language: 'hu' });
    expect(sanitize({ version: 1, language: 'pt-BR' }).language).toBe('pt-BR');
  });

  it('falls back to the defaults for anything malformed', () => {
    expect(sanitize(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitize('en')).toEqual(DEFAULT_SETTINGS);
    expect(sanitize({ language: 42 })).toEqual(DEFAULT_SETTINGS);
    expect(sanitize({ language: '<script>' })).toEqual(DEFAULT_SETTINGS);
    expect(sanitize({ language: 'en', extra: true })).toEqual({ version: 1, language: 'en' });
  });
});
