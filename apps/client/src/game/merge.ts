// Rigid parts drawn together (cards M3.C5, M5.D6; docs/systems/effects.md#the-hollow): parts concatenated into one
// geometry, each vertex tagged with its part and its slot's look (the kit material), so a body costs one draw (and one
// shadow draw) instead of one a part and a slot. The Hollow's crowd picks each part's baked matrix by its tag
// (hollow/crowd.ts); a skinned body skins each part to its own node, the node a bone (actors.tsx), so its clips play
// as before. An imported rework's parts keep their `uv` and draw on its texture, one object a texture (card M5.C10).
// Made when a screen opens, never per frame.
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import * as THREE from 'three/webgpu';
import { kitMaterial, kitTags, mapOf } from '../rendering/materials/library';
import { isGlow } from '../rendering/materials/looks';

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

/**
 * The pieces as one indexed geometry: positions, normals, their `uv` when any has one (an imported rework's; 0 for
 * the rest) and `tags`, a mirrored piece's triangles turned back.
 */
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
  const uv = pieces.some((p) => p.geometry.getAttribute('uv')) ? new Float32Array(vertices * 2) : null;
  const index = vertices > 0xffff ? new Uint32Array(corners) : new Uint16Array(corners);
  const tagged = tags.map((t) =>
    t.type === 'uint16' ? new Uint16Array(vertices * t.itemSize) : new Float32Array(vertices * t.itemSize),
  );
  let at = 0;
  let ai = 0;
  pieces.forEach((p, i) => {
    const pos = p.geometry.getAttribute('position');
    const nor = p.geometry.getAttribute('normal');
    const tex = p.geometry.getAttribute('uv');
    if (!pos) return;
    if (uv && tex)
      for (let k = 0; k < pos.count; k++) {
        uv[(at + k) * 2] = tex.getX(k);
        uv[(at + k) * 2 + 1] = tex.getY(k);
      }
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
    // A rework's mended vertices (tools/pipeline/src/mend.ts) carry their own colour in place of their slot's.
    const mend = p.geometry.getAttribute('_mend');
    const kit = tagged[tags.findIndex((t) => t.name === 'kit')];
    const trim = tagged[tags.findIndex((t) => t.name === 'trim')];
    if (mend && kit && trim)
      for (let k = 0; k < pos.count; k++) {
        if (mend.getW(k) < 0.5) continue;
        kit[(at + k) * 4] = mend.getX(k);
        kit[(at + k) * 4 + 1] = mend.getY(k);
        kit[(at + k) * 4 + 2] = mend.getZ(k);
        trim[(at + k) * 3 + 2] = 1;
      }
    at += pos.count;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  tags.forEach((t, j) => {
    g.setAttribute(t.name, new THREE.BufferAttribute(tagged[j] as Float32Array | Uint16Array, t.itemSize));
  });
  g.computeBoundingSphere();
  return g;
}

/** `items` by their slot, each slot in the order it first comes. */
export function bySlot<T, K = MaterialSlot>(items: readonly T[], slotOf: (item: T) => K): Map<K, T[]> {
  const out = new Map<K, T[]>();
  for (const item of items) {
    const slot = slotOf(item);
    const list = out.get(slot);
    if (list) list.push(item);
    else out.set(slot, [item]);
  }
  return out;
}

export interface SkinnedBody {
  /** The body's one (`<root>/kit`, none without parts) and one an imported texture (`<root>/kit#<n>`), under its root. */
  readonly meshes: readonly THREE.SkinnedMesh[];
  /** Their materials, the body's own (to fade it alone): the lit kit (rendering/materials/library.ts). */
  readonly materials: readonly THREE.Material[];
  /** The parts in the skeleton's order: a vertex's `skinIndex.x` names its part here. */
  readonly bones: readonly THREE.Object3D[];
  /** A smooth rework's nodes, bones after the parts: a smooth vertex's `skinIndex.x` is `bones.length` + its node's place here. */
  readonly nodes: readonly THREE.Object3D[];
  /** Takes the merged meshes away and shows the parts again. */
  dispose(): void;
}

const isSlot = (name: string | undefined): name is MaterialSlot =>
  !!name && (MATERIAL_SLOTS as readonly string[]).includes(name);

/** What a crowd's part is drawn with: the solid kit, or its glow slot's own batch (the Hollow's eyes are tinted alone). */
export const drawnAs = (slot: MaterialSlot): MaterialSlot | 'solid' => (isGlow(slot) ? slot : 'solid');

/**
 * The meshes of the slots under `root` (at rest) as one skinned mesh, each vertex tagged with its slot's look and
 * light (the lit `kitMaterial`, card M5.D6: three's cost is per object; one mesh a texture, M5.C10). Each part is a bone of itself, kept where it
 * was but not drawn, so whatever moves its node (the clips, an attachment's socket) moves its vertices as before. A
 * part on a material of its own (not named by a slot: the Maw's weak points) is left to be drawn alone.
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
  if (parts.length === 0) return { meshes: [], materials: [], bones: [], nodes: [], dispose() {} };
  const into = root.matrixWorld.clone().invert();
  // A smooth rework's nodes (its `_skin` names them: the root, then the declared nodes), bones after the parts.
  const nodes = skinNodesOf(root);
  // Any node serves as a bone: the skeleton reads only its world matrix.
  const skeleton = new THREE.Skeleton([...parts, ...nodes] as unknown as THREE.Bone[]);
  const slotOf = (p: THREE.Mesh) => (p.material as THREE.Material).name as MaterialSlot;
  const looks = parts.map((p) => kitTags(slotOf(p)));
  // One mesh for the parts from code, one an imported texture.
  const byMap = bySlot(
    parts.map((p, j) => ({ p, j })),
    ({ p }) => mapOf(p.material),
  );
  const meshes = [...byMap].map(([map, list], n) => {
    const tag = (i: number) => looks[list[i]?.j ?? 0];
    const geometry = mergePieces(
      list.map(({ p }) => ({
        geometry: p.geometry,
        matrix: new THREE.Matrix4().multiplyMatrices(into, p.matrixWorld),
      })),
      [
        { name: 'skinIndex', itemSize: 4, type: 'uint16', of: (i) => [list[i]?.j ?? 0, 0, 0, 0] },
        { name: 'skinWeight', itemSize: 4, type: 'float', of: () => [1, 0, 0, 0] },
        { name: 'kit', itemSize: 4, type: 'float', of: (i) => tag(i)?.kit ?? [] },
        { name: 'trim', itemSize: 3, type: 'float', of: (i) => tag(i)?.trim ?? [] },
        { name: 'glow', itemSize: 4, type: 'float', of: (i) => tag(i)?.glow ?? [] },
      ],
    );
    if (nodes.length)
      smoothSkin(
        geometry,
        list.map(({ p }) => p.geometry),
        parts.length,
      );
    const name = map ? `${root.name}/kit#${n}` : `${root.name}/kit`;
    const mesh = new THREE.SkinnedMesh(geometry, kitMaterial(name, true, map));
    mesh.name = name;
    mesh.castShadow = list.some(({ p }) => p.castShadow);
    mesh.receiveShadow = list.some(({ p }) => p.receiveShadow);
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
    nodes,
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

/** The objects a smooth rework's `_skin` indexes: its root (whose extras declare the nodes), then each node. */
function skinNodesOf(root: THREE.Object3D): THREE.Object3D[] {
  let asset: THREE.Object3D | undefined;
  let skinned = false;
  root.traverse((o) => {
    if (!asset && (o.userData as { ww?: { nodes?: object } }).ww?.nodes) asset = o;
    if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry?.getAttribute('_skin')) skinned = true;
  });
  if (!asset || !skinned) return [];
  const top = asset;
  const declared = Object.keys((top.userData as { ww: { nodes: object } }).ww.nodes);
  const byNode = new Map<string, THREE.Object3D>();
  top.traverse((o) => {
    const node = (o.userData as { ww?: { node?: string } }).ww?.node;
    if (node && !byNode.has(node)) byNode.set(node, o);
  });
  return [top, ...declared.map((name) => byNode.get(name) ?? top)];
}

