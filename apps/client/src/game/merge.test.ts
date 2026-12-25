import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { SLOT_LOOKS } from '../rendering/materials/looks';
import { bySlot, mergePieces, skinBySlot } from './merge';

/** One triangle, indexed. */
function triangle(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setIndex([0, 1, 2]);
  return g;
}

describe('mergePieces', () => {
  it('concatenates the pieces, their corners offset, each vertex tagged with its piece', () => {
    const moved = new THREE.Matrix4().makeTranslation(5, 0, 0);
    const g = mergePieces(
      [{ geometry: triangle() }, { geometry: triangle(), matrix: moved }],
      [{ name: 'part', itemSize: 1, type: 'float', of: (i) => [4 * i] }],
    );
    expect(g.getAttribute('position').count).toBe(6);
    expect(Array.from(g.index?.array ?? [])).toEqual([0, 1, 2, 3, 4, 5]);
    expect(g.getAttribute('position').getX(4)).toBe(6);
    expect(Array.from(g.getAttribute('part').array)).toEqual([0, 0, 0, 4, 4, 4]);
  });

  it('turns a mirrored piece’s triangles back, so they still face out', () => {
    const g = mergePieces([{ geometry: triangle(), matrix: new THREE.Matrix4().makeScale(-1, 1, 1) }]);
    expect(Array.from(g.index?.array ?? [])).toEqual([0, 2, 1]);
    // The normal is mirrored with it, still of unit length.
    expect(g.getAttribute('normal').getZ(0)).toBeCloseTo(1);
  });
});

describe('bySlot', () => {
  it('groups by slot, each slot in the order it first comes', () => {
    const groups = bySlot(['a1', 'b1', 'a2'], (s) => (s[0] === 'a' ? 'hollow_flesh' : 'glow_eye'));
    expect([...groups]).toEqual([
      ['hollow_flesh', ['a1', 'a2']],
      ['glow_eye', ['b1']],
    ]);
  });
});

describe('skinBySlot', () => {
  it('draws every slot as one skinned mesh, each part bound to itself, and gives the parts back on dispose', () => {
    const root = new THREE.Group();
    const arm = new THREE.Group();
    arm.position.set(0, 1, 0);
    const slot = (name: string) => new THREE.MeshStandardNodeMaterial({ name });
    const parts = [
      new THREE.Mesh(triangle(), slot('hollow_flesh')),
      new THREE.Mesh(triangle(), slot('glow_eye')),
      new THREE.Mesh(triangle(), slot('hollow_shell')),
    ];
    root.add(parts[0] as THREE.Mesh, arm);
    arm.add(parts[1] as THREE.Mesh, parts[2] as THREE.Mesh);
    const body = skinBySlot(root);
    expect(body.meshes.map((m) => m.name.split('/').pop())).toEqual(['kit']);
    expect(parts.every((p) => !p.visible)).toBe(true);
    const flesh = body.meshes[0] as THREE.SkinnedMesh;
    // The arm's part stands where it stood, and its vertices follow its bone.
    expect(flesh.geometry.getAttribute('position').getY(3)).toBe(1);
    expect(Array.from(flesh.geometry.getAttribute('skinIndex').array).filter((_, i) => i % 4 === 0)).toEqual([
      0, 0, 0, 1, 1, 1, 2, 2, 2,
    ]);
    // Each vertex carries its own slot's look: the flesh's roughness, then the shell's.
    const kit = flesh.geometry.getAttribute('kit');
    expect(kit.getW(0)).toBeCloseTo(SLOT_LOOKS.hollow_flesh.roughness);
    expect(kit.getW(6)).toBeCloseTo(SLOT_LOOKS.hollow_shell.roughness);
    // The eye's light, its slot named; the flesh's none.
    const glow = flesh.geometry.getAttribute('glow');
    expect(glow.getW(0)).toBe(0);
    expect(glow.getW(3)).toBeGreaterThan(0);
    body.dispose();
    expect(root.children).not.toContain(flesh);
    expect(parts.every((p) => p.visible)).toBe(true);
  });
});
