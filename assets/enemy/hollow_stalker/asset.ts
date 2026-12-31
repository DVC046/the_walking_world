// The Hollow Stalker, imported (docs/game/compendium/hollow.md#hollow-stalker, ADR 0027, card M5.B5): the elite that
// hunts outside the Wake, a gaunt shrouded biped in a bone mask with a violet light in its chest. Two drafts were made
// of one picture: `hollow_stalker-2` is rigged (the other, `hollow_stalker.static`, has no skin, so its T-pose could not
// come down to the contract's hunch), but its rig rebuilt the mesh torn into borders no simplifier takes to 4,000
// triangles; so its clean static twin (`hollow_stalker-2.static.glb`) is the mesh and takes the rig's weights
// (`skin`), made into `source/hollow_stalker.glb` by `pnpm rework hollow_stalker`. Posed out of the T-pose (arms down
// to the ash, hunched above the hips, head up), rigid: every part rides `body` except the head, the arms at their
// shoulders and the legs, on nodes of their own at the hips so that they can step and fold: they follow the body's
// shift, not its lean. The draft's left (+x) is the contract's right. The warning reads from above: before its leap it
// folds its legs and crouches deep, chest down, head up, arms swept back (`leap_wind`), then springs in an arc (`leap`).
import { defineAsset, type Easing, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'head', 'arm_l', 'arm_r', 'leg_l', 'leg_r'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

/** The hips: height and depth (the draft's joints, `pnpm rework hollow_stalker`). */
const HIP: [number, number] = [1.16, -0.03];
/** The body leans about its hips; the head turns about the neck, each arm at its shoulder, each leg at its hip. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, HIP[0], HIP[1]],
  head: [0.01, 1.65, 0.15],
  arm_l: [-0.19, 1.65, 0.15],
  arm_r: [0.18, 1.64, 0.15],
  leg_l: [-0.13, HIP[0], HIP[1]],
  leg_r: [0.1, HIP[0], HIP[1]],
};

const rig = { nodes: NODES, pivots: PIVOTS, turned: ['head', 'arm_l', 'arm_r'] } as const;
/** Every clip sets the legs' scale (the crouch folds them), so that each is a whole pose. */
const clip = (frames: Frame[]) => {
  const [first = { t: 0 }, ...rest] = frames;
  const start: Frame = {
    ...first,
    own: {
      ...first.own,
      leg_l: { scale: 1, ...first.own?.leg_l },
      leg_r: { scale: 1, ...first.own?.leg_r },
    },
  };
  return poseClip<NodeName>(rig, [start, ...rest], ['leg_l', 'leg_r']);
};
const TAU = Math.PI * 2;

// ── Clips ────────────────────────────────────────────────────────────────────────────────────────────
/** A prowl: long low strides, the back rolling, the arms trailing against the legs, the head steady. */
const STALK_KEYS = 8;
const stalk: Frame[] = Array.from({ length: STALK_KEYS + 1 }, (_, i) => {
  const t = i / STALK_KEYS;
  const s = dsin(TAU * t);
  const c = dcos(TAU * t);
  return {
    t,
    body: { rotate: [0.05 * s, 0.12 + 0.04 * c, 0.05 * s], translate: [0, -0.04 * Math.abs(s), 0] },
    own: {
      head: { rotate: [-0.05 * s, -0.12, 0] },
      arm_l: { rotate: [0, 0.3 * s, 0] },
      arm_r: { rotate: [0, -0.3 * s, 0] },
      leg_l: { rotate: [0, -0.4 * s, 0], scale: 1 },
      leg_r: { rotate: [0, 0.4 * s, 0], scale: 1 },
    },
  };
});

/** How far the hips sink in the crouch; the legs fold by as much, so the feet stay on the ash. */
const SINK = 0.5;
const folded = (sink: number): Vec3 => [1, 1 - sink / HIP[0], 1];
/** Crouched deep: chest down, head up to the mark, arms flung out to the sides, legs folded. */
const crouched = (t: number, shiver = 0, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.25, shiver], translate: [0, -SINK, 0] },
  own: {
    head: { rotate: [0, -0.35, 0] },
    arm_l: { rotate: [0, -0.25, -0.9] },
    arm_r: { rotate: [0, -0.25, 0.9] },
    leg_l: { scale: folded(SINK) },
    leg_r: { scale: folded(SINK) },
  },
});
const leap_wind: Frame[] = [
  { t: 0 },
  crouched(0.3, 0, 'out-back'),
  crouched(0.55, 0.04),
  crouched(0.8, -0.04),
  crouched(1),
];

