import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { type BakedKind, FRAMES } from './bake';
import { crowdBuffers, keyRow, mergedKind, placeBody } from './crowd';

function triangle(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  g.setIndex([0, 1, 2]);
  return g;
}

/** Two clips; part `p`'s key `f` of clip `c` a translation by (p, c, f). */
function kind(): BakedKind {
  const keys = (p: number) =>
    [0, 1].map((c) => {
      const out = new Float32Array((FRAMES + 1) * 16);
      for (let f = 0; f <= FRAMES; f++) new THREE.Matrix4().makeTranslation(p, c, f).toArray(out, f * 16);
      return out;
    });
  return {
    clips: ['walk', 'die'],
    parts: [
      { geometry: triangle(), slot: 'hollow_flesh', keys: keys(0), shadow: false, map: null },
      { geometry: triangle(), slot: 'glow_eye', keys: keys(1), shadow: false, map: null },
      { geometry: triangle(), slot: 'hollow_flesh', keys: keys(2), shadow: true, map: null },
    ],
  };
}

describe('mergedKind', () => {
  it("draws a kind's solid slots at once and a glow slot alone, the shadow with the one that holds its part", () => {
    const merged = mergedKind(kind());
    expect(merged.slots.map((s) => [s.slot, s.shadow])).toEqual([
      ['solid', true],
      ['glow_eye', false],
    ]);
    // Each vertex points at its part's first texel in a row.
    expect(Array.from(merged.slots[0]?.geometry.getAttribute('part').array ?? [])).toEqual([
      0, 0, 0, 8, 8, 8,
    ]);
  });

  it('keeps every key of every clip: a row a key, four texels a part (its columns)', () => {
    const merged = mergedKind(kind());
    const { width, height, data } = merged.keys.image as {
      width: number;
      height: number;
      data: Float32Array;
    };
    expect([width, height]).toEqual([12, 2 * (FRAMES + 1)]);
    // Part 2, clip 1, key 7: its translation, the fourth column.
    const at = (keyRow(1, 7) * width + 4 * 2 + 3) * 4;
    expect(Array.from(data.subarray(at, at + 4))).toEqual([2, 1, 7, 1]);
  });

  it('is made once per baked kind', () => {
    const baked = kind();
    expect(mergedKind(baked)).toBe(mergedKind(baked));
  });
});

describe('placeBody', () => {
  it('writes where a body stands, its squash, its turn and its key', () => {
    const b = crowdBuffers(2);
    placeBody(b, 1, 3, -0.2, 4, Math.PI / 2, 0.5, keyRow(1, 2));
    expect(Array.from(b.place.array.slice(4, 8))).toEqual([3, -0.2, 4, 0.5].map(Math.fround));
    expect(b.turn.getX(1)).toBeCloseTo(0);
    expect(b.turn.getY(1)).toBeCloseTo(1);
    expect(b.turn.getZ(1)).toBe(FRAMES + 1 + 2);
  });
});
