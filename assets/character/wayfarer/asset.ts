// The Wayfarer, imported (docs/game/compendium/wayfarer.md#the-wayfarer, ADR 0027, card M5.B5): the AI draft
// (`draft/characters/wayfarer.glb`, rigged by mesh2motion in a T-pose) made into `source/wayfarer.glb` by
// `pnpm rework wayfarer`: its arms posed down, its bones onto the contract's nodes with their weights kept (`smooth`:
// the game bends it at its joints), the cloak's back panel blended onto its node down from the shoulders, the
// Resonator on its own. Left is −x, as the colossus's (the draft's own left is +x). The pivots and the hand are the
// draft's joints as `pnpm rework` prints them. The clips are whole key poses on the shared rig (assets/lib/pose.ts):
// the body carries and turns the head, the arms, the cloak and the Resonator; the legs follow it where a clip says.
import { defineAsset, type Easing, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'head', 'arm_l', 'arm_r', 'leg_l', 'leg_r', 'cloak', 'resonator'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

/** The joints: the body turns about the hips, the head about the neck, the limbs about shoulder and hip. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0.03, 0.8, 0.02],
  head: [0.03, 1.27, 0.06],
  arm_l: [-0.11, 1.32, 0.05],
  arm_r: [0.155, 1.3, 0],
  leg_l: [-0.19, 0.81, -0.045],
  leg_r: [0.19, 0.81, -0.02],
  cloak: [0.03, 1.3, -0.15],
  resonator: [0.03, 1.15, 0.18],
};
/** Hip to sole: how far a leg's swing lifts its foot. */
const LEG = 0.8;
/** The right hand at rest, where the blade's grip sits (the arm hangs straight down to it). */
const HAND_R: Vec3 = [0.21, 0.874, 0.067];
/** The blade held forward and a little down from the hand. */
const BLADE_DIR: Vec3 = [0, -0.35, 1];

const rig = {
  nodes: NODES,
  pivots: PIVOTS,
  turned: ['head', 'arm_l', 'arm_r', 'cloak', 'resonator'],
} as const;
const clip = (frames: Frame[], follow: NodeName[] = []) => poseClip<NodeName>(rig, frames, follow);
const LEGS: NodeName[] = ['leg_l', 'leg_r'];
const TAU = Math.PI * 2;

/** A leg's turn and the drop of the hips that keeps the lower foot on the floor. */
const drop = (swing: number) => -LEG * (1 - dcos(swing));

// ── Clips ────────────────────────────────────────────────────────────────────────────────────────────
/** Breathing: the chest rises, the Resonator swells, the cloak stirs. */
const idle: Frame[] = [
  { t: 0 },
  {
    t: 0.5,
    body: { translate: [0, 0.012, 0] },
    own: { head: { rotate: [0, -0.04, 0] }, resonator: { scale: 1.08 }, cloak: { rotate: [0, 0.05, 0] } },
  },
  { t: 1 },
];

/** A quick light jog: legs and arms swinging opposite, leaning in, the cloak's panel streaming and flapping. */
const RUN_KEYS = 8;
const run: Frame[] = Array.from({ length: RUN_KEYS + 1 }, (_, i) => {
  const t = i / RUN_KEYS;
  const s = dsin(TAU * t);
  const swing = 0.55 * s;
  return {
    t,
    body: { rotate: [0, 0.16, 0], translate: [0, drop(swing), 0] },
    own: {
      head: { rotate: [0, -0.1, 0] },
      leg_l: { rotate: [0, swing, 0] },
      leg_r: { rotate: [0, -swing, 0] },
      arm_l: { rotate: [0, -0.6 * s, -0.08] },
      arm_r: { rotate: [0, 0.6 * s, 0.08] },
      cloak: { rotate: [0, 0.45 + 0.12 * dsin(2 * TAU * t), 0] },
    },
  };
});

/** A sideways swing of the right arm: raised out to the right, then swept across the front. */
const attack: Frame[] = [
  { t: 0 },
  {
    t: 0.3,
    body: { rotate: [0.3, 0, 0] },
    own: {
      arm_r: { rotate: [1.1, -1.35, 0] },
      arm_l: { rotate: [0, 0.3, -0.2] },
      cloak: { rotate: [0, 0.1, 0] },
    },
  },
  {
    t: 0.5,
    ease: 'out-back',
    body: { rotate: [-0.35, 0.05, 0] },
    own: {
      arm_r: { rotate: [-0.9, -1.3, 0] },
      arm_l: { rotate: [0, -0.2, -0.3] },
      cloak: { rotate: [0, 0.2, 0] },
    },
  },
  {
    t: 0.7,
    body: { rotate: [-0.3, 0.04, 0] },
    own: {
      arm_r: { rotate: [-1, -1.1, 0] },
      arm_l: { rotate: [0, -0.15, -0.25] },
      cloak: { rotate: [0, 0.15, 0] },
    },
  },
  { t: 1 },
];

/** A lean forward, legs spread in the stride, the arms back, the cloak streaming behind. */
const lunge: Frame = {
  t: 0.15,
  body: { rotate: [0, 0.5, 0], translate: [0, drop(0.55), 0] },
  own: {
    head: { rotate: [0, -0.35, 0] },
    leg_l: { rotate: [0, -0.55, 0] },
    leg_r: { rotate: [0, 0.55, 0] },
    arm_l: { rotate: [0, 0.9, -0.15] },
    arm_r: { rotate: [0, 0.9, 0.15] },
    cloak: { rotate: [0, 0.75, 0] },
  },
};
const dash: Frame[] = [{ t: 0 }, lunge, { ...lunge, t: 0.75 }, { t: 1 }];

/** Gathering in, then arms flung out and the chest open as the Resonator flares. */
const flung = (t: number, flare: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, -0.12, 0] },
  own: {
    head: { rotate: [0, -0.15, 0] },
    arm_l: { rotate: [0, -0.2, -1.35] },
    arm_r: { rotate: [0, -0.2, 1.35] },
    resonator: { scale: flare },
    cloak: { rotate: [0, 0.35, 0] },
  },
});
const burst: Frame[] = [
  { t: 0 },
  {
    t: 0.25,
    body: { rotate: [0, 0.15, 0], translate: [0, drop(0.3), 0] },
    own: {
      head: { rotate: [0, 0.1, 0] },
      leg_l: { rotate: [0, -0.3, 0] },
      leg_r: { rotate: [0, 0.3, 0] },
      arm_l: { rotate: [0, -0.5, 0.45] },
      arm_r: { rotate: [0, -0.5, -0.45] },
      resonator: { scale: 0.9 },
    },
  },
  flung(0.4, 1.7, 'out-back'),
  flung(0.7, 1.35),
  { t: 1 },
];

