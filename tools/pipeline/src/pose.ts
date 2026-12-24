// A clip's pose for the pictures (docs/systems/assets.md#the-sheet): the baked LINEAR keys, the very ones
// the glb carries, read at a time. Rotations are mixed and normalised, close enough to a viewer's slerp
// (the bake cuts every turn small).
import type { BuiltAsset, Vec3 } from '@ww/assetkit';

export interface NodePose {
  translation?: Vec3;
  /** A unit quaternion x, y, z, w. */
  rotation?: [number, number, number, number];
  scale?: Vec3;
}
/** Node name → where the clip puts it; a node or channel left out is at rest. */
export type Pose = Record<string, NodePose>;

/** The pose of `clip` at `t` (0 to 1). An unknown clip is an error. */
export function poseAt(built: BuiltAsset, clip: string, t: number): Pose {
  const animation = built.animations.find((a) => a.name === clip);
  if (!animation) throw new Error(`${built.info.id} has no clip '${clip}'`);
  const pose: Pose = {};
  for (const { node, path, times, values } of animation.channels) {
    const size = path === 'rotation' ? 4 : 3;
    const end = times.length - 1;
    let i = 0;
    while (i < end - 1 && t >= (times[i + 1] as number)) i++;
    const j = Math.min(i + 1, end);
    const from = times[i] as number;
    const span = (times[j] as number) - from;
    const u = span > 0 ? Math.max(0, Math.min(1, (t - from) / span)) : 0;
    const v = Array.from({ length: size }, (_, k) => {
      const a = values[i * size + k] as number;
      return a + ((values[j * size + k] as number) - a) * u;
    });
    pose[node] ??= {};
    if (path === 'rotation') {
      const l = Math.hypot(...v) || 1;
      pose[node].rotation = v.map((x) => x / l) as [number, number, number, number];
    } else pose[node][path] = v as Vec3;
  }
  return pose;
}

/** A point of a node's mesh (relative to its pivot) where the pose puts it, in the asset's space. */
export function placePoint(p: Vec3, pivot: Vec3, pose: NodePose = {}): Vec3 {
  const { translation: at = pivot, rotation: q, scale: s } = pose;
  let v: Vec3 = s ? [p[0] * s[0], p[1] * s[1], p[2] * s[2]] : p;
  if (q) {
    const [x, y, z, w] = q;
    const tx = 2 * (y * v[2] - z * v[1]);
    const ty = 2 * (z * v[0] - x * v[2]);
    const tz = 2 * (x * v[1] - y * v[0]);
    v = [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
  }
  return [v[0] + at[0], v[1] + at[1], v[2] + at[2]];
}
