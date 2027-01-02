// `pnpm rework <id>` (ADR 0027, docs/systems/reworks.md): a draft made into the asset's
// source. Weld, simplify to the rework budget, turn its front to +Z, fit it to the spec's size, creased
// normals, cut onto the nodes and slots, the texture as WebP at the budget's size; written as the kit
// writes a glb, so the pipeline reads it back as parts (readSource) and checks it as any other.
import {
  type Asset,
  assemble,
  type CarveSpec,
  contactOf,
  type ImportSpec,
  type MeshPart,
  toGlb,
  type Vec3,
} from '@ww/assetkit';
import { REWORK_BUDGET } from '@ww/shared/rules/assets';
import { compressGlb } from '../compress';
import { carve } from './carve';
import { type Bone, type Draft, flattenDraft, INFLUENCES, type Influences, readDraftDocument } from './draft';
import {
  boundsOf,
  compact,
  creasedNormals,
  crop,
  fitToSize,
  lockOf,
  type ReducePass,
  reduce,
  type Shaded,
  type Soup,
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
import { coverage, decodePixels, dilate, glows, type Pixels, pixelsToWebp, texel } from './texture';
import { transferSkin } from './transfer';

/** The most a source may weigh (it is kept in Git LFS). */
export const MAX_SOURCE_BYTES = 4 * 1024 * 1024;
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
  const sculpted = spec.carve && draft.influences ? draft.soup.positions.slice() : undefined;
  if (draft.influences)
    repose(
      draft.soup,
      spec.carve ? ownBones(draft.influences, draft.bones, spec) : draft.influences,
      draft.bones,
      pose,
    );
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
  if (spec.carve)
    return carved(asset, draft, {
      sculpted,
      jointNames,
      jointAt,
      order,
      problems: [...cropProblems, ...poseProblems],
    });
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

/** Each vertex held by the bones of its strongest node alone: as a carved part is posed (`poseLimb`). */
export function ownBones(
  { joints, weights }: Influences,
  bones: readonly Bone[],
  spec: ImportSpec,
): Influences {
  const nodeOf = boneNodes(bones, spec.bones ?? {}, spec.node ?? null);
  const own = weights.slice();
  for (let v = 0; v < joints.length; v += INFLUENCES) {
    const sums = new Map<string | null, number>();
    for (let k = v; k < v + INFLUENCES; k++) {
      const node = nodeOf[joints[k] as number] ?? null;
      if ((joints[k] as number) >= 0) sums.set(node, (sums.get(node) ?? 0) + (weights[k] as number));
    }
    const most = [...sums].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    for (let k = v; k < v + INFLUENCES; k++) if ((nodeOf[joints[k] as number] ?? null) !== most) own[k] = 0;
  }
  return { joints, weights: own };
}

/** A carved part bent into the pose by the bones of its own node alone (the limb's wrist, never the chest it hung on). */
function poseLimb(
  part: MeshPart,
  nearest: Int32Array,
  { joints, weights }: Influences,
  bones: readonly Bone[],
  spec: ImportSpec,
): void {
  const moves = poseMatrices(bones, spec.pose ?? {});
  const nodeOf = boneNodes(bones, spec.bones ?? {}, spec.node ?? null);
  const root = nodeOf.indexOf(part.node);
  if (root < 0) return;
  const { positions: P, normals: N } = part.mesh;
  for (let v = 0; v < nearest.length; v++) {
    const p = [...P.subarray(v * 3, v * 3 + 3)] as Vec3;
    const tip = p.map((x, k) => x + (N[v * 3 + k] as number)) as Vec3;
    const own: [number, number][] = [];
    const at = nearest[v] as number;
    if (at >= 0)
      for (let k = at * INFLUENCES; k < (at + 1) * INFLUENCES; k++) {
        const bone = joints[k] as number;
        if (bone >= 0 && nodeOf[bone] === part.node && (weights[k] as number) > 0)
          own.push([bone, weights[k] as number]);
      }
    if (own.length === 0) own.push([root, 1]);
    const sum = own.reduce((n, [, w]) => n + w, 0);
    const moved = (q: Vec3) =>
      own.reduce(
        (r, [bone, w]) =>
          applyAffine(moves[bone] as Float64Array, q).map((x, k) => (r[k] as number) + (x * w) / sum) as Vec3,
        [0, 0, 0] as Vec3,
      );
    const to = moved(p);
    const n = moved(tip).map((x, k) => x - (to[k] as number));
    const l = Math.hypot(...n) || 1;
    P.set(to, v * 3);
    N.set(
      n.map((x) => x / l),
      v * 3,
    );
  }
}

/** The draft carved into closed parts and baked onto them (`import.carve`: carve.ts), as `rework` returns it. */
/** Each axis drawn out on its own: where a point lies along the draft (0 to 1), to metres, straight between the places given. */
export function warpPoints(P: Float32Array, warp: NonNullable<CarveSpec['warp']>): void {
  const { min, max } = boundsOf(P);
  for (const [k, axis] of (['x', 'y', 'z'] as const).entries()) {
    const stops = warp[axis];
    for (let i = k; i < P.length; i += 3) {
      const at = ((P[i] as number) - (min[k] as number)) / ((max[k] as number) - (min[k] as number) || 1);
      let n = 1;
      while (n < stops.length - 1 && at > (stops[n] as readonly [number, number])[0]) n++;
      const [a, b] = [stops[n - 1], stops[n]] as [readonly [number, number], readonly [number, number]];
      P[i] = a[1] + ((b[1] - a[1]) * (at - a[0])) / (b[0] - a[0]);
    }
  }
}

async function carved(
  asset: Asset,
  draft: Draft,
  at: {
    sculpted?: Float32Array;
    jointNames: string[];
    jointAt: Float32Array;
    order: (string | null)[];
    problems: string[];
  },
): Promise<{ bytes: Uint8Array; report: ReworkReport }> {
  const spec = asset.import as ImportSpec;
  const shape = spec.carve as CarveSpec;
  const budget = REWORK_BUDGET[asset.category];
  // `REWORK_TEXTURE=512 pnpm rework <id>`: a quick look at a shape, never committed.
  const size = Math.min(Number(process.env.REWORK_TEXTURE ?? spec.texture ?? budget.texture), budget.texture);
  const { soup } = draft;
  const before = triangleCount(soup);
  turn(soup, spec.turn ?? 0);
  turn({ positions: at.jointAt } as Soup, spec.turn ?? 0);
  // Fitted as it will stand; carved as it was sculpted.
  const posed = { ...soup };
  const bonesAt = Float32Array.from(draft.bones.flatMap((b) => b.at));
  const also = [at.jointAt, bonesAt, ...(at.sculpted ? [at.sculpted] : [])];
  // A voxel inside its box: drawn again and stood on its feet, it may come out that much larger.
  const room = asset.size.map((s) => s - shape.voxel) as Vec3;
  const scale = fitToSize(posed, room, ...also);
  if (spec.shift) for (const points of [posed.positions, ...also]) shiftPoints(points, spec.shift);
  if (shape.warp) warpPoints(soup.positions, shape.warp);
  if (at.sculpted) soup.positions = at.sculpted;
  const paint = await decodePixels(draft.texture);
  const made = await carve(
    asset,
    shape,
    soup,
    at.order,
    paint,
    Math.min(spec.triangles ?? budget.triangles, budget.triangles),
    size,
    (line) => console.log(`  ${line}`),
  );
  const bones = draft.bones.map((b, i) => ({ ...b, at: [...bonesAt.subarray(i * 3, i * 3 + 3)] as Vec3 }));
  if (draft.influences)
    for (const [i, part] of made.parts.entries())
      poseLimb(part, made.nearest[i] as Int32Array, draft.influences, bones, spec);
  const glow = spec.glow;
  const parts = made.parts.flatMap((part) => {
    if (!glow || !part.mesh.uvs) return [part];
    const { uvs, indices } = part.mesh;
    const lit = litTriangles({ uvs, indices }, (u, v) => glows(texel(made.colour, u, v), glow.hues));
    return [0, 1].flatMap((on) => {
      const mine = indices.filter((_, i) => lit[Math.floor(i / 3)] === on);
      if (mine.length === 0) return [];
      const mesh = compact({ ...part.mesh, uvs, indices: mine } as Shaded);
      return [{ ...part, slot: on ? glow.slot : part.slot, mesh }];
    });
  });
  const feet = Object.entries(spec.feet ?? {}).map(
    ([node, place]) => [node, standOn(parts, node, place, at.order.indexOf(node))] as const,
  );
  const relief = Math.min(shape.normal ?? size, size);
  const webp = async (pixels: Pixels, px: number, quality: number) => ({
    image: await pixelsToWebp(pixels, px, quality),
    mimeType: 'image/webp',
    width: px,
    height: px,
  });
  const built = {
    ...assemble(asset, parts, { strict: false }),
    texture: await webp(made.colour, size, 86),
    normalMap: await webp(made.normal, relief, 86),
  };
  const bytes = await compressGlb(await toGlb(built));
  // What `build` adds (a plinth under it) is not in the source: the whole is checked when it is built.
  const problems = [...at.problems, ...(asset.build ? [] : built.problems)];
  if (bytes.length > MAX_SOURCE_BYTES)
    problems.push(`its source is ${(bytes.length / 1048576).toFixed(1)} MB, over what a source may weigh`);
  const round = (p: Iterable<number>) => Array.from(p, (x) => Math.round(x * 1000) / 1000) as Vec3;
  return {
    bytes,
    report: {
      draft: { triangles: before, vertices: soup.positions.length / 3 },
      welded: made.report.charts,
      triangles: made.report.triangles,
      pass: 'seams',
      scale,
      joints: Object.fromEntries(
        at.jointNames.map((name, i) => [name, round(at.jointAt.subarray(i * 3, i * 3 + 3))]),
      ),
      feet: Object.fromEntries(feet.map(([node, by]) => [node, round(by)])),
      glowing: parts.filter((p) => p.slot === glow?.slot).reduce((n, p) => n + p.mesh.indices.length / 3, 0),
      locked: 0,
      texture: size,
      bytes: bytes.length,
      problems,
    },
  };
}
