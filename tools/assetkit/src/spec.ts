// An asset spec (docs/systems/assets.md#the-spec): the contract as data (id, category, size, slots,
// nodes, sockets, clips, motion, variants) and a `build` that adds parts from the kernel, each on a slot.
// `defineAsset` checks the data at once and refuses a wrong spec with one sentence per problem; what the
// build makes is checked against it by `buildAsset` (build.ts). Clips and motion: clips.ts, motion.ts.
// Ported from underkeep's kit; variants are ours.
import type { Rng } from '@ww/shared';
import {
  ASSET_CATEGORIES,
  type AssetCategory,
  CHARACTER_SOCKETS,
  COLOSSUS_SOCKETS,
  MATERIAL_SLOTS,
  type MaterialSlot,
} from '@ww/shared/rules/assets';
import { type ClipSpec, checkClips, clipChannels } from './clips';
import { checkImport, type ImportedSource, type ImportSpec } from './imported';
import type { PolyMesh } from './kernel/poly';
import type { Vec3 } from './kernel/vec';
import { checkMotion, type Motion, type MotionSpec, motionPath } from './motion';
import { checkOn, checkSockets, type Socket, type SocketSpec } from './sockets';

export interface PartOptions {
  /** The material slot from the library: never a colour, never a shader. */
  slot: MaterialSlot;
  /** The declared node it moves with (default: the body, which never moves). */
  node?: string;
}

/** What `build` adds parts to. */
export interface Parts {
  part(poly: PolyMesh, options: PartOptions): Parts;
}

export interface BuildContext {
  m: Parts;
  /** The asset's own stream (`asset/<id>`): fork it per feature, `rng.fork('cracks')`. */
  rng: Rng;
  /** Which variant is being built: 0 to `variants` − 1 (always 0 for an asset of one). */
  variant: number;
}

/** The most variants one asset may have: a few looks of one tile, not a family of models. */
export const MAX_VARIANTS = 8;

export interface AssetSpec {
  /** snake_case; the file's name and the id the game loads it by. Never renamed once published. */
  id: string;
  category: AssetCategory;
  /**
   * [width (x), height (y), depth (z)] in metres: the box the model fills, centred on the origin with
   * its bottom on the floor. The Compendium's facts line says the same.
   */
  size: Vec3;
  /** The slots it uses, every one of them and no other. */
  slots: MaterialSlot[];
  /** Moving parts: node name → its pivot (the joint it turns or slides from), in the asset's space. */
  nodes?: Record<string, Vec3>;
  /**
   * Named points the game attaches to (a hand, an upgrade on the colossus), in the asset's space: a bare
   * point, or its point, direction, node and room (sockets.ts). The colossus declares every one of
   * `COLOSSUS_SOCKETS` (ADR 0015), a character every one of `CHARACTER_SOCKETS`, each with its direction.
   */
  sockets?: Record<string, SocketSpec>;
  /**
   * The sockets of another model it goes on (an attachment on the colossus's, a weapon on `hand_r`):
   * its origin sits on each, its +Y along the socket's direction. An attachment must name them.
   */
  on?: string[];
  /**
   * Named clips, keyframes on the nodes, of normalized length (clips.ts): the names the simulation's
   * states use, as the Compendium's facts line writes them.
   */
  clips?: Record<string, ClipSpec>;
  /** Nodes that move on their own, for ever: node → spin, pulse, bob, slide or sway (motion.ts). */
  motion?: Record<string, MotionSpec>;
  /**
   * How many looks of the same contract it has (default 1): `build` runs once per variant with
   * `variant` set, each on its own stream, and every variant is held to the same size, slots and nodes.
   * The glb holds one scene per variant. A ground tile has several; an asset with clips or motion has one.
   */
  variants?: number;
  /**
   * The detailed version (a rework, docs/game/compendium/README.md): held to `REWORK_BUDGET` instead
   * of the simple stage's `ASSET_BUDGET`.
   */
  detailed?: boolean;
  /** Adds the parts: a model from code, or with `import` what is built onto it (on a slot the import does not use). */
  build?: (ctx: BuildContext) => void;
  /**
   * A rework imported from a draft (imported.ts, ADR 0027). `pnpm rework <id>` writes
   * its source, `source/<id>.glb`; the pipeline reads it in. Held to `REWORK_BUDGET`.
   */
  import?: ImportSpec;
}

/** A spec that passed its checks, its defaults filled in. */
export interface Asset extends Required<Omit<AssetSpec, 'motion' | 'sockets' | 'on' | 'build' | 'import'>> {
  build?: (ctx: BuildContext) => void;
  import?: ImportSpec;
  /** An imported asset's meshes and texture, read from its source by the pipeline (`withSource`). */
  source?: ImportedSource;
  /** With its defaults filled in. */
  motion: Record<string, Motion>;
  /** Each with its direction of unit length. */
  sockets: Record<string, Socket>;
  /** The sockets it goes on; absent when it goes on none. */
  on?: string[];
}

/** A spec the contract refuses. */
export class AssetSpecError extends Error {
  readonly problems: string[];

  constructor(id: string, problems: string[]) {
    super(`${id}: ${problems.join('; ')}`);
    this.name = 'AssetSpecError';
    this.problems = problems;
  }
}

