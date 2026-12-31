// `pnpm rework <id>` (ADR 0027, docs/systems/reworks.md): a draft made into the asset's
// source. Weld, simplify to the rework budget, turn its front to +Z, fit it to the spec's size, creased
// normals, cut onto the nodes and slots, the texture as WebP at the budget's size; written as the kit
// writes a glb, so the pipeline reads it back as parts (readSource) and checks it as any other.
import { type Asset, assemble, contactOf, type MeshPart, toGlb, type Vec3 } from '@ww/assetkit';
import { REWORK_BUDGET } from '@ww/shared/rules/assets';
import { compressGlb } from '../compress';
import { flattenDraft, readDraftDocument } from './draft';
import {
  creasedNormals,
  crop,
  fitToSize,
  lockOf,
  type ReducePass,
  reduce,
  triangleCount,
  turn,
  weld,
} from './mesh';
import {
  applyAffine,
  type Band,
  checkPose,
  cutSeams,
  narrowSkin,
  nodeSkin,
  poseMatrices,
  repose,
  rotatePoints,
} from './repose';
import { boneNodes, cutParts, litTriangles, skinNodes } from './split';
import { coverage, decodePixels, dilate, glows, pixelsToWebp, texel } from './texture';
import { transferSkin } from './transfer';

/** The most a source may weigh (it is kept in Git LFS). */
export const MAX_SOURCE_BYTES = 2 * 1024 * 1024;
/**
 * A light the draft paints on at most this share of the budget's triangles is locked through the simplifier
 * (`lockOf`): it costs no more than that, and unlocked it would vanish (the workshop's lamps, card M5.B9).
 */
export const SMALL_LIGHT = 1 / 8;
/** The texture is padded at twice its size (at least 1024 px, for the glow's hues; at most 4096). */
const workSize = (size: number) => Math.min(4096, Math.max(1024, size * 2));

export interface ReworkReport {
  /** The draft's triangles and vertices. */
  draft: { triangles: number; vertices: number };
  /** Vertices after welding. */
  welded: number;
  triangles: number;
  pass: ReducePass;
  /** The even scale that fitted it to the size. */
  scale: number;
  /**
   * Where each bone the spec names stands in the asset (a skinned draft's, posed and fitted), in the draft's order:
   * a node's first is the pivot its spec declares, so the game's clips turn each part about its joint.
   */
  joints: Record<string, Vec3>;
  /** How far each foot (`import.feet`) moved to stand on its place: what the pose left to do. */
  feet: Record<string, Vec3>;
  /** Triangles on the glow slot. */
  glowing: number;
  /** The draft's glowing triangles locked through the simplifier (a small light), 0 when none were. */
  locked: number;
  texture: number;
  bytes: number;
  /** The contract's and budget's problems, one sentence each (empty when it builds). */
  problems: string[];
}

/** Moves every point (xyz, packed) by `by`. */
function shiftPoints(points: Float32Array, by: Vec3): void {
  for (let i = 0; i < points.length; i++) points[i] = (points[i] as number) + (by[i % 3] as number);
}

/**
 * Moves a node's parts so that it stands on the floor at (x, z) (`import.feet`): its contact there, its lowest at 0.
 * A smooth body's vertices move by the node's weight in their skin, so no seam opens where the limb meets the body.
 */
function standOn(parts: MeshPart[], node: string, [x, z]: [number, number], index: number): Vec3 {
  const mine = parts.filter((p) => p.node === node);
  if (mine.length === 0) return [0, 0, 0];
  const all = new Float32Array(mine.reduce((n, p) => n + p.mesh.positions.length, 0));
  let at = 0;
  for (const p of mine) {
    all.set(p.mesh.positions, at);
    at += p.mesh.positions.length;
  }
  const touch = contactOf(all);
  const by: Vec3 = [x - touch.x, -touch.low, z - touch.z];
  for (const p of parts) {
    const { positions: P, skin } = p.mesh;
    if (!skin && p.node !== node) continue;
    for (let v = 0; v < P.length / 3; v++) {
      const w = skin
        ? (skin[v * 4] === index ? (skin[v * 4 + 2] as number) : 0) +
          (skin[v * 4 + 1] === index && skin[v * 4 + 1] !== skin[v * 4] ? (skin[v * 4 + 3] as number) : 0)
        : 1;
      for (let k = 0; k < 3; k++) P[v * 3 + k] = (P[v * 3 + k] as number) + w * (by[k] as number);
    }
  }
  return by;
}

