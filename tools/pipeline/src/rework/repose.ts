// A skinned draft brought to the contract's rest and its weights onto the contract's nodes (ADR 0027, card M5.B5).
// The AI tools rig a character in a T-pose; the game's clips start from its asset's rest (the arms down, a hunch):
// `pose` turns bones about their place at rest, their children following, and moves every vertex by its four
// strongest bones' turns, blended by their weights (linear blend skinning), so the mesh bends smoothly. `nodeSkin`
// gives each vertex its two strongest nodes (a bone's node: split.ts) for a body the game skins smoothly.
import type { Vec3 } from '@ww/assetkit';
import { type Bone, INFLUENCES, type Influences } from './draft';
import type { Shaded, Soup } from './mesh';

/** Bone → its turn in radians about x, then y, then z of the draft's space, about where it stands at rest. */
export type Pose = Record<string, Vec3>;

/** A 3×4 affine matrix, rows: [r00 r01 r02 t0, r10 r11 r12 t1, r20 r21 r22 t2]. */
type Affine = Float64Array;

const IDENTITY = () => Float64Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);

function multiply(a: Affine, b: Affine): Affine {
  const out = new Float64Array(12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      let s = c === 3 ? (a[r * 4 + 3] as number) : 0;
      for (let k = 0; k < 3; k++) s += (a[r * 4 + k] as number) * (b[k * 4 + c] as number);
      out[r * 4 + c] = s;
    }
  }
  return out;
}

/** The turn (x, then y, then z) about `at`. */
function turnAbout([x, y, z]: Vec3, at: Vec3): Affine {
  const [cx, sx, cy, sy, cz, sz] = [
    Math.cos(x),
    Math.sin(x),
    Math.cos(y),
    Math.sin(y),
    Math.cos(z),
    Math.sin(z),
  ];
  // Rz · Ry · Rx
  const r = [
    cz * cy,
    cz * sy * sx - sz * cx,
    cz * sy * cx + sz * sx,
    sz * cy,
    sz * sy * sx + cz * cx,
    sz * sy * cx - cz * sx,
    -sy,
    cy * sx,
    cy * cx,
  ];
  const m = new Float64Array(12);
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 3; k++) m[row * 4 + k] = r[row * 3 + k] as number;
    // t = at − R·at
    m[row * 4 + 3] =
      (at[row] as number) -
      ((r[row * 3] as number) * at[0] +
        (r[row * 3 + 1] as number) * at[1] +
        (r[row * 3 + 2] as number) * at[2]);
  }
  return m;
}

export const applyAffine = (m: Affine, [x, y, z]: Vec3): Vec3 => [
  (m[0] as number) * x + (m[1] as number) * y + (m[2] as number) * z + (m[3] as number),
  (m[4] as number) * x + (m[5] as number) * y + (m[6] as number) * z + (m[7] as number),
  (m[8] as number) * x + (m[9] as number) * y + (m[10] as number) * z + (m[11] as number),
];

/** Each bone's move from rest to the pose: its parent's, after its own turn about its place. */
export function poseMatrices(bones: readonly Bone[], pose: Pose): Affine[] {
  const byName = new Map(bones.map((b, i) => [b.name, i]));
  const out: (Affine | undefined)[] = new Array(bones.length);
  const of = (i: number, depth = 0): Affine => {
    const done = out[i];
    if (done) return done;
    const bone = bones[i] as Bone;
    const parentAt = bone.parent === null ? undefined : byName.get(bone.parent);
    const parent = parentAt === undefined || depth > bones.length ? IDENTITY() : of(parentAt, depth + 1);
    const own = pose[bone.name];
    const m = own ? multiply(parent, turnAbout(own, bone.at)) : parent;
    out[i] = m;
    return m;
  };
  return bones.map((_, i) => of(i));
}

/** Turns every point (xyz, packed) by `turn` (x, then y, then z, radians) about the origin. */
export function rotatePoints(points: Float32Array, turn: Vec3): void {
  const m = turnAbout(turn, [0, 0, 0]);
  for (let i = 0; i < points.length; i += 3) {
    const q = applyAffine(m, [points[i] as number, points[i + 1] as number, points[i + 2] as number]);
    points.set(q, i);
  }
}

