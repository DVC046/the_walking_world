// The Last Pilgrim's clips written as whole poses (docs/game/compendium/colossus.md#the-last-pilgrim): a
// clip is a list of frames, each the body's lean and each node's own turn, and `clip` turns them into the
// kit's keys. The kit's nodes are flat (each a child of the root), so what rides the torso (the head, the
// core) is carried here: its pivot is moved as the body moves it and the body's turn is added to its own
// (small angles, so the sum is close enough). The limbs follow the body's movement only where a clip
// says so (`follow`): a planted fist stays on the ground while the torso sags between the arms.
import { type ClipSpec, type Easing, type Key, rotate, type Vec3 } from '@ww/assetkit';

export const NODE_NAMES = ['body', 'head', 'fore_l', 'fore_r', 'leg_l', 'leg_r', 'core'] as const;
export type NodeName = (typeof NODE_NAMES)[number];

/** A node's change from rest: a turn ([yaw, pitch, roll], as the kernel's), a shift, a scale. */
export interface Change {
  rotate?: Vec3;
  translate?: Vec3;
  scale?: number;
}

export interface Frame {
  t: number;
  ease?: Easing;
  /** The torso's lean about its pivot (the hips) and its shift. */
  body?: Change;
  /** Each other node's own change, on top of what the body carries. */
  own?: Partial<Record<Exclude<NodeName, 'body'>, Change>>;
}

/** What rides the torso always; the limbs only when a clip names them. */
const RIDERS: readonly NodeName[] = ['head', 'core'];

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** To a tenth of a millimetre and a ten-thousandth of a radian: the same numbers every build. */
const round = (v: Vec3): Vec3 => v.map((n) => Math.round(n * 1e4) / 1e4 + 0) as Vec3;

/**
 * The frames as a clip: every node the clip moves gets a key at every frame (a whole pose each time,
 * so the client may blend any two clips). `follow` names the limbs carried by the torso's movement.
 */
export function clip(pivots: Record<NodeName, Vec3>, frames: Frame[], follow: NodeName[] = []): ClipSpec {
  const riders = new Set([...RIDERS, ...follow]);
  const poses = frames.map((frame) => {
    const lean = frame.body?.rotate ?? [0, 0, 0];
    const shift = frame.body?.translate ?? [0, 0, 0];
    const pose = new Map<NodeName, Change>([['body', frame.body ?? {}]]);
    for (const name of NODE_NAMES) {
      if (name === 'body') continue;
      const own = frame.own?.[name] ?? {};
      if (!riders.has(name)) {
        pose.set(name, own);
        continue;
      }
      // Where the torso takes this node's pivot, from the pivot at rest.
      const from = sub(pivots[name], pivots.body);
      const carried = sub(add(add(rotate(from, ...lean), pivots.body), shift), pivots[name]);
      const turned = name === 'head' || name === 'core';
      pose.set(name, {
        ...own,
        translate: add(carried, own.translate ?? [0, 0, 0]),
        rotate: turned ? add(lean, own.rotate ?? [0, 0, 0]) : own.rotate,
      });
    }
    return pose;
  });
  const moves = (name: NodeName, key: keyof Change) =>
    poses.some((pose) => pose.get(name)?.[key] !== undefined);
  const spec: ClipSpec = {};
  for (const name of NODE_NAMES) {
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