/** The right arm points ahead, the Resonator beaming; the left drawn back. */
const pointing = (t: number, beam: number): Frame => ({
  t,
  body: { rotate: [-0.2, -0.05, 0] },
  own: {
    head: { rotate: [0.15, 0, 0] },
    arm_r: { rotate: [0.2, -1.5, 0] },
    arm_l: { rotate: [0, 0.4, -0.15] },
    resonator: { scale: beam },
  },
});
const mark: Frame[] = [{ t: 0 }, pointing(0.25, 1.45), pointing(0.75, 1.3), { t: 1 }];

/** Bending to a shrine or a door: one foot forward, both hands reaching, the head down. */
const reaching = (t: number): Frame => ({
  t,
  body: { rotate: [0, 0.4, 0], translate: [0, drop(0.5), 0] },
  own: {
    head: { rotate: [0, 0.2, 0] },
    leg_l: { rotate: [0, -0.5, 0] },
    leg_r: { rotate: [0, 0.5, 0] },
    arm_l: { rotate: [0, -0.9, 0.1] },
    arm_r: { rotate: [0, -0.9, -0.1] },
    resonator: { scale: 1.2 },
  },
});
const interact: Frame[] = [{ t: 0 }, reaching(0.3), reaching(0.7), { t: 1 }];