/**
 * A smooth rework's vertices (card M5.B5) skinned to their two nodes by their weights (`_skin`: [a, b, wa, wb], a and
 * b indexing the nodes, which follow the parts in the skeleton); a part without it stays on itself.
 */
export function smoothSkin(
  geometry: THREE.BufferGeometry,
  pieces: readonly THREE.BufferGeometry[],
  first: number,
) {
  const index = geometry.getAttribute('skinIndex') as THREE.BufferAttribute;
  const weight = geometry.getAttribute('skinWeight') as THREE.BufferAttribute;
  let at = 0;
  for (const piece of pieces) {
    const skin = piece.getAttribute('_skin');
    const count = piece.getAttribute('position')?.count ?? 0;
    if (skin)
      for (let k = 0; k < count; k++) {
        index.setXYZW(at + k, first + skin.getX(k), first + skin.getY(k), 0, 0);
        weight.setXYZW(at + k, skin.getZ(k), skin.getW(k), 0, 0);
      }
    at += count;
  }
  index.needsUpdate = true;
  weight.needsUpdate = true;
}

/** A part of a still look as `kitLook` gives it. */
export interface KitPart {
  /** A glow slot drawn alone on the library's material, or the slots on the kit. */
  readonly slot: MaterialSlot | 'solid';
  readonly geometry: THREE.BufferGeometry;
  /** Made here: the caller disposes it. */
  readonly merged: boolean;
  /** An imported rework's texture: its every slot on the lit kit (`kitMaterial(name, true, map)`), glows included. */
  readonly map: THREE.Texture | null;
}

/**
 * A still look's slots drawn as few objects (card M5.D6): its solid slots as one geometry on the kit (each vertex its
 * slot's look), each glow slot as it was. An imported rework (its texture, card M5.C10) is one geometry on the lit
 * kit, its glow slots too: one object a texture.
 */
export function kitLook(
  look: readonly {
    readonly slot: MaterialSlot;
    readonly geometry: THREE.BufferGeometry;
    readonly map?: THREE.Texture | null;
  }[],
): KitPart[] {
  const map = look.find((s) => s.map)?.map ?? null;
  // What is built in code onto an imported model (a statue's plinth) draws on the plain kit beside it.
  const plain = look.filter((s) => !s.map);
  if (map && plain.length) return [...kitLook(look.filter((s) => s.map)), ...kitLook(plain)];
  const solid = map ? [...look] : look.filter((s) => !isGlow(s.slot));
  const glows = map
    ? []
    : look.filter((s) => isGlow(s.slot)).map((s) => ({ ...s, merged: false, map: null }));
  if (solid.length === 0) return glows;
  const tags = solid.map((s) => kitTags(s.slot));
  const geometry = mergePieces(solid, [
    { name: 'kit', itemSize: 4, type: 'float', of: (i) => tags[i]?.kit ?? [] },
    { name: 'trim', itemSize: 3, type: 'float', of: (i) => tags[i]?.trim ?? [] },
    ...(map
      ? [{ name: 'glow', itemSize: 4, type: 'float' as const, of: (i: number) => tags[i]?.glow ?? [] }]
      : []),
  ]);
  return [{ slot: 'solid', geometry, merged: true, map }, ...glows];
}
