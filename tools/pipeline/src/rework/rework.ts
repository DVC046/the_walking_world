// `pnpm rework <id>` (ADR 0027, docs/systems/assets.md#imported-reworks): a draft made into the asset's
// source. Weld, simplify to the rework budget, turn its front to +Z, fit it to the spec's size, creased
// normals, cut onto the nodes and slots, the texture as WebP at the budget's size; written as the kit
// writes a glb, so the pipeline reads it back as parts (readSource) and checks it as any other.
import { type Asset, assemble, toGlb } from '@ww/assetkit';
import { REWORK_BUDGET } from '@ww/shared/rules/assets';
import { flattenDraft, readDraftDocument } from './draft';
import { creasedNormals, fitToSize, type ReducePass, reduce, triangleCount, turn, weld } from './mesh';
import { cutParts } from './split';
import { coverage, decodePixels, dilate, glows, pixelsToWebp, texel } from './texture';

/** The most a source may weigh (it is kept in Git LFS). */
export const MAX_SOURCE_BYTES = 2 * 1024 * 1024;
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
  /** Triangles on the glow slot. */
  glowing: number;
  texture: number;
  bytes: number;
  /** The contract's and budget's problems, one sentence each (empty when it builds). */
  problems: string[];
}

/** The source's bytes for `asset` from the draft's, and what happened on the way. */
export async function rework(
  asset: Asset,
  draftBytes: Uint8Array,
): Promise<{ bytes: Uint8Array; report: ReworkReport }> {
  const spec = asset.import;
  if (!spec) throw new Error(`${asset.id} is built from code: its spec has no import`);
  const draft = flattenDraft(await readDraftDocument(draftBytes));
  const budget = REWORK_BUDGET[asset.category];
  const welded = weld(draft.soup);
  const { soup, pass } = await reduce(welded, Math.min(spec.triangles ?? budget.triangles, budget.triangles));
  turn(soup, spec.turn ?? 0);
  const scale = fitToSize(soup, asset.size);
  const shaded = creasedNormals(soup, spec.crease);

  // The texture, its gutters filled from the draft's islands (the simplified triangles stretch across them).
  const size = Math.min(spec.texture ?? budget.texture, budget.texture);
  const pixels = await decodePixels(draft.texture, workSize(size));
  dilate(pixels, coverage(welded.uvs, welded.indices, pixels.width));
  const glow = spec.glow;
  const parts = cutParts(shaded, spec, {
    bones: draft.bones,
    ...(glow && { glowAt: (u: number, v: number) => glows(texel(pixels, u, v), glow.hues) }),
  });
  const image = await pixelsToWebp(pixels, size);
  const built = {
    ...assemble(asset, parts, { strict: false }),
    texture: { image, mimeType: 'image/webp', width: size, height: size },
  };
  const bytes = await toGlb(built);
  const problems = [...built.problems];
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
      glowing: parts.filter((p) => p.slot === glow?.slot).reduce((n, p) => n + p.mesh.indices.length / 3, 0),
      texture: size,
      bytes: bytes.length,
      problems,
    },
  };
}
