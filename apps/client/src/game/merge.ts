// Rigid parts drawn together (card M3.C5, docs/systems/effects.md#the-hollow): the parts of one material slot
// concatenated into one geometry, each vertex tagged with its part, so a body costs one draw a slot (and one shadow
// draw a slot) instead of one a part. The Hollow's crowd picks each part's baked matrix by its tag
// (hollow/crowd.ts); the Wayfarer skins each part to its own node, the node a bone (actors.tsx), so its clips play
// as before. Made when a screen opens, never per frame.
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import * as THREE from 'three/webgpu';

export interface Piece {
  readonly geometry: THREE.BufferGeometry;
  /** Applied to its positions and normals (none: as they are). */
  readonly matrix?: THREE.Matrix4;
}

/** A vertex attribute that marks every vertex of a piece with the same value. */
export interface Tag {
  readonly name: string;
  readonly itemSize: number;
  readonly type: 'float' | 'uint16';
  /** The value of each vertex of piece `i`. */
  readonly of: (i: number) => readonly number[];
}

/** A mirrored triangle's corners, in the order that turns it back. */
const TURN = [0, 2, 1] as const;
const v = new THREE.Vector3();
const normals = new THREE.Matrix3();

/** The pieces as one indexed geometry: positions, normals and `tags`, a mirrored piece's triangles turned back. */
export function mergePieces(pieces: readonly Piece[], tags: readonly Tag[] = []): THREE.BufferGeometry {
  let vertices = 0;
  let corners = 0;
  for (const p of pieces) {
    const n = p.geometry.getAttribute('position')?.count ?? 0;
    vertices += n;
    corners += p.geometry.index?.count ?? n;
  }
  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const index = vertices > 0xffff ? new Uint32Array(corners) : new Uint16Array(corners);
  const tagged = tags.map((t) =>
    t.type === 'uint16' ? new Uint16Array(vertices * t.itemSize) : new Float32Array(vertices * t.itemSize),
  );
  let at = 0;
  let ai = 0;
  pieces.forEach((p, i) => {
    const pos = p.geometry.getAttribute('position');
    const nor = p.geometry.getAttribute('normal');
    if (!pos) return;
    if (p.matrix) normals.getNormalMatrix(p.matrix);
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      if (p.matrix) v.applyMatrix4(p.matrix);
      v.toArray(position, (at + k) * 3);
      if (!nor) continue;
      v.fromBufferAttribute(nor, k);
      if (p.matrix) v.applyMatrix3(normals).normalize();
      v.toArray(normal, (at + k) * 3);
    }
    const idx = p.geometry.index;
    const count = idx?.count ?? pos.count;
    const mirrored = !!p.matrix && p.matrix.determinant() < 0;
    for (let k = 0; k < count; k++) {
      // A mirror turns a triangle's winding: its last two corners swap back.
      const c = mirrored ? k - (k % 3) + (TURN[k % 3] ?? 0) : k;
      index[ai + k] = at + (idx ? idx.getX(c) : c);
    }
    ai += count;
    tags.forEach((t, j) => {
      const value = t.of(i);
      const array = tagged[j] as Float32Array | Uint16Array;
      for (let k = 0; k < pos.count; k++)
        for (let c = 0; c < t.itemSize; c++) array[(at + k) * t.itemSize + c] = value[c] ?? 0;
    });
    at += pos.count;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  tags.forEach((t, j) => {
    g.setAttribute(t.name, new THREE.BufferAttribute(tagged[j] as Float32Array | Uint16Array, t.itemSize));
  });
  g.computeBoundingSphere();
  return g;
}

/** `items` by their slot, each slot in the order it first comes. */
export function bySlot<T>(items: readonly T[], slotOf: (item: T) => MaterialSlot): Map<MaterialSlot, T[]> {
  const out = new Map<MaterialSlot, T[]>();
  for (const item of items) {
    const slot = slotOf(item);
    const list = out.get(slot);
    if (list) list.push(item);
    else out.set(slot, [item]);
  }
  return out;
}

export interface SkinnedBody {
  /** One a slot, under the body's root. */
  readonly meshes: readonly THREE.SkinnedMesh[];
  /** Their materials: copies of the parts' (to fade the body alone). */
  readonly materials: readonly THREE.Material[];
  /** The parts in the skeleton's order: a vertex's `skinIndex.x` names its part here. */
  readonly bones: readonly THREE.Object3D[];
  /** Takes the merged meshes away and shows the parts again. */
  dispose(): void;
}

const isSlot = (name: string | undefined): name is MaterialSlot =>
  !!name && (MATERIAL_SLOTS as readonly string[]).includes(name);

/**
 * The meshes of a slot under `root` (at rest) as one skinned mesh a slot: each part is a bone of itself, kept where it
 * was but not drawn, so whatever moves its node (the clips, an attachment's socket) moves its vertices as before.
 */
export function skinBySlot(root: THREE.Object3D): SkinnedBody {
  root.updateMatrixWorld(true);
  const parts: THREE.Mesh[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (
      mesh.isMesh &&
      !(mesh as THREE.SkinnedMesh).isSkinnedMesh &&
      isSlot((mesh.material as THREE.Material)?.name)
    )
      parts.push(mesh);
  });
  const into = root.matrixWorld.clone().invert();
  // Any node serves as a bone: the skeleton reads only its world matrix.
  const skeleton = new THREE.Skeleton(parts as unknown as THREE.Bone[]);
  const slotOf = (p: THREE.Mesh) => (p.material as THREE.Material).name as MaterialSlot;
  const meshes = [...bySlot(parts, slotOf)].map(([slot, list]) => {
    const geometry = mergePieces(
      list.map((p) => ({
        geometry: p.geometry,
        matrix: new THREE.Matrix4().multiplyMatrices(into, p.matrixWorld),
      })),
      [
        {
          name: 'skinIndex',
          itemSize: 4,
          type: 'uint16',
          of: (j) => [parts.indexOf(list[j] as THREE.Mesh), 0, 0, 0],
        },
        { name: 'skinWeight', itemSize: 4, type: 'float', of: () => [1, 0, 0, 0] },
      ],
    );
    const mesh = new THREE.SkinnedMesh(
      geometry,
      ((list[0] as THREE.Mesh).material as THREE.Material).clone(),
    );
    mesh.name = `${root.name}/${slot}`;
    mesh.castShadow = list.some((p) => p.castShadow);
    mesh.receiveShadow = list.some((p) => p.receiveShadow);
    // Its bounds move with its bones: it is always near the camera's look.
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.bind(skeleton);
    return mesh;
  });
  for (const p of parts) p.visible = false;
  return {
    meshes,
    materials: meshes.map((m) => m.material as THREE.Material),
    bones: parts,
    dispose() {
      for (const m of meshes) {
        m.removeFromParent();
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
      for (const p of parts) p.visible = true;
    },
  };
}
