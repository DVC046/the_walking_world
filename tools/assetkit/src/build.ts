// Building an asset from its spec (docs/systems/assets.md#the-checks): `build` adds parts, each on a
// slot and, when it moves, on a declared node; the parts get flat normals and merge to one mesh per slot
// per node. The result is checked against the spec's contract and the category's budget, and refused
// with one sentence per problem. Its clips and motion are baked into the animations the glb carries;
// each variant is built and checked the same way. Ported from underkeep's kit.
import { Rng } from '@ww/shared';
import {
  ASSET_BUDGET,
  type AssetBudget,
  type AssetCategory,
  MATERIAL_SLOTS,
  type MaterialSlot,
  REWORK_BUDGET,
} from '@ww/shared/rules/assets';
import { type BakedAnimation, bakeClips } from './clips';
import type { ImportedTexture } from './imported';
import { type Mesh, toMesh } from './kernel/mesh';
import type { PolyMesh } from './kernel/poly';
import type { Vec3 } from './kernel/vec';
import { bakeMotion, type Motion } from './motion';
import type { Socket } from './sockets';
import type { Asset, PartOptions, Parts } from './spec';

export interface Part {
  poly: PolyMesh;
  slot: MaterialSlot;
  node: string | null;
}

/** Collects the parts; a slot outside the library is refused at once, the rest is checked after. */
class Builder implements Parts {
  readonly parts: Part[] = [];

  part(poly: PolyMesh, options: PartOptions): this {
    if (!MATERIAL_SLOTS.includes(options.slot))
      throw new Error(`'${String(options.slot)}' is not a material slot of the library`);
    if (poly.faces.length === 0) throw new Error(`a part on '${options.slot}' has no faces`);
    this.parts.push({ poly: poly.clone(), slot: options.slot, node: options.node ?? null });
    return this;
  }
}

export interface AssetStats {
  triangles: number;
  vertices: number;
  /** Slots used. */
  materials: number;
  /** Primitives: one per slot per node. */
  draws: number;
  /** At rest, in metres, to 0.1 mm. */
  bounds: { min: Vec3; max: Vec3 };
}

/** What the glb says of itself (its root's extras, under `ww`). */
export interface AssetInfo {
  id: string;
  category: AssetCategory;
  size: Vec3;
  slots: MaterialSlot[];
  nodes: Record<string, Vec3>;
  /** Each with its point at rest, its direction, the node it moves with and its room (sockets.ts). */
  sockets: Record<string, Socket>;
  /** The sockets of another model it goes on (an attachment, a weapon). */
  on?: string[];
  /** The clips' names, in the spec's order. */
  clips: string[];
  /** Node → its motion. */
  motion: Record<string, Motion>;
  /** How many looks it has; the glb holds a scene for each. */
  variants: number;
  /** The first variant's; every variant is held to the same budget. */
  stats: AssetStats;
  /** Only on the detailed version (a rework): it is held to `REWORK_BUDGET`. */
  detailed?: true;
}

export interface BuiltNode {
  /** null: the body. */
  name: string | null;
  /** Where a moving node turns from; its meshes are relative to it. The body's is the origin. */
  pivot: Vec3;
  /** One merged mesh per slot, in the library's order. */
  meshes: { slot: MaterialSlot; mesh: Mesh }[];
}

export interface BuiltAsset {
  info: AssetInfo;
  /** The body first (when it has parts), then the declared nodes in the spec's order. */
  nodes: BuiltNode[];
  /** Every variant's nodes, the first being `nodes`. */
  variants: BuiltNode[][];
  /** The clips (0 to 1 s, stretched by the client), then each motion (`motion/<node>`, one period). */
  animations: BakedAnimation[];
  /** Empty unless the build was asked not to be strict. */
  problems: string[];
  /** An imported rework's texture (imported.ts): every slot draws with it. */
  texture?: ImportedTexture;
  /** A carved rework's normal map. */
  normalMap?: ImportedTexture;
}

/** A build the contract or the budget refuses. */
export class AssetBuildError extends Error {
  readonly problems: string[];

  constructor(id: string, problems: string[]) {
    super(`${id}: ${problems.join('; ')}`);
    this.name = 'AssetBuildError';
    this.problems = problems;
  }
}

