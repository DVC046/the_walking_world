// Reading a draft (ADR 0027): every mesh of its scene flattened to one soup in the draft's space, the
// base colour texture it is painted with, and for a skinned draft its bones (where each stands at rest, each
// vertex's strongest and its four strongest with their weights, which a pose moves it by: repose.ts).
// The rest of a draft's material (metal, roughness, normal maps) is dropped: the client owns the look.
import { type Document, type Node as GltfNode, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import type { Vec3 } from '@ww/assetkit';
import { MeshoptDecoder } from 'meshoptimizer';
import type { Soup } from './mesh';

export interface Bone {
  name: string;
  /** Its parent bone's name, null at the root. */
  parent: string | null;
  /** Where it stands at rest (the bind pose), in the draft's space. */
  at: Vec3;
}

/** Influences a vertex keeps (glTF's four a set). */
export const INFLUENCES = 4;

/** A skinned soup's influences: per vertex `INFLUENCES` bones (−1 for none) and their weights, summing to 1. */
export interface Influences {
  joints: Int32Array;
  weights: Float32Array;
}

export interface Draft {
  soup: Soup;
  /** The base colour texture, as the draft holds it (PNG or JPEG). */
  texture: Uint8Array;
  /** A skinned draft's bones; `soup.bone` indexes them. Empty for a static one. */
  bones: Bone[];
  /** A skinned draft's influences, a vertex's as `soup`'s. Absent for a static one. */
  influences?: Influences;
}

type Matrix = number[];

const apply = (m: Matrix, x: number, y: number, z: number): Vec3 => [
  (m[0] as number) * x + (m[4] as number) * y + (m[8] as number) * z + (m[12] as number),
  (m[1] as number) * x + (m[5] as number) * y + (m[9] as number) * z + (m[13] as number),
  (m[2] as number) * x + (m[6] as number) * y + (m[10] as number) * z + (m[14] as number),
];

const determinant = (m: Matrix) =>
  (m[0] as number) * ((m[5] as number) * (m[10] as number) - (m[6] as number) * (m[9] as number)) -
  (m[4] as number) * ((m[1] as number) * (m[10] as number) - (m[2] as number) * (m[9] as number)) +
  (m[8] as number) * ((m[1] as number) * (m[6] as number) - (m[2] as number) * (m[5] as number));

/** Where an affine matrix's inverse puts the origin: a bone's place at rest from its inverse bind matrix. */
export function originOfInverse(m: Matrix): Vec3 {
  const [a, b, c, , d, e, f, , g, h, i] = m as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const det = determinant(m);
  // The columns (a b c) (d e f) (g h i); R⁻¹ by its adjugate, the origin at −R⁻¹t.
  const inv = [
    [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det],
    [(f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det],
    [(d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det],
  ] as [Vec3, Vec3, Vec3];
  const t = [m[12] as number, m[13] as number, m[14] as number];
  return [0, 1, 2].map(
    (k) => -(inv[0][k] * (t[0] as number) + inv[1][k] * (t[1] as number) + inv[2][k] * (t[2] as number)),
  ) as Vec3;
}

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
  const joints: number[] = [];
  const weights: number[] = [];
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
      const inSkin = new Set(skin.listJoints());
      const bind = skin.getInverseBindMatrices();
      skin.listJoints().forEach((joint, j) => {
        if (boneIndex.has(joint)) return;
        boneIndex.set(joint, bones.length);
        const parent = joint.getParentNode();
        bones.push({
          name: joint.getName(),
          parent: parent && inSkin.has(parent) ? parent.getName() : null,
          at: bind ? originOfInverse(bind.getElement(j, [])) : (joint.getWorldTranslation() as Vec3),
        });
      });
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
      if (skin) {
        const strongest = strongestJoints(primitive, skin.listJoints(), boneIndex);
        for (const v of strongest.best) vertexBone.push(v);
        for (const v of strongest.joints) joints.push(v);
        for (const v of strongest.weights) weights.push(v);
      } else if (skinned)
        for (let i = 0; i < position.getCount(); i++) {
          vertexBone.push(-1);
          for (let k = 0; k < INFLUENCES; k++) {
            joints.push(-1);
            weights.push(k === 0 ? 1 : 0);
          }
        }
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
  const influences = skinned
    ? { joints: Int32Array.from(joints), weights: Float32Array.from(weights) }
    : undefined;
  return { soup, texture, bones, ...(influences && { influences }) };
}

function sameBytes(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 4096) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * Each vertex's strongest joint over every JOINTS_n/WEIGHTS_n set (as an index into the draft's bones), and
 * its `INFLUENCES` strongest with their weights, summing to 1.
 */
function strongestJoints(
  primitive: ReturnType<NonNullable<ReturnType<GltfNode['getMesh']>>['listPrimitives']>[number],
  joints: GltfNode[],
  boneIndex: Map<GltfNode, number>,
): { best: number[]; joints: number[]; weights: number[] } {
  const count = primitive.getAttribute('POSITION')?.getCount() ?? 0;
  const N = INFLUENCES;
  const topJ = new Int32Array(count * N).fill(-1);
  const topW = new Float32Array(count * N);
  const j: number[] = [];
  const w: number[] = [];
  for (let set = 0; ; set++) {
    const ja = primitive.getAttribute(`JOINTS_${set}`);
    const wa = primitive.getAttribute(`WEIGHTS_${set}`);
    if (!ja || !wa) break;
    for (let v = 0; v < count; v++) {
      ja.getElement(v, j);
      wa.getElement(v, w);
      const base = v * N;
      for (let k = 0; k < 4; k++) {
        const weight = w[k] as number;
        const bone = boneIndex.get(joints[j[k] as number] as GltfNode) ?? -1;
        if (!(weight > 0) || bone < 0) continue;
        // Into the vertex's list, strongest first (a bone named twice adds up).
        let at = -1;
        for (let s = 0; s < N; s++) if (topJ[base + s] === bone) at = s;
        if (at >= 0) topW[base + at] = (topW[base + at] as number) + weight;
        else if (weight > (topW[base + N - 1] as number)) {
          at = N - 1;
          topJ[base + at] = bone;
          topW[base + at] = weight;
        } else continue;
        for (; at > 0 && (topW[base + at] as number) > (topW[base + at - 1] as number); at--) {
          const [bj, bw] = [topJ[base + at] as number, topW[base + at] as number];
          topJ[base + at] = topJ[base + at - 1] as number;
          topW[base + at] = topW[base + at - 1] as number;
          topJ[base + at - 1] = bj;
          topW[base + at - 1] = bw;
        }
      }
    }
  }
  const best: number[] = [];
  for (let v = 0; v < count; v++) {
    const base = v * N;
    let sum = 0;
    for (let s = 0; s < N; s++) sum += topW[base + s] as number;
    if (sum > 0) for (let s = 0; s < N; s++) topW[base + s] = (topW[base + s] as number) / sum;
    else topW[base] = 1;
    best.push(topJ[base] as number);
  }
  return { best, joints: Array.from(topJ), weights: Array.from(topW) };
}
