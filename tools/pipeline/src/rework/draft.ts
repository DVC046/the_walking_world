// Reading a draft (ADR 0027): every mesh of its scene flattened to one soup in the draft's space, the
// base colour texture it is painted with, and for a skinned draft its bones (each vertex's strongest).
// The rest of a draft's material (metal, roughness, normal maps) is dropped: the client owns the look.
import { type Document, type Node as GltfNode, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import type { Soup } from './mesh';

export interface Bone {
  name: string;
  /** Its parent bone's name, null at the root. */
  parent: string | null;
}

export interface Draft {
  soup: Soup;
  /** The base colour texture, as the draft holds it (PNG or JPEG). */
  texture: Uint8Array;
  /** A skinned draft's bones; `soup.bone` indexes them. Empty for a static one. */
  bones: Bone[];
}

const apply = (m: number[], x: number, y: number, z: number): [number, number, number] => [
  (m[0] as number) * x + (m[4] as number) * y + (m[8] as number) * z + (m[12] as number),
  (m[1] as number) * x + (m[5] as number) * y + (m[9] as number) * z + (m[13] as number),
  (m[2] as number) * x + (m[6] as number) * y + (m[10] as number) * z + (m[14] as number),
];

const determinant = (m: number[]) =>
  (m[0] as number) * ((m[5] as number) * (m[10] as number) - (m[6] as number) * (m[9] as number)) -
  (m[4] as number) * ((m[1] as number) * (m[10] as number) - (m[2] as number) * (m[9] as number)) +
  (m[8] as number) * ((m[1] as number) * (m[6] as number) - (m[2] as number) * (m[5] as number));

export async function readDraftDocument(bytes: Uint8Array): Promise<Document> {
  await MeshoptDecoder.ready;
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
    .readBinary(bytes);
}

/** The draft's soup, texture and bones. Throws a sentence when it is not one textured model. */
export function flattenDraft(doc: Document): Draft {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const vertexBone: number[] = [];
  const bones: Bone[] = [];
  const boneIndex = new Map<GltfNode, number>();
  let texture: Uint8Array | undefined;
  let skinned = false;
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const nodes: GltfNode[] = [];
  scene?.traverse((node) => {
    if (node.getMesh()) nodes.push(node);
  });
  if (nodes.length === 0) throw new Error('the draft has no mesh');
  for (const node of nodes) {
    const skin = node.getSkin();
    if (skin) {
      skinned = true;
      const joints = new Set(skin.listJoints());
      for (const joint of skin.listJoints())
        if (!boneIndex.has(joint)) {
          boneIndex.set(joint, bones.length);
          const parent = joint.getParentNode();
          bones.push({
            name: joint.getName(),
            parent: parent && joints.has(parent) ? parent.getName() : null,
          });
        }
    }
    // A skinned mesh is drawn by its joints, which at rest put its vertices where they are written.
    const matrix = skin ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : [...node.getWorldMatrix()];
    const flip = determinant(matrix) < 0;
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      if (primitive.getMode() !== 4) throw new Error('the draft has a primitive that is not triangles');
      const image = primitive.getMaterial()?.getBaseColorTexture()?.getImage();
      if (image && !texture) texture = image;
      else if (image && texture !== image && !sameBytes(image, texture as Uint8Array))
        throw new Error('the draft is painted with more than one texture: one per asset');
      const position = primitive.getAttribute('POSITION');
      if (!position) continue;
      const uv = primitive.getAttribute('TEXCOORD_0');
      const base = positions.length / 3;
      const p: number[] = [];
      const t: number[] = [];
      for (let i = 0; i < position.getCount(); i++) {
        position.getElement(i, p);
        positions.push(...apply(matrix, p[0] as number, p[1] as number, p[2] as number));
        if (uv) uv.getElement(i, t);
        uvs.push(uv ? (t[0] as number) : 0, uv ? (t[1] as number) : 0);
      }
      if (skin) vertexBone.push(...strongestJoints(primitive, skin.listJoints(), boneIndex));
      else if (skinned) for (let i = 0; i < position.getCount(); i++) vertexBone.push(-1);
      const index = primitive.getIndices()?.getArray();
      const count = index ? index.length : position.getCount();
      for (let k = 0; k < count; k += 3) {
        const [a, b, c] = index
          ? [index[k] as number, index[k + 1] as number, index[k + 2] as number]
          : [k, k + 1, k + 2];
        indices.push(base + a, base + (flip ? c : b), base + (flip ? b : c));
      }
    }
  }
  if (!texture) throw new Error('the draft has no base colour texture');
  const soup: Soup = {
    positions: Float32Array.from(positions),
    uvs: Float32Array.from(uvs),
    indices: Uint32Array.from(indices),
    ...(skinned && { bone: Int32Array.from(vertexBone) }),
  };
  return { soup, texture, bones };
}

function sameBytes(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 4096) if (a[i] !== b[i]) return false;
  return true;
}

/** Each vertex's strongest joint over every JOINTS_n/WEIGHTS_n set, as an index into the draft's bones. */
function strongestJoints(
  primitive: ReturnType<NonNullable<ReturnType<GltfNode['getMesh']>>['listPrimitives']>[number],
  joints: GltfNode[],
  boneIndex: Map<GltfNode, number>,
): number[] {
  const count = primitive.getAttribute('POSITION')?.getCount() ?? 0;
  const best = new Array<number>(count).fill(-1);
  const weight = new Array<number>(count).fill(0);
  const j: number[] = [];
  const w: number[] = [];
  for (let set = 0; ; set++) {
    const ja = primitive.getAttribute(`JOINTS_${set}`);
    const wa = primitive.getAttribute(`WEIGHTS_${set}`);
    if (!ja || !wa) break;
    for (let v = 0; v < count; v++) {
      ja.getElement(v, j);
      wa.getElement(v, w);
      for (let k = 0; k < 4; k++)
        if ((w[k] as number) > (weight[v] as number)) {
          weight[v] = w[k] as number;
          best[v] = boneIndex.get(joints[j[k] as number] as GltfNode) ?? -1;
        }
    }
  }
  return best;
}
