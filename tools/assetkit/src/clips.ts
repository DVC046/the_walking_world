// Clips (docs/systems/assets.md#clips-and-motion): keyframes on the asset's named nodes, written in its
// spec, of normalized length: t runs from 0 to 1 and the client stretches the clip to the length of the
// state the simulation publishes. A key sets a node's `rotate` ([yaw, pitch, roll] in radians, as the
// kernel's `rotate`), `translate` (metres from its pivot) or `scale` away from rest, and says how it is
// reached from the key before (`ease`). glTF interpolates only linearly, so the easings are baked: the
// glb holds LINEAR keys only, the same numbers every build, and reads back exactly. The clip names are
// the contract the Compendium's facts line writes; a rework keeps them. Ported from underkeep's kit.
import { dcos, dsin } from '@ww/shared';
import type { Vec3 } from './kernel/vec';

export const EASINGS = ['step', 'linear', 'out-back', 'bounce'] as const;
export type Easing = (typeof EASINGS)[number];

export interface Key {
  /** When, as a fraction of the clip: 0 its start, 1 its end. */
  t: number;
  /** [yaw, pitch, roll] in radians from rest: about +Y, then +X, then +Z, as the kernel's `rotate`. */
  rotate?: Vec3;
  /** Metres from the node's pivot. */
  translate?: Vec3;
  /** One number for all three axes, or [x, y, z]. */
  scale?: number | Vec3;
  /** How the node gets here from the key before (default `linear`); `step` holds, then jumps. */
  ease?: Easing;
}

/** A clip: node name → its keys, in time order. A node's channel starts at rest unless a key at t = 0 sets it. */
export type ClipSpec = Record<string, Key[]>;

export type ChannelPath = 'translation' | 'rotation' | 'scale';
const PATHS: readonly [ChannelPath, 'translate' | 'rotate' | 'scale'][] = [
  ['translation', 'translate'],
  ['rotation', 'rotate'],
  ['scale', 'scale'],
];

/** One baked channel, as the glb holds it: LINEAR keys, times in seconds (a clip: 0 to 1). */
export interface Channel {
  node: string;
  path: ChannelPath;
  times: Float32Array;
  /** translation and scale: x, y, z per key; rotation: a quaternion x, y, z, w per key. */
  values: Float32Array;
}

/** A glTF animation: a clip by its name, or a node's motion as `motion/<node>`. */
export interface BakedAnimation {
  name: string;
  channels: Channel[];
}

/** Keys closer than this (a hundredth of the clip) are refused: a step needs room for its hold. */
export const MIN_GAP = 0.01;
/** A step holds the old value until this long before its key. */
const STEP_HOLD = 0.001;
/** Samples of one curved segment (out-back, bounce). */
const CURVE_SAMPLES = 16;
/** A linear turn is cut so that no piece turns more than this about any axis (slerp follows it). */
const MAX_TURN = Math.PI / 6;

const BOUNCE = { n: 7.5625, d: 2.75 };
/** Where bounce touches the floor: baked exactly, so no bounce is cut short. */
const BOUNCE_FLOORS = [1 / BOUNCE.d, 2 / BOUNCE.d, 2.5 / BOUNCE.d];

/** The easing curves, u from 0 to 1 → progress (out-back overshoots past 1 and settles). */
export function ease(kind: Easing, u: number): number {
  switch (kind) {
    case 'step':
      return u < 1 ? 0 : 1;
    case 'linear':
      return u;
    case 'out-back': {
      const c1 = 1.70158;
      const v = u - 1;
      return 1 + (c1 + 1) * v * v * v + c1 * v * v;
    }
    case 'bounce': {
      const { n, d } = BOUNCE;
      if (u < 1 / d) return n * u * u;
      if (u < 2 / d) return n * (u - 1.5 / d) ** 2 + 0.75;
      if (u < 2.5 / d) return n * (u - 2.25 / d) ** 2 + 0.9375;
      return n * (u - 2.625 / d) ** 2 + 0.984375;
    }
  }
}