/** The source's bytes for `asset` from the draft's, and what happened on the way. */
export async function rework(
  asset: Asset,
  draftBytes: Uint8Array,
  /** The skinned draft whose weights it takes (`import.skin`). */
  skinBytes?: Uint8Array,
): Promise<{ bytes: Uint8Array; report: ReworkReport }> {
  const spec = asset.import;
  if (!spec) throw new Error(`${asset.id} is built from code: its spec has no import`);
  const read = flattenDraft(await readDraftDocument(draftBytes));
  const cropProblems: string[] = [];
  if (spec.crop) {
    if (read.influences) cropProblems.push('it crops a skinned draft: only a static one');
    else read.soup = crop(read.soup, spec.crop);
  }
  const draft = skinBytes ? transferSkin(read, flattenDraft(await readDraftDocument(skinBytes))) : read;
  const budget = REWORK_BUDGET[asset.category];
  const pose = spec.pose ?? {};
  const poseProblems = checkPose(draft.bones, pose);
  if (draft.influences) repose(draft.soup, draft.influences, draft.bones, pose);
  else if (Object.keys(pose).length) poseProblems.push('it poses a draft that has no skin');
  // Where the pose puts each bone the spec names (a node's first is its joint, the hand holds the blade).
  const moves = poseMatrices(draft.bones, pose);
  const jointNames = draft.bones.map((b) => b.name).filter((name) => spec.bones?.[name] !== undefined);
  const jointAt = new Float32Array(
    jointNames.flatMap((name) => {
      const i = draft.bones.findIndex((b) => b.name === name);
      const parent = draft.bones.findIndex((b) => b.name === draft.bones[i]?.parent);
      const at = draft.bones[i]?.at as Vec3;
      return parent >= 0 ? applyAffine(moves[parent] as Float64Array, at) : at;
    }),
  );
  const order = skinNodes(asset.nodes);
  const nodeIndex = (node: string | null) => Math.max(0, order.indexOf(node));
  if (spec.smooth && draft.influences) {
    const fallback = spec.node ?? null;
    const nodeOfBone = boneNodes(draft.bones, spec.bones ?? {}, fallback).map(nodeIndex);
    draft.soup.skin = nodeSkin(draft.influences, nodeOfBone, nodeIndex(fallback));
    if (spec.blend) {
      const bands: Band[] = [];
      for (const [node, { band }] of Object.entries(spec.blend)) if (band) bands[nodeIndex(node)] = band;
      narrowSkin(draft.soup.skin, bands);
    }
  }
  if (spec.rotate) {
    rotatePoints(draft.soup.positions, spec.rotate);
    rotatePoints(jointAt, spec.rotate);
  }
  const welded = weld(draft.soup);
  // The texture, its gutters filled from the draft's islands (the simplified triangles stretch across them).
  const size = Math.min(spec.texture ?? budget.texture, budget.texture);
  const pixels = await decodePixels(draft.texture, workSize(size));
  dilate(pixels, coverage(welded.uvs, welded.indices, pixels.width));
  const glow = spec.glow;
  const glowAt = glow && ((u: number, v: number) => glows(texel(pixels, u, v), glow.hues));
  // A small light is locked through the simplifier, which would take it to nothing; a large one survives alone.
  const max = Math.min(spec.triangles ?? budget.triangles, budget.triangles);
  const lit = glowAt ? litTriangles(welded, glowAt) : undefined;
  const litCount = lit?.reduce((n, x) => n + x, 0) ?? 0;
  const locked = lit && litCount > 0 && litCount <= max * SMALL_LIGHT;
  const { soup, pass } = await reduce(welded, max, locked ? lockOf(welded, lit) : null);
  turn(soup, spec.turn ?? 0);
  turn({ positions: jointAt } as typeof soup, spec.turn ?? 0);
  const scale = fitToSize(soup, asset.size, jointAt);
  if (spec.shift) for (const points of [soup.positions, jointAt]) shiftPoints(points, spec.shift);
  // Each limb's seam cut where it lies further from its joint than it bends (once fitted: the asset's space).
  const cuts = Object.entries(spec.blend ?? {}).flatMap(([node, { bend }]) => {
    const pivot = asset.nodes[node];
    return bend === undefined || !pivot ? [] : [{ node: nodeIndex(node), pivot, bend }];
  });
  const shaded = cutSeams(creasedNormals(soup, spec.crease), cuts);

  const parts = cutParts(shaded, spec, {
    bones: draft.bones,
    nodeIndex,
    pivots: asset.nodes,
    ...(glowAt && { glowAt }),
  });
  const feet = Object.entries(spec.feet ?? {}).map(
    ([node, at]) => [node, standOn(parts, node, at, nodeIndex(node))] as const,
  );
  const image = await pixelsToWebp(pixels, size);
  const built = {
    ...assemble(asset, parts, { strict: false }),
    texture: { image, mimeType: 'image/webp', width: size, height: size },
  };
  // A heavy source (the colossus) is kept meshopt-compressed, as the download is: readSource decodes it.
  let bytes = await toGlb(built);
  if (bytes.length > MAX_SOURCE_BYTES) bytes = await compressGlb(bytes);
  const problems = [...cropProblems, ...poseProblems, ...built.problems];
  if (bytes.length > MAX_SOURCE_BYTES)
    problems.push(
      `its source is ${(bytes.length / 1048576).toFixed(1)} MB, over the 2 MB a source may weigh`,
    );
  return {
    bytes,
    report: {
      draft: { triangles: triangleCount(draft.soup), vertices: draft.soup.positions.length / 3 },
      welded: welded.positions.length / 3,
      triangles: triangleCount(soup),
      pass,
      scale,
      joints: Object.fromEntries(
        jointNames.map((name, i) => [
          name,
          [0, 1, 2].map((k) => Math.round((jointAt[i * 3 + k] as number) * 1000) / 1000) as Vec3,
        ]),
      ),
      feet: Object.fromEntries(
        feet.map(([node, by]) => [node, by.map((x) => Math.round(x * 1000) / 1000) as Vec3]),
      ),
      glowing: parts.filter((p) => p.slot === glow?.slot).reduce((n, p) => n + p.mesh.indices.length / 3, 0),
      locked: locked ? litCount : 0,
      texture: size,
      bytes: bytes.length,
      problems,
    },
  };
}