/** One sentence per pose entry that names no bone of the draft. */
export function checkPose(bones: readonly Bone[], pose: Pose): string[] {
  const names = new Set(bones.map((b) => b.name));
  return Object.keys(pose)
    .filter((name) => !names.has(name))
    .map((name) => `its pose turns the bone '${name}', which the draft does not have`);
}

/** Moves the soup's vertices to the pose, each by its bones' moves blended by their weights. */
export function repose(soup: Soup, influences: Influences, bones: readonly Bone[], pose: Pose): void {
  if (Object.keys(pose).length === 0) return;
  const moves = poseMatrices(bones, pose);
  const P = soup.positions;
  const { joints: J, weights: W } = influences;
  const p: Vec3 = [0, 0, 0];
  for (let v = 0; v < P.length / 3; v++) {
    p[0] = P[v * 3] as number;
    p[1] = P[v * 3 + 1] as number;
    p[2] = P[v * 3 + 2] as number;
    let [x, y, z] = [0, 0, 0];
    let sum = 0;
    for (let k = 0; k < INFLUENCES; k++) {
      const bone = J[v * INFLUENCES + k] as number;
      const w = W[v * INFLUENCES + k] as number;
      if (bone < 0 || !(w > 0)) continue;
      const q = applyAffine(moves[bone] as Affine, p);
      x += w * q[0];
      y += w * q[1];
      z += w * q[2];
      sum += w;
    }
    if (sum <= 0) continue;
    P[v * 3] = x / sum;
    P[v * 3 + 1] = y / sum;
    P[v * 3 + 2] = z / sum;
  }
}

/**
 * Each vertex's two strongest nodes and their weights (summing to 1), four floats a vertex: [a, b, wa, wb], `a` and
 * `b` indexing the nodes as `nodeOfBone` does. A vertex of one node only has `b = a`, `wb = 0`.
 */
export function nodeSkin(
  influences: Influences,
  nodeOfBone: readonly number[],
  fallback: number,
): Float32Array {
  const { joints: J, weights: W } = influences;
  const count = J.length / INFLUENCES;
  const out = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    const node: number[] = [];
    const weight: number[] = [];
    for (let k = 0; k < INFLUENCES; k++) {
      const bone = J[v * INFLUENCES + k] as number;
      const w = W[v * INFLUENCES + k] as number;
      if (!(w > 0)) continue;
      const n = bone < 0 ? fallback : (nodeOfBone[bone] ?? fallback);
      const at = node.indexOf(n);
      if (at >= 0) weight[at] = (weight[at] as number) + w;
      else {
        node.push(n);
        weight.push(w);
      }
    }
    const order = node.map((_, i) => i).sort((i, j) => (weight[j] as number) - (weight[i] as number));
    const [first, second] = order;
    if (first === undefined) {
      out.set([fallback, fallback, 1, 0], v * 4);
      continue;
    }
    const a = node[first] as number;
    const wa = weight[first] as number;
    const b = second === undefined ? a : (node[second] as number);
    const wb = second === undefined ? 0 : (weight[second] as number);
    out.set([a, b, wa / (wa + wb), wb / (wa + wb)], v * 4);
  }
  return out;
}

/** A node's band (`import.blend`): its draft weight from which a vertex starts to follow it, and to which it follows wholly. */
export type Band = readonly [number, number];

/**
 * A smooth skin's bends moved and narrowed (`import.blend`, card M5.B12): a vertex's weight `w` on a node with a band
 * [from, to] becomes (w − from) / (to − from), clamped, the rest on its other node. An AI rig weighs a limb far into the
 * body, half and half deep in the chest (the Last Pilgrim's): a big swing then drags the flank after the arm in long
 * sheets. A band from above a half keeps those on the body; the bend is drawn over what the limb holds most of. Bands
 * by node index; where two banded nodes meet, the stronger's. The stronger node stays first.
 */
