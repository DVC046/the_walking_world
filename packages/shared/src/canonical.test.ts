import { describe, expect, it } from 'vitest';
import { canonicalJson, hashValue } from './canonical';

describe('canonical JSON', () => {
  it('sorts keys, drops undefined and writes no whitespace', () => {
    expect(canonicalJson({ b: 1, a: [true, null, 'x'], c: undefined })).toBe('{"a":[true,null,"x"],"b":1}');
    expect(canonicalJson({ z: { y: 2, x: 1 } })).toBe(canonicalJson({ z: { x: 1, y: 2 } }));
    expect(canonicalJson(-0)).toBe('0');
  });

  it('refuses fractions and non-data: nothing hashed may hold them', () => {
    expect(() => canonicalJson(0.5)).toThrow(TypeError);
    expect(() => canonicalJson(Number.NaN)).toThrow(TypeError);
    expect(() => canonicalJson({ f: () => 1 })).toThrow(TypeError);
  });

  it('hashes equal data equally and different data differently', () => {
    const a = hashValue({ tiles: [0, 1, 2], seed: 'kestrel' });
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(hashValue({ seed: 'kestrel', tiles: [0, 1, 2] })).toBe(a);
    expect(hashValue({ seed: 'kestrel', tiles: [0, 2, 1] })).not.toBe(a);
  });

  it('keeps its bytes: a pinned hash (changing it invalidates every stored site hash)', () => {
    expect(hashValue({ a: 1, b: ['x', 2] })).toMatchInlineSnapshot(`"11e8eba56a5d4be1"`);
  });
});