export const SNAKE_CASE = /^[a-z][a-z0-9_]*$/;
const finite3 = (v: unknown): v is Vec3 =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));

export function defineAsset(spec: AssetSpec): Asset {
  const id = typeof spec.id === 'string' && spec.id ? spec.id : '(no id)';
  const problems: string[] = [];
  if (!SNAKE_CASE.test(spec.id ?? '')) problems.push(`the id '${String(spec.id)}' is not snake_case`);
  if (!ASSET_CATEGORIES.includes(spec.category))
    problems.push(`'${String(spec.category)}' is not a category (${ASSET_CATEGORIES.join(', ')})`);
  if (!finite3(spec.size) || spec.size.some((n) => n <= 0))
    problems.push('its size is not three positive numbers in metres: [width, height, depth]');

  const slots = Array.isArray(spec.slots) ? spec.slots : [];
  if (slots.length === 0) problems.push('it declares no material slots');
  for (const slot of slots)
    if (!MATERIAL_SLOTS.includes(slot))
      problems.push(`'${String(slot)}' is not a material slot of the library`);
  const repeated = slots.filter((slot, i) => slots.indexOf(slot) !== i);
  if (repeated.length) problems.push(`it declares the slot '${repeated[0]}' twice`);

  const nodes = spec.nodes ?? {};
  for (const [name, at] of Object.entries(nodes)) {
    if (!SNAKE_CASE.test(name)) problems.push(`the node '${name}' is not a snake_case name`);
    if (!finite3(at)) problems.push(`the node '${name}' is not at a point [x, y, z]`);
  }
  for (const name of Object.keys(spec.sockets ?? {}))
    if (!SNAKE_CASE.test(name)) problems.push(`the socket '${name}' is not a snake_case name`);
  const checked = checkSockets(spec.sockets ?? {}, nodes, spec.category);
  const sockets = checked.sockets;
  problems.push(...checked.problems);
  problems.push(...checkOn(spec.on, spec.category));
  const clips = spec.clips ?? {};
  for (const name of Object.keys(clips))
    if (!SNAKE_CASE.test(name)) problems.push(`the clip '${name}' is not a snake_case name`);
  problems.push(...checkClips(nodes, clips));
  const motion: Record<string, Motion> = {};
  const moved = clipChannels(clips);
  for (const [node, declared] of Object.entries(spec.motion ?? {})) {
    if (!(node in nodes)) problems.push(`the motion of '${node}' moves no declared node`);
    const checked = checkMotion(node, declared);
    problems.push(...checked.problems);
    if (!checked.motion) continue;
    motion[node] = checked.motion;
    if (moved.has(`${node}.${motionPath(checked.motion.kind)}`))
      problems.push(
        `'${node}' has the motion ${checked.motion.kind} and a clip moves its ${motionPath(checked.motion.kind)}: they would fight`,
      );
  }
  const variants = spec.variants ?? 1;
  if (!Number.isInteger(variants) || variants < 1 || variants > MAX_VARIANTS)
    problems.push(`it has ${String(variants)} variants, not a whole number from 1 to ${MAX_VARIANTS}`);
  else if (variants > 1 && (Object.keys(clips).length || Object.keys(motion).length))
    problems.push(`it has ${variants} variants and clips or motion: an asset that moves has one look`);
  for (const name of Object.keys(spec.sockets ?? {}))
    if (name in nodes) problems.push(`'${name}' is both a node and a socket: one name, one thing`);
  if (Object.keys(nodes).includes(spec.id) || Object.keys(spec.sockets ?? {}).includes(spec.id))
    problems.push(`a node or socket is named like the asset ('${spec.id}')`);
  if (spec.category === 'colossus') {
    const missing = COLOSSUS_SOCKETS.filter((name) => !(name in (spec.sockets ?? {})));
    if (missing.length)
      problems.push(
        `a colossus declares every socket an upgrade may name; it lacks ${missing.map((s) => `'${s}'`).join(', ')}`,
      );
  }
  if (spec.category === 'character') {
    const missing = CHARACTER_SOCKETS.filter((name) => !(name in (spec.sockets ?? {})));
    if (missing.length)
      problems.push(
        `a character declares every socket it holds things on; it lacks ${missing.map((s) => `'${s}'`).join(', ')}`,
      );
  }
  const imports = spec.import !== undefined;
  if (!imports && typeof spec.build !== 'function') problems.push('the spec has no build()');
  if (imports && spec.build && variants > 1)
    problems.push('it builds onto an import: it has one look, not variants');
  if (spec.import) problems.push(...checkImport(spec.import, slots, nodes));

  if (problems.length) throw new AssetSpecError(id, problems);
  return {
    id: spec.id,
    category: spec.category,
    size: [spec.size[0], spec.size[1], spec.size[2]],
    slots: MATERIAL_SLOTS.filter((slot) => slots.includes(slot)),
    nodes,
    sockets,
    clips,
    motion,
    variants,
    ...(spec.on !== undefined && { on: [...spec.on] }),
    detailed: spec.detailed === true || imports,
    ...(spec.build && { build: spec.build }),
    ...(spec.import && { import: spec.import }),
  };
}