/** A flinch: thrown back, the head jerked up, the arms flung a little out. */
const hurt: Frame[] = [
  { t: 0 },
  {
    t: 0.15,
    body: { rotate: [0.1, -0.25, 0], translate: [0, 0, -0.06] },
    own: {
      head: { rotate: [0, -0.25, 0] },
      arm_l: { rotate: [0, -0.3, -0.4] },
      arm_r: { rotate: [0, -0.3, 0.4] },
      cloak: { rotate: [0, -0.2, 0] },
    },
  },
  { t: 1, ease: 'out-back' },
];

/** On one knee: the left foot forward, the right knee down behind, slumped, the Resonator low. */
const kneeling = (t: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.35, 0], translate: [0, drop(1), 0] },
  own: {
    head: { rotate: [0, 0.45, 0] },
    leg_l: { rotate: [0, -1, 0] },
    leg_r: { rotate: [0, 1, 0] },
    arm_l: { rotate: [0, -0.2, -0.1] },
    arm_r: { rotate: [0, -0.2, 0.1] },
    resonator: { scale: 0.6 },
    cloak: { rotate: [0, -0.3, 0] },
  },
});
/** Falls to one knee and stays there. */
const fall: Frame[] = [{ t: 0 }, kneeling(0.4), kneeling(1)];
/** Up from the knee, pushing off. */
const rise: Frame[] = [kneeling(0), kneeling(0.3), { t: 1, ease: 'out-back' }];

// ── The model ────────────────────────────────────────────────────────────────────────────────────────
const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const BLADE = unit(BLADE_DIR);
/** The grip's middle sits in the hand: the socket (the pommel) is that far behind it. */
const GRIP_MIDDLE = 0.1;

export default defineAsset({
  id: 'wayfarer',
  category: 'character',
  size: [0.95, 1.7, 0.8],
  slots: ['cloth', 'glow_resonator'],
  nodes: PIVOTS,
  sockets: {
    hand_r: {
      at: [HAND_R[0], HAND_R[1] - GRIP_MIDDLE * BLADE[1], HAND_R[2] - GRIP_MIDDLE * BLADE[2]],
      dir: BLADE_DIR,
      node: 'arm_r',
      room: [0.2, 1.2, 0.1],
    },
    back: { at: [0, 1.15, -0.24], dir: [0, 1, 0], room: [0.35, 0.5, 0.15] },
    chest: { at: [0, 1.26, 0.19], dir: [0, 0, 1], room: [0.15, 0.08, 0.15] },
  },
  clips: {
    idle: clip(idle),
    run: clip(run, LEGS),
    attack: clip(attack),
    dash: clip(dash, LEGS),
    burst: clip(burst, LEGS),
    mark: clip(mark),
    interact: clip(interact, LEGS),
    hurt: clip(hurt),
    fall: clip(fall, LEGS),
    rise: clip(rise, LEGS),
  },
  import: {
    draft: 'characters/wayfarer.glb',
    slot: 'cloth',
    glow: { slot: 'glow_resonator', hues: [150, 215] },
    node: 'body',
    smooth: true,
    regions: {
      resonator: { min: [-0.08, 1.05, 0.12], max: [0.14, 1.28, 0.4] },
      cloak: { min: [-0.6, -0.1, -0.6], max: [0.6, 1.25, -0.12], fade: 0.25 },
    },
    // The draft is rigged in a T-pose: the arms come down to the sides. Its left (+x) is the contract's right.
    pose: { upperarm_l: [0, 0, -1.35], upperarm_r: [0, 0, 1.35] },
    bones: {
      pelvis: 'body',
      neck_01: 'head',
      upperarm_r: 'arm_l',
      hand_r: 'arm_l',
      upperarm_l: 'arm_r',
      hand_l: 'arm_r',
      thigh_r: 'leg_l',
      thigh_l: 'leg_r',
    },
  },
});
