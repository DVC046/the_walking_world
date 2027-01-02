import { describe, expect, it } from 'vitest';
import { firstArt, loadingArt } from './LoadingScreen';

const COMMON = ['load_shrine', 'load_rest'];

describe('the loading screen painting', () => {
  it('shows a map its own painting the first time, then its own or a common one, never another map’s', () => {
    expect(loadingArt(0, 'map.broken_causeway.name')).toBe('load_causeway');
    for (let load = 0; load < 12; load++) {
      expect(['load_causeway', ...COMMON]).toContain(loadingArt(load, 'map.broken_causeway.name'));
    }
  });

  it('lends a map without a painting the nearest one, or a common one after', () => {
    expect(loadingArt(0, 'map.pale_drifts.name')).toBe('load_causeway');
    expect(loadingArt(0, 'map.cinder_wood.name')).toBe('load_rest');
    for (let load = 0; load < 12; load++) expect(COMMON).toContain(loadingArt(load, 'map.cinder_wood.name'));
  });

  it('shows a load not yet named a common painting, and a late name its map’s own once', () => {
    for (let load = 0; load < 12; load++) expect(COMMON).toContain(loadingArt(load, null));
    expect(firstArt('map.hollow_ravine.name')).toBe('load_ravine');
    expect(firstArt('map.hollow_ravine.name')).toBeNull();
    expect(firstArt(null)).toBeNull();
  });
});
