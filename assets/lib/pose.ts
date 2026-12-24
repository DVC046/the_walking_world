// Clips written as whole poses (docs/systems/assets.md#the-games-assets), for any rig whose body leans
// and carries other nodes: a clip is a list of frames, each the body's lean and each node's own change,
// and `poseClip` turns them into the kit's keys. The kit's nodes are flat (each a child of the root), so
// what rides the body is carried here: its pivot is moved as the body moves it, and for the nodes that
// turn with it the body's turn is added to their own (small angles, so the sum is close enough). Shared
// by the Last Pilgrim and the Wayfarer.
import { type ClipSpec, type Easing, type Key, rotate, type Vec3 } from '@ww/assetkit';

/** A node's change from rest: a turn ([yaw, pitch, roll], as the kernel's), a shift, a scale. */
export interface Change {
  rotate?: Vec3;
  translate?: Vec3;
  scale?: number | Vec3;
}

export interface Frame<N extends string> {
  t: number;
  ease?: Easing;
  /** The body's lean about its pivot and its shift. */
  body?: Change;
  /** Each other node's own change, on top of what the body carries. */
  own?: Partial<Record<Exclude<N, 'body'>, Change>>;
}

/** The nodes in key order (`body` among them), their pivots, and those that ride and turn with the body. */
export interface Rig<N extends string> {
  nodes: readonly N[];
  pivots: Record<N | 'body', Vec3>;
  /** Carried and turned by the body in every clip; a clip's `follow` adds nodes carried but not turned. */
  turned: readonly N[];
}

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** To a tenth of a millimetre and a ten-thousandth of a radian: the same numbers every build. */
const round = (v: Vec3): Vec3 => v.map((n) => Math.round(n * 1e4) / 1e4 + 0) as Vec3;

/**
 * The frames as a clip: every node the clip moves gets a key at every frame (a whole pose each time,
 * so the client may blend any two clips). `follow` names nodes carried by the body's movement, unturned.
 */
export function poseClip<N extends string>(
  rig: Rig<N>,
  frames: Frame<N>[],
  follow: readonly N[] = [],
): ClipSpec {
  const { pivots } = rig;
  const turned = new Set<string>(rig.turned);
  const riders = new Set<string>([...rig.turned, ...follow]);
  const poses = frames.map((frame) => {
    const lean = frame.body?.rotate ?? [0, 0, 0];
    const shift = frame.body?.translate ?? [0, 0, 0];
    const pose = new Map<string, Change>([['body', frame.body ?? {}]]);
    for (const name of rig.nodes) {
      if (name === 'body') continue;
      const own: Change = (frame.own as Record<string, Change> | undefined)?.[name] ?? {};
      if (!riders.has(name)) {
        pose.set(name, own);
        continue;
      }
      // Where the body takes this node's pivot, from the pivot at rest.
      const from = sub(pivots[name], pivots.body);
      const carried = sub(add(add(rotate(from, ...lean), pivots.body), shift), pivots[name]);
      pose.set(name, {
        ...own,
        translate: add(carried, own.translate ?? [0, 0, 0]),
        rotate: turned.has(name) ? add(lean, own.rotate ?? [0, 0, 0]) : own.rotate,
      });
    }
    return pose;
  });
  const moves = (name: string, key: keyof Change) =>
    poses.some((pose) => pose.get(name)?.[key] !== undefined);
  const spec: ClipSpec = {};
  for (const name of rig.nodes) {
    const turns = moves(name, 'rotate');
    const shifts = moves(name, 'translate');
    const grows = moves(name, 'scale');
    if (!turns && !shifts && !grows) continue;
    spec[name] = frames.map((frame, i): Key => {
      const change = poses[i]?.get(name) ?? {};
      return {
        t: frame.t,
        ...(frame.ease && { ease: frame.ease }),
        ...(turns && { rotate: round(change.rotate ?? [0, 0, 0]) }),
        ...(shifts && { translate: round(change.translate ?? [0, 0, 0]) }),
        ...(grows && { scale: change.scale ?? 1 }),
      };
    });
  }
  return spec;
}