/** What a part is checked by: its slot and its node. */
export type UsedPart = Pick<Part, 'slot' | 'node'>;

/** A category's budget: the simple stage's, or the detailed version's triangles (its slots stay). */
export function budgetOf(category: AssetCategory, detailed = false): AssetBudget {
  const simple = ASSET_BUDGET[category];
  return detailed ? { triangles: REWORK_BUDGET[category].triangles, materials: simple.materials } : simple;
}

export function mergeMeshes(meshes: Mesh[], pivot: Vec3): Mesh {
  const positions = new Float32Array(meshes.reduce((n, m) => n + m.positions.length, 0));
  const normals = new Float32Array(positions.length);
  const indices = new Uint32Array(meshes.reduce((n, m) => n + m.indices.length, 0));
  const textured = meshes.length > 0 && meshes.every((m) => m.uvs);
  const uvs = textured ? new Float32Array((positions.length / 3) * 2) : undefined;
  const skinned = meshes.length > 0 && meshes.every((m) => m.skin);
  const skin = skinned ? new Float32Array((positions.length / 3) * 4) : undefined;
  let v = 0;
  let k = 0;
  for (const m of meshes) {
    for (let i = 0; i < m.positions.length; i++)
      positions[v + i] = (m.positions[i] as number) - (pivot[i % 3] as number);
    normals.set(m.normals, v);
    if (uvs && m.uvs) uvs.set(m.uvs, (v / 3) * 2);
    if (skin && m.skin) skin.set(m.skin, (v / 3) * 4);
    for (let i = 0; i < m.indices.length; i++) indices[k + i] = (m.indices[i] as number) + v / 3;
    v += m.positions.length;
    k += m.indices.length;
  }
  return { positions, normals, indices, ...(uvs && { uvs }), ...(skin && { skin }) };
}

/** Float32 positions read back as doubles carry noise past the seventh digit: keep 0.1 mm (never −0: JSON writes 0). */
const tenthsOfMm = (v: Vec3): Vec3 => [
  Math.round(v[0] * 1e4) / 1e4 + 0,
  Math.round(v[1] * 1e4) / 1e4 + 0,
  Math.round(v[2] * 1e4) / 1e4 + 0,
];
const m = (metres: number): string => `${Math.round(metres * 1000) / 1000} m`;
const TOLERANCE = 1e-3;
/** A model fills at least this much of its declared size on every axis, or the size is wrong. */
export const MIN_FILL = 0.5;
const AXES = ['wide', 'tall', 'deep'] as const;

/** The contract and the budget: one sentence per problem, empty when the asset is right. */
export function checkAsset(asset: Asset, info: AssetInfo, used: readonly UsedPart[]): string[] {
  const problems: string[] = [];
  const { stats, size } = info;
  const budget = budgetOf(asset.category, asset.detailed);
  const whose = `a ${asset.detailed ? 'detailed ' : ''}${asset.category}'s budget`;
  if (stats.triangles > budget.triangles)
    problems.push(`${stats.triangles} triangles > ${budget.triangles}, ${whose}`);
  if (stats.materials > budget.materials)
    problems.push(`${stats.materials} material slots > ${budget.materials}, ${whose}`);

  const usedSlots = new Set(used.map((part) => part.slot));
  for (const slot of usedSlots)
    if (!asset.slots.includes(slot))
      problems.push(
        `a part is on the slot '${slot}', which the spec does not declare (${asset.slots.join(', ')})`,
      );
  for (const slot of asset.slots)
    if (!usedSlots.has(slot)) problems.push(`it declares the slot '${slot}' but no part is on it`);

  const usedNodes = new Set(used.flatMap((part) => (part.node === null ? [] : [part.node])));
  for (const node of usedNodes)
    if (!(node in asset.nodes))
      problems.push(`a part names the node '${node}', which the spec does not declare`);
  for (const node of Object.keys(asset.nodes))
    if (!usedNodes.has(node)) problems.push(`the node '${node}' has no parts`);

  // The declared box: centred on the origin, standing on the floor (ASSET_CONTRACT).
  const { min, max } = stats.bounds;
  const hi: Vec3 = [size[0] / 2, size[1], size[2] / 2];
  const lo: Vec3 = [-hi[0], 0, -hi[2]];
  for (let k = 0; k < 3; k++) {
    const extent = (max[k] as number) - (min[k] as number);
    const declared = size[k] as number;
    if (
      (min[k] as number) < (lo[k] as number) - TOLERANCE ||
      (max[k] as number) > (hi[k] as number) + TOLERANCE
    )
      problems.push(
        `it reaches from ${m(min[k] as number)} to ${m(max[k] as number)} on ${'xyz'[k]}: outside its declared size ${size.map(m).join(' × ')}`,
      );
    else if (extent < declared * MIN_FILL)
      problems.push(
        `it is ${m(extent)} ${AXES[k]}, less than half its declared ${m(declared)}: the declared size is wrong`,
      );
  }
  // A model made facing +X fits once turned: say so, the front is +Z.
  const ex = (max[0] as number) - (min[0] as number);
  const ez = (max[2] as number) - (min[2] as number);
  const fits = (extent: number, k: 0 | 2) => extent <= (size[k] as number) + TOLERANCE;
  if (!(fits(ex, 0) && fits(ez, 2)) && fits(ex, 2) && fits(ez, 0))
    problems.push('it would fit turned a quarter: its front is +Z');
  if (min[1] > TOLERANCE)
    problems.push(`its lowest point is at y = ${m(min[1])}: it floats; the origin is on the floor`);

  for (const [name, { at }] of Object.entries(asset.sockets)) {
    const outside = at.some((v, k) => v < (lo[k] as number) - TOLERANCE || v > (hi[k] as number) + TOLERANCE);
    if (outside) problems.push(`the socket '${name}' at [${at.join(', ')}] is outside the declared size`);
  }
  return problems;
}