type Quat = [number, number, number, number];

/** The kernel's rotate(yaw, pitch, roll) as a quaternion [x, y, z, w]: qYaw · qPitch · qRoll. */
export function eulerToQuat([yaw, pitch, roll]: Vec3): Quat {
  const sy = dsin(yaw / 2);
  const cy = dcos(yaw / 2);
  const sp = dsin(pitch / 2);
  const cp = dcos(pitch / 2);
  const sr = dsin(roll / 2);
  const cr = dcos(roll / 2);
  // qYaw · qPitch: (0, sy, 0, cy) · (sp, 0, 0, cp)
  const yx = cy * sp;
  const yy = sy * cp;
  const yz = -sy * sp;
  const yw = cy * cp;
  // · (0, 0, sr, cr)
  return [yx * cr + yy * sr, yy * cr - yx * sr, yw * sr + yz * cr, yw * cr - yz * sr];
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isVec3 = (v: unknown): v is Vec3 => Array.isArray(v) && v.length === 3 && v.every(finite);

/** What a declared clip gets wrong, one sentence each. */
export function checkClips(nodes: Record<string, Vec3>, clips: Record<string, ClipSpec>): string[] {
  const problems: string[] = [];
  const names = Object.keys(clips);
  if (names.length && Object.keys(nodes).length === 0)
    problems.push('it has clips but no nodes for them to move');
  for (const [name, clip] of Object.entries(clips)) {
    if (typeof clip !== 'object' || clip === null || Array.isArray(clip)) {
      problems.push(`the clip '${name}' is not { node: keys }`);
      continue;
    }
    for (const [node, keys] of Object.entries(clip)) {
      const at = `the clip '${name}' on '${node}'`;
      if (!(node in nodes)) problems.push(`the clip '${name}' moves '${node}', which is not a declared node`);
      if (!Array.isArray(keys) || keys.length === 0) {
        problems.push(`${at} has no keys`);
        continue;
      }
      let before = -Infinity;
      for (const key of keys) {
        if (!finite(key.t) || key.t < 0 || key.t > 1) {
          problems.push(`${at} has a key at t = ${String(key.t)}: t runs from 0 to 1`);
          continue;
        }
        const gap = key.t - (before === -Infinity && key.t > 0 ? 0 : before);
        if (gap < MIN_GAP)
          problems.push(`${at} has a key at t = ${key.t} less than ${MIN_GAP} after the one before`);
        before = key.t;
        if (key.rotate === undefined && key.translate === undefined && key.scale === undefined)
          problems.push(`${at} has a key at t = ${key.t} that sets nothing (rotate, translate, scale)`);
        for (const field of ['rotate', 'translate'] as const)
          if (key[field] !== undefined && !isVec3(key[field]))
            problems.push(`${at}: ${field} at t = ${key.t} is not [x, y, z]`);
        if (key.scale !== undefined && !finite(key.scale) && !isVec3(key.scale))
          problems.push(`${at}: scale at t = ${key.t} is not a number or [x, y, z]`);
        if (key.ease !== undefined && !EASINGS.includes(key.ease))
          problems.push(`${at}: '${String(key.ease)}' is not an easing (${EASINGS.join(', ')})`);
      }
    }
  }
  return problems;
}

type Point = { t: number; v: number[]; ease: Easing };

const REST: Record<ChannelPath, number[]> = { translation: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] };

function keyValue(key: Key, field: 'translate' | 'rotate' | 'scale'): number[] | undefined {
  const v = key[field];
  if (v === undefined) return undefined;
  return typeof v === 'number' ? [v, v, v] : [v[0], v[1], v[2]];
}

/** The u values (0 < u ≤ 1) one segment is sampled at. */
function segmentSamples(path: ChannelPath, from: number[], to: number[], kind: Easing): number[] {
  if (kind === 'step') return [];
  let n = kind === 'linear' ? 1 : CURVE_SAMPLES;
  if (path === 'rotation')
    n = Math.max(n, Math.ceil(Math.max(...from.map((a, k) => Math.abs((to[k] as number) - a))) / MAX_TURN));
  const us = Array.from({ length: n }, (_, i) => (i + 1) / n);
  if (kind === 'bounce') us.push(...BOUNCE_FLOORS);
  return [...new Set(us)].sort((a, b) => a - b);
}

