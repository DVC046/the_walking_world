import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { SLOT_LOOKS } from '../rendering/materials/looks';
import { bySlot, kitLook, mergePieces, skinBySlot } from './merge';

/** One triangle, indexed. */
function triangle(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setIndex([0, 1, 2]);
  return g;
}

/** One triangle of an imported rework: its uv, as the glb's (quantized, normalized). */
function textured(): THREE.BufferGeometry {
  const g = triangle();
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array([0, 0, 65535, 0, 0, 32768]), 2, true));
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

  it('keeps an imported piece’s uv (card M5.C10), the rest at 0, and none when no piece has one', () => {
    const g = mergePieces([{ geometry: triangle() }, { geometry: textured() }]);
    const uv = g.getAttribute('uv');
    expect(uv.count).toBe(6);
    expect(uv.getX(0)).toBe(0);
    expect(uv.getX(4)).toBeCloseTo(1);
    expect(uv.getY(5)).toBeCloseTo(0.5, 3);
    expect(mergePieces([{ geometry: triangle() }]).getAttribute('uv')).toBeUndefined();
  });
});

describe('kitLook', () => {
  it('draws a look from code as its solid slots and each glow alone, an imported one whole on its texture', () => {
    const plain = kitLook([
      { slot: 'stone', geometry: triangle() },
      { slot: 'glow_ancient', geometry: triangle() },
    ]);
    expect(plain.map((p) => [p.slot, p.map])).toEqual([
      ['solid', null],
      ['glow_ancient', null],
    ]);
    const map = new THREE.Texture();
    const imported = kitLook([
      { slot: 'stone_dark', geometry: textured(), map },
      { slot: 'glow_ancient', geometry: textured(), map },
    ]);
    expect(imported.map((p) => [p.slot, p.map])).toEqual([['solid', map]]);
    const g = imported[0]?.geometry as THREE.BufferGeometry;
    expect(g.getAttribute('uv').count).toBe(6);
    // Its glow on the lit kit: the cracks' slot named, the stone's none.
    expect(g.getAttribute('glow').getW(0)).toBe(0);
    expect(g.getAttribute('glow').getW(3)).toBeGreaterThan(0);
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

  it('bends a smooth rework at its joints: each vertex on its two nodes by its weights (card M5.B5)', () => {
    const root = new THREE.Group();
    root.userData.ww = { nodes: { body: [0, 1, 0], arm: [0.2, 1.4, 0] } };
    const node = (name: string) => {
      const o = new THREE.Group();
      o.userData.ww = { node: name };
      return o;
    };
    const [body, arm] = [node('body'), node('arm')];
    root.add(body, arm);
    const g = triangle();
    // Corner 0 on the body alone, corner 1 half the body and half the arm, corner 2 on the arm.
    g.setAttribute(
      '_skin',
      new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0, 1, 2, 0.5, 0.5, 2, 2, 1, 0]), 4),
    );
    body.add(new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ name: 'cloth' })));
    const skinned = skinBySlot(root);
    const mesh = skinned.meshes[0] as THREE.SkinnedMesh;
    // One part, then the root, the body and the arm as bones.
    expect(mesh.skeleton.bones).toEqual([body.children[0], root, body, arm]);
    const index = mesh.geometry.getAttribute('skinIndex');
    const weight = mesh.geometry.getAttribute('skinWeight');
    expect([index.getX(1), index.getY(1), weight.getX(1), weight.getY(1)]).toEqual([2, 3, 0.5, 0.5]);
    expect([index.getX(2), weight.getX(2)]).toEqual([3, 1]);
    skinned.dispose();
  });

  it('draws an imported texture’s parts as a mesh of their own on it, bound to the same skeleton', () => {
    const root = new THREE.Group();
    const map = new THREE.Texture();
    const own = new THREE.MeshStandardNodeMaterial({ name: 'stone' });
    own.userData.map = map;
    root.add(
      new THREE.Mesh(triangle(), new THREE.MeshStandardNodeMaterial({ name: 'cloth' })),
      new THREE.Mesh(textured(), own),
    );
    const body = skinBySlot(root);
    expect(body.meshes.map((m) => m.name.split('/').pop())).toEqual(['kit', 'kit#1']);
    const [plain, tex] = body.meshes as THREE.SkinnedMesh[];
    expect(plain?.skeleton).toBe(tex?.skeleton);
    expect(tex?.geometry.getAttribute('skinIndex').getX(0)).toBe(1);
    expect(tex?.geometry.getAttribute('uv').count).toBe(3);
    expect(plain?.geometry.getAttribute('uv')).toBeUndefined();
    expect(body.materials[1]?.userData.map).toBe(map);
    body.dispose();
  });
});