export interface BuildOptions {
  /** false: return the problems with the build instead of throwing (to draw a sheet of what is wrong). */
  strict?: boolean;
}

/** The parts of one look, as `assemble` takes them. */
export type MeshPart = UsedPart & { mesh: Mesh };

/**
 * Builds the asset, every variant on its own stream (`asset/<id>`, then `asset/<id>#<variant>`). Throws an
 * `AssetBuildError` when it breaks its contract or budget, unless `strict` is false.
 */
export function buildAsset(asset: Asset, options: BuildOptions = {}): BuiltAsset {
  if (asset.import) {
    if (!asset.source)
      throw new AssetBuildError(asset.id, [
        `it is imported: the pipeline reads its source/${asset.id}.glb in (withSource), which pnpm rework ${asset.id} writes`,
      ]);
    const { clear } = asset.import;
    const parts = asset.source.parts.map((part) =>
      clear ? { ...part, mesh: cleared(part.mesh, clear) } : part,
    );
    const added = asset.build ? look(asset.build, `asset/${asset.id}`, 0) : [];
    // A slot draws either with the texture or without: one that mixed them would lose both.
    const mixed = added.find((part) => parts.some((p) => p.slot === part.slot));
    if (mixed)
      throw new AssetBuildError(asset.id, [`it builds on the slot '${mixed.slot}', which its import uses`]);
    const { texture, normalMap } = asset.source;
    return { ...assemble(asset, [...parts, ...added], options), texture, ...(normalMap && { normalMap }) };
  }
  const build = asset.build;
  if (!build) throw new AssetBuildError(asset.id, ['the spec has no build()']);
  const looks: MeshPart[][] = [];
  for (let variant = 0; variant < asset.variants; variant++) {
    const stream = variant === 0 ? `asset/${asset.id}` : `asset/${asset.id}#${variant}`;
    const parts = look(build, stream, variant);
    if (parts.length === 0)
      throw new AssetBuildError(asset.id, [
        `build() added no parts${asset.variants > 1 ? ` to variant ${variant}` : ''}`,
      ]);
    looks.push(parts);
  }
  return assemble(asset, looks[0] as MeshPart[], options, looks.slice(1));
}

/** The parts `build` makes of one look, on its own stream. */
function look(build: NonNullable<Asset['build']>, stream: string, variant: number): MeshPart[] {
  const b = new Builder();
  build({ m: b, rng: new Rng(stream), variant });
  return b.parts.map((part) => ({ slot: part.slot, node: part.node, mesh: toMesh(part.poly) }));
}

