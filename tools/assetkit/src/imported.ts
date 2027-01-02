// An imported rework (ADR 0027, docs/systems/reworks.md): a spec with `import` instead of
// `build`. `pnpm rework <id>` (tools/pipeline/src/rework) turns a draft into the asset's source,
// `assets/<category>/<id>/source/<id>.glb`: a glb as the kit writes it, with texture coordinates and one
// texture. The pipeline reads that source back into parts (`readSource`) and hands them to the spec
// (`withSource`); `buildAsset` then checks them against the contract as it checks a model from code. The
// kit stays isomorphic: it never touches a file.
import { type Document, WebIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import { MeshoptDecoder } from 'meshoptimizer';
import type { MeshPart } from './build';
import type { Vec3 } from './kernel/vec';

/** The texture sizes a rework may have (`REWORK_BUDGET`). */
export const TEXTURE_SIZES = [256, 512, 1024, 2048, 4096] as const;
export type TextureSize = (typeof TEXTURE_SIZES)[number];

/**
 * A draft carved into closed parts and painted from itself (docs/systems/reworks.md#carving): its full detail baked
 * into a colour and a normal map over a simple surface unwrapped anew.
 */
export interface CarveSpec {
  /** The grid it is carved on, in m: what is thinner than twice this is lost. */
  voxel: number;
  /** The normal map's size (default the colour's). */
  normal?: TextureSize;
  /**
   * A static draft set in its box axis by axis instead of fitted whole: places along the draft (0 to 1) → metres, straight
   * between (the Black Gate's doors drawn out to the road's width, its towers kept slim).
   */
  warp?: Record<'x' | 'y' | 'z', readonly (readonly [number, number])[]>;
  /** Holes in the draft's surface up to this wide are taken as shut, in m (default 0.1). */
  holes?: number;
  /** Where a limb is cut from the rest, in the sculpted pose: planes [x, y, z, d], the limb where every x·n ≥ d (else by the rig's weights). */
  cut?: Record<string, readonly (readonly [number, number, number, number])[]>;
  /** How soft the cut between two parts is, in m (default 0.2). */
  blur?: number;
  /** The weight from which a place belongs to a limb (default 0.5). */
  share?: Record<string, number>;
  /** A limb's joints: balls within which the limb, the body or both keep their stone under the other's surface. */
  joints?: Record<string, readonly { at: Vec3; radius: number; side?: 'limb' | 'body' }[]>;
  /** How far under the surface that stone lies, in m. */
  deep?: number;
  /** How far from the simple surface the draft is looked for, in m. */
  reach?: number;
  /** The stones inside a cut: their colour (0–255) and their width in m. */
  inner?: readonly [number, number, number];
  stones?: number;
}

/** How a draft becomes the asset: which slot its surface is on, how it is turned, what moves. */
export interface ImportSpec {
  /** The draft's file under `draft/` (default the first `draft/<family>/<id>.glb`). */
  draft?: string;
  /** The slot the textured surface is on. */
  slot: MaterialSlot;
  /**
   * Light the texture paints: triangles whose texels are of these hues (degrees, from…to round the
   * wheel), saturated and bright, go on this glow slot, which the game lights by its uniform; with `node`, on
   * that node too (the blade's edge, which its clip stretches).
   */
  glow?: { slot: MaterialSlot; hues: [number, number]; node?: string };
  /**
   * Only the triangles whose centre lies in this box of the draft's space, before anything else: one of a pair the
   * picture made (the Quake Fists' two gauntlets). A static draft's.
   */
  crop?: { min: Vec3; max: Vec3 };
  /**
   * The whole draft turned before anything else, in radians about x, then y, then z of its space (a sword
   * drawn leaning, a slab on its side): what `turn` cannot do.
   */
  rotate?: Vec3;
  /**
   * Metres the draft moves once fitted (its footprint centred, its lowest point on the floor): a body whose feet must
   * stand on the data's places, not about its box's centre (the Last Pilgrim's). The declared size holds it moved.
   */
  shift?: Vec3;
  /**
   * Limbs stood on their places: node → (x, z). Once cut, each named node's triangles move (a little: the pose does the
   * rest) so that its lowest point is on the floor and the middle of what touches it (`contactOf`) is at (x, z).
   */
  feet?: Record<string, [number, number]>;
  /** Quarter turns about +Y (counter-clockwise from above) that bring the draft's front to +Z. */
  turn?: 0 | 1 | 2 | 3;
  /** A declared node the triangles go on unless a region or a bone says otherwise (default the body). */
  node?: string;
  /**
   * A static draft split by region: node → a box in the asset's space (after fitting). A triangle whose
   * centre lies in a box goes on its node, the first that holds it. A smooth import's region rides its node
   * alone, or with `fade` (metres) blends into it: a vertex weighs the node by its depth inside the box over
   * `fade`, the rest staying on its own (a cloak hinged at the shoulders; the box's outer faces past the mesh). With
   * `glow`, only the glowing triangles in it (the Ashen Maw's blisters swell apart from the flesh round them). With
   * `scale`, its triangles grow about the node's pivot once cut (the workshop's lamps, small in the draft, to the lamp
   * its contract asks for).
   */
  regions?: Record<string, { min: Vec3; max: Vec3; fade?: number; glow?: boolean; scale?: number }>;
  /** A skinned draft split by bone: bone → node. A triangle goes where its strongest bone does; a bone not named follows its parent. */
  bones?: Record<string, string>;
  /**
   * A skinned draft brought to the contract's rest before anything else (repose.ts): bone → its turn in radians
   * about x, then y, then z of the draft's space, about where it stands; its children follow, the mesh bends by
   * the draft's weights (the AI tools rig a T-pose; the game's clips start from the arms down).
   */
  pose?: Record<string, Vec3>;
  /**
   * A skinned draft's weights kept onto the nodes (two a vertex): the game bends the body at its joints instead of
   * moving rigid parts (the Wayfarer's). The Hollow stay rigid: their crowd bakes each part's matrix.
   */
  smooth?: boolean;
  /**
   * A smooth import's bends kept to its joints, node → how (repose.ts). An AI rig weighs a limb far into the body, and may
   * fuse it to the flank all down its length: a big swing then stretches the seam into long sheets (the Last Pilgrim's
   * slam). `band` [from, to]: the weight the draft gives the node from which a vertex starts to follow it and to which
   * it follows wholly (`narrowSkin`: from above a half keeps a half-and-half chest on the body). `bend` (metres): a
   * seam further than this from the node's joint is cut, not bent (`cutSeams`): the limb leaves the flank.
   */
  blend?: Record<string, { band?: [number, number]; bend?: number }>;
  /**
   * A skinned draft of the same model (under `draft/`) whose weights a static draft takes, nearest point to point (an
   * AI rig may rebuild the mesh it rigs into one that cannot be simplified to the budget: reworks.md).
   */
  skin?: string;
  /** Faces that meet sharper than this (degrees) keep their edge (default 45). */
  crease?: number;
  /**
   * Boxes of the asset's space left out of the surface when it is built: what `build` then makes anew in its place (the
   * Last Pilgrim's temple). A triangle whose centre lies in one goes.
   */
  clear?: readonly { min: Vec3; max: Vec3 }[];
  /** Carved into closed parts and baked from the draft, in place of simplifying the draft's own mesh. */
  carve?: CarveSpec;
  /** Fewer triangles than the budget allows (default: the budget's). */
  triangles?: number;
  /** A smaller texture than the budget's (phones first). */
  texture?: TextureSize;
}

/** The import's texture: one per asset, shared by its slots. */
export interface ImportedTexture {
  /** The encoded image (WebP from `pnpm rework`). */
  image: Uint8Array;
  mimeType: string;
  width: number;
  height: number;
  /** RGB, row by row from the top, as the pipeline decodes it for the sheet (absent in the glb). */
  pixels?: Uint8Array;
}

/** What the pipeline reads from a source: the parts at rest in the asset's space, and the texture. */
export interface ImportedSource {
  parts: MeshPart[];
  texture: ImportedTexture;
  /** A carved rework's: the draft's carving as a tangent-space normal map. */
  normalMap?: ImportedTexture;
}

/** How far above a limb's lowest point it still touches the ground (m): a fist's knuckles, a sole's lumps. */
export const CONTACT_BAND = 0.2;

/**
 * Where points (xyz, packed) touch the ground: their lowest height, and the middle (x, z) of those within
 * `CONTACT_BAND` of it. A carved fist or sole is lumpy: the middle of its points, not of their box.
 */
export function contactOf(points: ArrayLike<number>): { low: number; x: number; z: number } {
  let low = Infinity;
  for (let i = 1; i < points.length; i += 3) low = Math.min(low, points[i] as number);
  let [x, z, n] = [0, 0, 0];
  for (let i = 0; i < points.length; i += 3)
    if ((points[i + 1] as number) <= low + CONTACT_BAND) {
      x += points[i] as number;
      z += points[i + 2] as number;
      n++;
    }
  return { low, x: x / n, z: z / n };
}

const declared = (node: string, nodes: Record<string, Vec3>) => node in nodes;

function checkCarve(carve: CarveSpec, spec: ImportSpec, nodes: Record<string, Vec3>): string[] {
  const problems: string[] = [];
  if (!(carve.voxel >= 0.005 && carve.voxel <= 0.5))
    problems.push(`it is carved on a grid of ${carve.voxel} m, not 0.005 to 0.5`);
  if (carve.normal !== undefined && !TEXTURE_SIZES.includes(carve.normal))
    problems.push(`its normal map ${carve.normal} is not one of ${TEXTURE_SIZES.join(', ')} px`);
  for (const [axis, stops] of Object.entries(carve.warp ?? {}))
    if (
      stops.length < 2 ||
      stops[0]?.[0] !== 0 ||
      stops.at(-1)?.[0] !== 1 ||
      stops.some(([at, m], i) => i > 0 && !(at > (stops[i - 1]?.[0] ?? 0) && m > (stops[i - 1]?.[1] ?? 0)))
    )
      problems.push(`its warp along ${axis} does not rise from 0 to 1`);
  if (carve.warp && spec.bones) problems.push('it warps a draft that has bones');
  for (const node of [...Object.keys(carve.cut ?? {}), ...Object.keys(carve.joints ?? {})])
    if (!declared(node, nodes)) problems.push(`it carves the node '${node}', which it does not declare`);
  if (spec.blend) problems.push('it is carved: nothing of it blends');
  return problems;
}

/** One sentence per problem in a spec's `import`. */
export function checkImport(spec: ImportSpec, slots: readonly MaterialSlot[], nodes: Record<string, Vec3>) {
  const problems: string[] = [];
  const slot = (s: unknown, what: string) => {
    if (!MATERIAL_SLOTS.includes(s as MaterialSlot))
      problems.push(`its ${what} '${String(s)}' is not a slot`);
    else if (!slots.includes(s as MaterialSlot))
      problems.push(`its ${what} '${String(s)}' is not one of the slots it declares`);
  };
  slot(spec.slot, 'import slot');
  if (spec.glow) {
    slot(spec.glow.slot, 'glow slot');
    if (spec.glow.slot === spec.slot) problems.push('its glow slot is the surface slot');
    const hues = spec.glow.hues;
    if (!Array.isArray(hues) || hues.length !== 2 || hues.some((h) => !(h >= 0 && h <= 360)))
      problems.push('its glow hues are not two degrees from 0 to 360');
  }
  if (spec.glow?.node !== undefined && !declared(spec.glow.node, nodes))
    problems.push(`its glow goes on the node '${spec.glow.node}', which it does not declare`);
  if (
    spec.rotate !== undefined &&
    (!Array.isArray(spec.rotate) || spec.rotate.length !== 3 || spec.rotate.some((x) => !Number.isFinite(x)))
  )
    problems.push('its rotate is not three turns in radians');
  const box3 = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every((x) => Number.isFinite(x));
  if (spec.crop !== undefined && !(box3(spec.crop.min) && box3(spec.crop.max)))
    problems.push('its crop is not a box (min and max, three numbers each)');
  if (
    spec.shift !== undefined &&
    (!Array.isArray(spec.shift) || spec.shift.length !== 3 || spec.shift.some((x) => !Number.isFinite(x)))
  )
    problems.push('its shift is not three distances in metres');
  for (const [node, at] of Object.entries(spec.feet ?? {})) {
    if (!declared(node, nodes)) problems.push(`the foot '${node}' is not a declared node`);
    if (!Array.isArray(at) || at.length !== 2 || at.some((x) => !Number.isFinite(x)))
      problems.push(`the foot '${node}' is not two distances (x, z) in metres`);
  }
  if (spec.turn !== undefined && ![0, 1, 2, 3].includes(spec.turn))
    problems.push(`its turn ${String(spec.turn)} is not 0 to 3 quarter turns`);
  if (spec.node !== undefined && !declared(spec.node, nodes))
    problems.push(`it imports onto the node '${spec.node}', which it does not declare`);
  for (const [node, box] of Object.entries(spec.regions ?? {})) {
    if (!declared(node, nodes)) problems.push(`the region '${node}' is not a declared node`);
    if (box.glow && !spec.glow) problems.push(`the region '${node}' takes the glow, but it has none`);
    if (box.scale !== undefined && !(box.scale > 0 && box.scale <= 4))
      problems.push(`the region '${node}' scales by ${String(box.scale)}, not above 0 to 4`);
  }
  for (const box of spec.clear ?? [])
    if (!(box3(box.min) && box3(box.max)))
      problems.push('what it clears is not a box (min and max, three numbers each)');
  for (const [bone, node] of Object.entries(spec.bones ?? {}))
    if (!declared(node, nodes)) problems.push(`the bone '${bone}' goes on '${node}', not a declared node`);
  for (const [bone, turn] of Object.entries(spec.pose ?? {}))
    if (
      !Array.isArray(turn) ||
      turn.length !== 3 ||
      turn.some((x) => !Number.isFinite(x) || Math.abs(x) > Math.PI * 2)
    )
      problems.push(`its pose of '${bone}' is not three turns in radians`);
  for (const [node, { band, bend }] of Object.entries(spec.blend ?? {})) {
    if (!declared(node, nodes)) problems.push(`the blend of '${node}' is not a declared node's`);
    const [from, to] = band ?? [0, 1];
    if (!(from >= 0 && to > from && to <= 1))
      problems.push(`the blend of '${node}' is not a band of its weight (from, to) within 0 to 1`);
    if (bend !== undefined && !(bend > 0))
      problems.push(`the blend of '${node}' bends within ${bend} m, not above 0`);
  }
  if (spec.blend && !spec.smooth) problems.push('it narrows its blend, but it is not smooth');
  if (spec.smooth && !spec.bones)
    problems.push('it is smooth without bones: only a skinned draft has weights');
  if (spec.crease !== undefined && !(spec.crease > 0 && spec.crease <= 180))
    problems.push(`its crease ${spec.crease}° is not from 0 to 180`);
  if (spec.carve) problems.push(...checkCarve(spec.carve, spec, nodes));
  if (spec.triangles !== undefined && !(Number.isInteger(spec.triangles) && spec.triangles > 0))
    problems.push(`its triangles ${spec.triangles} are not a whole number above 0`);
  if (spec.texture !== undefined && !TEXTURE_SIZES.includes(spec.texture))
    problems.push(`its texture ${spec.texture} is not one of ${TEXTURE_SIZES.join(', ')} px`);
  return problems;
}

/** A WebIO that reads what the pipeline writes: WebP textures, meshopt-compressed buffers. */
export async function assetIO(): Promise<WebIO> {
  await MeshoptDecoder.ready;
  return new WebIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
  });
}

