import { describe, expect, it } from 'vitest';
import { TEST_COLOSSUS, TEST_MAP, TEST_WAYFARER, testOptions } from './fixtures';
import { createWorld, emit, RULES_VERSION, stream } from './world';

describe('createWorld', () => {
  it('places the Wayfarer at the start and the colossus at the route, facing along it', () => {
    const w = createWorld(testOptions());
    expect(w.rulesVersion).toBe(RULES_VERSION);
    expect(w.step).toBe(0);
    expect([w.wayfarer.x, w.wayfarer.z]).toEqual([TEST_MAP.start.x, TEST_MAP.start.z]);
    expect(w.wayfarer.health).toBe(TEST_WAYFARER.health);
    expect([w.colossus.x, w.colossus.z, w.colossus.heading]).toEqual([12, 0, 0]);
    expect(w.colossus.vitality).toBe(TEST_COLOSSUS.vitality);
  });

  it('carries the vitality in, never above the maximum', () => {
    const o = testOptions();
    expect(createWorld({ ...o, start: { ...o.start, vitality: 1200 } }).colossus.vitality).toBe(1200);
    expect(createWorld({ ...o, start: { ...o.start, vitality: 1e9 } }).colossus.vitality).toBe(3000);
  });

  it('refuses content that is not there and maps that cannot be walked', () => {
    const o = testOptions();
    expect(() => createWorld({ ...o, start: { ...o.start, colossus: 'nobody' } })).toThrow(
      /colossus "nobody"/,
    );
    expect(() => createWorld({ ...o, start: { ...o.start, boons: ['nothing'] } })).toThrow(/boon/);
    expect(() => createWorld({ ...o, start: { ...o.start, wayfarer: 'toString' } })).toThrow(/wayfarer/);
    expect(() => createWorld({ ...o, map: { ...TEST_MAP, route: [{ x: 1, z: 1 }] } })).toThrow(/route/);
    expect(() => createWorld({ ...o, map: { ...TEST_MAP, start: { x: -1, z: 0 } } })).toThrow(/outside/);
  });

  it('gives named streams that do not shift each other and count their draws', () => {
    const a = createWorld(testOptions());
    const b = createWorld(testOptions());
    stream(a, 'offer').next();
    const fromA = stream(a, 'spawn').uint32();
    const fromB = stream(b, 'spawn').uint32();
    expect(fromA).toBe(fromB);
    expect(stream(a, 'offer').draws).toBe(1);
    expect(stream(a, 'spawn')).toBe(a.streams.get('spawn'));
    expect(() => stream(a, 'offer').fork()).toThrow();
  });

  it('stamps events with the step', () => {
    const w = createWorld(testOptions());
    emit(w, 'phase', 1, 2, { ref: 'calm' });
    expect(w.events).toEqual([{ type: 'phase', step: 0, x: 1, z: 2, ref: 'calm' }]);
  });
});