export function narrowSkin(skin: Float32Array, bands: readonly (Band | undefined)[]): void {
  for (let v = 0; v < skin.length; v += 4) {
    const [a, b, wa] = [skin[v] as number, skin[v + 1] as number, skin[v + 2] as number];
    // A vertex wholly on one node keeps it (a band's `to` is at most 1).
    if (a === b) continue;
    // The banded node and its weight; the other takes the rest.
    const [node, other, w] = bands[a] ? [a, b, wa] : [b, a, 1 - wa];
    const band = bands[node];
    if (!band) continue;
    const [from, to] = band;
    const kept = Math.min(1, Math.max(0, (w - from) / Math.max(to - from, 1e-6)));
    if (kept >= 1 || kept <= 0) skin.set(kept > 0 ? [node, node, 1, 0] : [other, other, 1, 0], v);
    else skin.set(kept >= 0.5 ? [node, other, kept, 1 - kept] : [other, node, 1 - kept, kept], v);
  }
}

/** A limb whose seam is cut (`import.blend`): its node's index, its joint, and how far from it the seam still bends. */
export interface Cut {
  node: number;
  pivot: Vec3;
  /** Metres from the joint: a seam triangle further away goes wholly to one side. */
  bend: number;
}

/**
 * A smooth skin's seams cut away from the joints (`import.blend`, card M5.B12), in the asset's space: a triangle with
 * corners on a limb and on another node, further than `bend` from the limb's joint, goes wholly to the node most of its
 * corners ride, its other corners copied onto that node. An AI rig fuses an arm to the flank all down its length (the
 * Last Pilgrim's, from its shoulder to its hip): raised, the bend would stretch the seam into a sheet metres long; cut,
 * the arm leaves the flank. Returns the soup with the copies appended.
 */
export function cutSeams(soup: Shaded, cuts: readonly Cut[]): Shaded {
  const { skin, indices: I } = soup;
  if (!skin || !cuts.length) return soup;
  const P = soup.positions;
  const copies = new Map<string, number>();
  const added: { from: number; node: number }[] = [];
  let next = P.length / 3;
  const indices = Uint32Array.from(I);
  for (let t = 0; t < I.length; t += 3) {
    const corners = [I[t], I[t + 1], I[t + 2]] as number[];
    const nodes = corners.map((v) => skin[v * 4] as number);
    if (nodes[0] === nodes[1] && nodes[1] === nodes[2]) continue;
    const centre = [0, 1, 2].map((k) => corners.reduce((s, v) => s + (P[v * 3 + k] as number), 0) / 3);
    const cut = cuts.find(
      ({ node, pivot, bend }) =>
        nodes.includes(node) && Math.hypot(...centre.map((x, k) => x - (pivot[k] as number))) > bend,
    );
    if (!cut) continue;
    const to = nodes.find((n, i) => nodes.indexOf(n) !== i) ?? (nodes[0] as number);
    corners.forEach((v, i) => {
      if (nodes[i] === to) return;
      const key = `${v}|${to}`;
      let copy = copies.get(key);
      if (copy === undefined) {
        copy = next++;
        copies.set(key, copy);
        added.push({ from: v, node: to });
      }
      indices[t + i] = copy;
    });
  }
  const first = P.length / 3;
  const grow = (a: Float32Array, size: number) => {
    const out = new Float32Array(next * size);
    out.set(a);
    for (const [i, { from }] of added.entries())
      out.set(a.subarray(from * size, from * size + size), (first + i) * size);
    return out;
  };
  const grown: Shaded = {
    ...soup,
    positions: grow(P, 3),
    normals: grow(soup.normals, 3),
    uvs: grow(soup.uvs, 2),
    indices,
    skin: grow(skin, 4),
  };
  for (const [i, { node }] of added.entries()) grown.skin?.set([node, node, 1, 0], (first + i) * 4);
  if (soup.bone) {
    const bone = new Int32Array(next);
    bone.set(soup.bone);
    for (const [i, { from }] of added.entries()) bone[first + i] = soup.bone[from] ?? -1;
    grown.bone = bone;
  }
  return grown;
}