/** The parts and texture of a source glb (`source/<id>.glb`, written by `pnpm rework`). */
export async function readSource(bytes: Uint8Array): Promise<ImportedSource> {
  const LFS = 'version https://git-lfs';
  if (bytes.length < 400 && [...LFS].every((c, i) => bytes[i] === c.charCodeAt(0)))
    throw new Error('the source is a Git LFS pointer: git lfs pull');
  const doc: Document = await (await assetIO()).readBinary(bytes);
  const root = doc.getRoot().listScenes()[0]?.listChildren()[0];
  if (!root) throw new Error('the source has no nodes');
  const parts: MeshPart[] = [];
  let texture: ImportedTexture | undefined;
  let normalMap: ImportedTexture | undefined;
  for (const node of [root, ...root.listChildren()]) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const name = node === root ? null : node.getName();
    const [tx, ty, tz] = node === root ? [0, 0, 0] : node.getTranslation();
    for (const primitive of mesh.listPrimitives()) {
      const material = primitive.getMaterial();
      const slot = material?.getName() as MaterialSlot;
      if (!MATERIAL_SLOTS.includes(slot)) throw new Error(`'${slot}' is not a material slot of the library`);
      const read = (semantic: string) => {
        const array = primitive.getAttribute(semantic)?.getArray();
        if (!array) throw new Error(`a primitive on '${slot}' has no ${semantic}`);
        return Float32Array.from(array);
      };
      const positions = read('POSITION');
      for (let i = 0; i < positions.length; i += 3) {
        positions[i] = (positions[i] as number) + tx;
        positions[i + 1] = (positions[i + 1] as number) + ty;
        positions[i + 2] = (positions[i + 2] as number) + tz;
      }
      const indices = Uint32Array.from(primitive.getIndices()?.getArray() ?? []);
      const skin = primitive.getAttribute('_SKIN')?.getArray();
      parts.push({
        slot,
        node: name,
        mesh: {
          positions,
          normals: read('NORMAL'),
          uvs: read('TEXCOORD_0'),
          indices,
          ...(skin && { skin: Float32Array.from(skin) }),
        },
      });
      const image = material?.getBaseColorTexture();
      if (!texture && image?.getImage()) {
        const [width, height] = image.getSize() ?? [0, 0];
        texture = { image: image.getImage() as Uint8Array, mimeType: image.getMimeType(), width, height };
      }
      const relief = material?.getNormalTexture();
      if (!normalMap && relief?.getImage()) {
        const [width, height] = relief.getSize() ?? [0, 0];
        normalMap = {
          image: relief.getImage() as Uint8Array,
          mimeType: relief.getMimeType(),
          width,
          height,
        };
      }
    }
  }
  if (!texture) throw new Error('the source has no texture');
  return { parts, texture, ...(normalMap && { normalMap }) };
}

/** The spec with its source read in: what `buildAsset` builds an imported asset from. */
export function withSource<A extends { import?: ImportSpec }>(asset: A, source: ImportedSource): A {
  return { ...asset, source };
}