/** A node's channel from its points: rest at 0 unless set there, a hold to 1, the easings baked. */
function bakeChannel(node: string, path: ChannelPath, pivot: Vec3, points: Point[]): Channel {
  const first = points[0];
  const all: Point[] =
    first && first.t === 0 ? [...points] : [{ t: 0, v: REST[path], ease: 'linear' }, ...points];
  const last = all[all.length - 1] as Point;
  if (last.t < 1) all.push({ t: 1, v: last.v, ease: 'linear' });

  const samples: { t: number; v: number[] }[] = [{ t: 0, v: (all[0] as Point).v }];
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1] as Point;
    const b = all[i] as Point;
    if (b.ease === 'step') {
      samples.push({ t: b.t - STEP_HOLD, v: a.v }, { t: b.t, v: b.v });
      continue;
    }
    for (const u of segmentSamples(path, a.v, b.v, b.ease)) {
      const e = u === 1 ? 1 : ease(b.ease, u);
      samples.push({ t: a.t + (b.t - a.t) * u, v: a.v.map((x, k) => x + ((b.v[k] as number) - x) * e) });
    }
  }

  const times: number[] = [];
  const values: number[] = [];
  let quat: Quat | null = null;
  for (const { t, v } of samples) {
    const time = Math.fround(t);
    if (times.length && time <= (times[times.length - 1] as number)) continue;
    times.push(time);
    if (path === 'rotation') {
      let q = eulerToQuat(v as Vec3);
      // Keep one hemisphere, so every viewer's slerp turns the way the clip does.
      if (quat && q[0] * quat[0] + q[1] * quat[1] + q[2] * quat[2] + q[3] * quat[3] < 0)
        q = [-q[0], -q[1], -q[2], -q[3]];
      quat = q;
      values.push(...q);
    } else if (path === 'translation') values.push(...v.map((x, k) => x + (pivot[k] as number)));
    else values.push(...v);
  }
  return { node, path, times: Float32Array.from(times), values: Float32Array.from(values) };
}

/**
 * The clips as glTF animations, in the spec's order. Every clip keys every (node, channel) that any of
 * the asset's clips moves, at rest where it does not move it: whichever clip plays, the pose is whole.
 * A clip that moves nothing holds every node at rest.
 */
export function bakeClips(nodes: Record<string, Vec3>, clips: Record<string, ClipSpec>): BakedAnimation[] {
  const moved: [string, ChannelPath, 'translate' | 'rotate' | 'scale'][] = [];
  for (const node of Object.keys(nodes))
    for (const [path, field] of PATHS)
      if (Object.values(clips).some((clip) => clip[node]?.some((key) => key[field] !== undefined)))
        moved.push([node, path, field]);
  if (moved.length === 0)
    for (const node of Object.keys(nodes)) moved.push([node, 'translation', 'translate']);

  return Object.entries(clips).map(([name, clip]) => ({
    name,
    channels: moved.map(([node, path, field]) => {
      const points: Point[] = [];
      for (const key of clip[node] ?? []) {
        const v = keyValue(key, field);
        if (v) points.push({ t: key.t, v, ease: key.ease ?? 'linear' });
      }
      return bakeChannel(node, path, nodes[node] as Vec3, points);
    }),
  }));
}

/** The (node, channel) pairs a set of clips moves: a motion may not move the same. */
export function clipChannels(clips: Record<string, ClipSpec>): Set<string> {
  const out = new Set<string>();
  for (const clip of Object.values(clips))
    for (const [node, keys] of Object.entries(clip))
      for (const [path, field] of PATHS)
        if (keys.some((key) => key[field] !== undefined)) out.add(`${node}.${path}`);
  return out;
}