/** A mesh without the triangles whose centre lies in one of the boxes (its vertices stay: the compression drops them). */
function cleared(mesh: Mesh, boxes: NonNullable<NonNullable<Asset['import']>['clear']>): Mesh {
  const { positions: P, indices: I } = mesh;
  const kept: number[] = [];
  for (let t = 0; t < I.length; t += 3) {
    const corners = [I[t], I[t + 1], I[t + 2]] as [number, number, number];
    const centre = [0, 1, 2].map((k) => corners.reduce((sum, v) => sum + (P[v * 3 + k] as number), 0) / 3);
    const inside = boxes.some(({ min, max }) =>
      centre.every((x, k) => x >= (min[k] as number) && x <= (max[k] as number)),
    );
    if (!inside) kept.push(...corners);
  }
  return { ...mesh, indices: Uint32Array.from(kept) };
}

/** One look's meshes merged per node and slot, and measured. */
function merge(asset: Asset, parts: readonly MeshPart[]): { nodes: BuiltNode[]; stats: AssetStats } {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  let vertices = 0;
  for (const { mesh } of parts) {
    triangles += mesh.indices.length / 3;
    vertices += mesh.positions.length / 3;
    for (let i = 0; i < mesh.positions.length; i++) {
      const x = mesh.positions[i] as number;
      if (x < (min[i % 3] as number)) min[i % 3] = x;
      if (x > (max[i % 3] as number)) max[i % 3] = x;
    }
  }

  const named = Object.entries(asset.nodes).map(([name, pivot]) => ({ name: name as string | null, pivot }));
  const nodes: BuiltNode[] = [{ name: null, pivot: [0, 0, 0] as Vec3 }, ...named]
    .map(({ name, pivot }) => ({
      name,
      pivot,
      meshes: MATERIAL_SLOTS.map((slot) => ({
        slot,
        list: parts.filter((part) => part.node === name && part.slot === slot).map((part) => part.mesh),
      }))
        .filter((group) => group.list.length > 0)
        .map((group) => ({ slot: group.slot, mesh: mergeMeshes(group.list, pivot) })),
    }))
    .filter((node) => node.meshes.length > 0);
  const stats: AssetStats = {
    triangles,
    vertices,
    materials: new Set(parts.map((part) => part.slot)).size,
    draws: nodes.reduce((n, node) => n + node.meshes.length, 0),
    bounds: { min: tenthsOfMm(min), max: tenthsOfMm(max) },
  };
  return { nodes, stats };
}

/**
 * The parts' meshes merged per node and slot, measured, checked and animated: the built asset. Separate
 * from `buildAsset` so that a rework's imported meshes can pass the same checks. `more`: the other
 * variants' parts, each checked as the first (their problems say which variant).
 */
export function assemble(
  asset: Asset,
  parts: readonly MeshPart[],
  options: BuildOptions = {},
  more: readonly (readonly MeshPart[])[] = [],
): BuiltAsset {
  const first = merge(asset, parts);
  const used = new Set(parts.map((part) => part.slot));
  const info: AssetInfo = {
    id: asset.id,
    category: asset.category,
    size: asset.size,
    slots: MATERIAL_SLOTS.filter((slot) => used.has(slot)),
    nodes: asset.nodes,
    sockets: asset.sockets,
    ...(asset.on && { on: asset.on }),
    clips: Object.keys(asset.clips),
    motion: asset.motion,
    variants: 1 + more.length,
    ...(asset.detailed && { detailed: true as const }),
    stats: first.stats,
  };
  const problems = checkAsset(asset, info, parts);
  const variants = [first.nodes];
  more.forEach((look, i) => {
    const other = merge(asset, look);
    variants.push(other.nodes);
    for (const problem of checkAsset(asset, { ...info, stats: other.stats }, look))
      problems.push(`variant ${i + 1}: ${problem}`);
  });
  if (problems.length > 0 && options.strict !== false) throw new AssetBuildError(asset.id, problems);
  const animations = [
    ...bakeClips(asset.nodes, asset.clips),
    ...Object.entries(asset.motion).map(([node, motion]) =>
      bakeMotion(node, asset.nodes[node] as Vec3, motion),
    ),
  ];
  return { info, nodes: first.nodes, variants, animations, problems };
}