/** The spring: out of the crouch, stretched long at the top of an arc, arms reaching, and down again. */
const leap: Frame[] = [
  crouched(0),
  {
    t: 0.15,
    body: { rotate: [0, 0.75, 0], translate: [0, 0.35, 0] },
    own: {
      head: { rotate: [0, -0.5, 0] },
      arm_l: { rotate: [0, -1.4, -0.2] },
      arm_r: { rotate: [0, -1.4, 0.2] },
      leg_l: { rotate: [0, 0.5, 0], scale: 1 },
      leg_r: { rotate: [0, 0.6, 0], scale: 1 },
    },
  },
  {
    t: 0.45,
    body: { rotate: [0, 0.55, 0], translate: [0, 0.9, 0] },
    own: {
      head: { rotate: [0, -0.35, 0] },
      arm_l: { rotate: [0, -1.6, -0.3] },
      arm_r: { rotate: [0, -1.6, 0.3] },
      leg_l: { rotate: [0, -0.5, 0], scale: [1, 0.8, 1] },
      leg_r: { rotate: [0, -0.4, 0], scale: [1, 0.8, 1] },
    },
  },
  {
    t: 0.75,
    body: { rotate: [0, 0.6, 0], translate: [0, 0.15, 0] },
    own: {
      head: { rotate: [0, -0.3, 0] },
      arm_l: { rotate: [0, -0.4, -0.15] },
      arm_r: { rotate: [0, -0.4, 0.15] },
      leg_l: { rotate: [0, -0.3, 0], scale: 1 },
      leg_r: { rotate: [0, -0.3, 0], scale: 1 },
    },
  },
  crouched(0.85),
  { t: 1, ease: 'out-back' },
];

/** The bite: the mask snaps forward and down, one arm rakes across after it. */
const bite: Frame[] = [
  { t: 0 },
  {
    t: 0.2,
    body: { rotate: [0, -0.1, 0] },
    own: { head: { rotate: [0, -0.4, 0] }, arm_r: { rotate: [0, 0.5, 0.2] } },
  },
  {
    t: 0.4,
    body: { rotate: [0, 0.35, 0], translate: [0, -0.05, 0.12] },
    own: { head: { rotate: [0, 0.35, 0], translate: [0, 0, 0.1] }, arm_r: { rotate: [0.4, -1.1, -0.2] } },
  },
  { t: 1 },
];

/** A flinch: thrown back upright, the head up, the arms flung forward, and back to the hunch. */
const hurt: Frame[] = [
  { t: 0 },
  {
    t: 0.15,
    body: { rotate: [0.1, -0.3, 0.1], translate: [0, 0, -0.1] },
    own: {
      head: { rotate: [0, -0.35, 0] },
      arm_l: { rotate: [0, -0.4, 0] },
      arm_r: { rotate: [0, -0.3, 0] },
    },
  },
  { t: 1, ease: 'out-back' },
];

/** Down on its folded legs, pitching forward on its face, and crumbling into ash. */
const die: Frame[] = [
  { t: 0 },
  {
    t: 0.3,
    body: { rotate: [0, 0.5, 0.15], translate: [0, -0.35, 0] },
    own: {
      head: { rotate: [0, 0.3, 0] },
      arm_l: { rotate: [0, -0.5, 0] },
      arm_r: { rotate: [0, 0.4, 0] },
      leg_l: { scale: folded(0.35) },
      leg_r: { scale: folded(0.35) },
    },
  },
  {
    t: 0.6,
    body: { rotate: [0, 1.2, 0.2], translate: [0, -0.7, 0.2], scale: 0.75 },
    own: {
      head: { rotate: [0, 0.5, 0], scale: 0.75 },
      arm_l: { rotate: [0, -0.9, 0], scale: 0.75 },
      arm_r: { rotate: [0, -0.6, 0], scale: 0.75 },
      leg_l: { scale: [0.75, 0.3, 0.75] },
      leg_r: { scale: [0.75, 0.3, 0.75] },
    },
  },
  {
    t: 1,
    body: { rotate: [0, 1.4, 0.2], translate: [0, -0.9, 0.3], scale: 0.05 },
    own: {
      head: { scale: 0.05 },
      arm_l: { scale: 0.05 },
      arm_r: { scale: 0.05 },
      leg_l: { scale: 0.05 },
      leg_r: { scale: 0.05 },
    },
  },
];

export default defineAsset({
  id: 'hollow_stalker',
  category: 'enemy',
  size: [1.2, 2, 0.8],
  slots: ['hollow_flesh', 'glow_hollow'],
  nodes: PIVOTS,
  clips: {
    stalk: clip(stalk),
    leap_wind: clip(leap_wind),
    leap: clip(leap),
    bite: clip(bite),
    hurt: clip(hurt),
    die: clip(die),
  },
  import: {
    // Two drafts of one picture: this one rigged (the other, `hollow_stalker.static.glb`, has no skin, so its T-pose could
    // not be brought down to the contract's hunch).
    draft: 'characters/hollow_stalker-2.static.glb',
    skin: 'characters/hollow_stalker-2.glb',
    slot: 'hollow_flesh',
    glow: { slot: 'glow_hollow', hues: [250, 310] },
    node: 'body',
    // Out of the T-pose: the arms down to the ash, hunched forward above the hips, the head up to look ahead.
    pose: { LeftArm: [0, 0, -1.35], RightArm: [0, 0, 1.35], Spine1: [0.4, 0, 0], Neck: [-0.35, 0, 0] },
    // The draft's left (+x) is the contract's right.
    bones: {
      Hips: 'body',
      Neck: 'head',
      RightArm: 'arm_l',
      LeftArm: 'arm_r',
      RightUpLeg: 'leg_l',
      LeftUpLeg: 'leg_r',
    },
  },
});
