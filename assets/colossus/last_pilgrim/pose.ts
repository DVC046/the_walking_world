// The Last Pilgrim's clips written as whole poses (docs/game/compendium/colossus.md#the-last-pilgrim), on
// the shared rig (assets/lib/pose.ts): the torso carries and turns the head and the core; the limbs follow
// the body's movement only where a clip says so (`follow`): a planted fist stays on the ground while the
// torso sags between the arms.
import type { ClipSpec, Vec3 } from '@ww/assetkit';
import { poseClip, type Frame as RigFrame } from '../../lib/pose';

export type { Change } from '../../lib/pose';

export const NODE_NAMES = ['body', 'head', 'fore_l', 'fore_r', 'leg_l', 'leg_r', 'core'] as const;
export type NodeName = (typeof NODE_NAMES)[number];
export type Frame = RigFrame<NodeName>;

/** The frames as a clip; `follow` names the limbs carried by the torso's movement. */
export function clip(pivots: Record<NodeName, Vec3>, frames: Frame[], follow: NodeName[] = []): ClipSpec {
  return poseClip({ nodes: NODE_NAMES, pivots, turned: ['head', 'core'] }, frames, follow);
}
