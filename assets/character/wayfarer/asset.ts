// The Wayfarer, simple (docs/game/compendium/wayfarer.md#the-wayfarer, card M0.B5): the "Now" of its
// entry. A small hooded pilgrim 1.7 m tall: a tapered robe of cloth with a pointed hood, a face and two
// bright eyes under it, a leather belt and satchel, short box limbs with bracers and boots, a cloak panel
// hanging behind on its own node, and the Resonator, a bright disc in a metal rim, on the chest. Left is
// −x, as the colossus's. The clips are whole key poses on the shared rig (assets/lib/pose.ts): the body
// carries and turns the head, the arms, the cloak and the Resonator; the legs follow it where a clip says.
import {
  box,
  cone,
  cylinder,
  defineAsset,
  type Easing,
  lathe,
  type MaterialSlot,
  type PolyMesh,
  type Vec3,
} from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'head', 'arm_l', 'arm_r', 'leg_l', 'leg_r', 'cloak', 'resonator'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

/** The joints: the body turns about the hips, the head about the neck, the limbs about shoulder and hip. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, 0.8, 0],
  head: [0, 1.36, 0],
  arm_l: [-0.23, 1.3, 0],
  arm_r: [0.23, 1.3, 0],
  leg_l: [-0.09, 0.78, 0],
  leg_r: [0.09, 0.78, 0],
  cloak: [0, 1.34, -0.2],
  resonator: [0, 1.12, 0.17],
};
/** Hip to sole: how far a leg's swing lifts its foot. */
const LEG = 0.78;
/** The right hand at rest, where the blade's grip sits (the arm hangs straight down to it). */
const HAND_R: Vec3 = [0.23, 0.77, 0];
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
  size: [0.8, 1.7, 0.8],
  slots: ['cloth', 'leather', 'skin', 'metal', 'glow_resonator'],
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
  build({ m }) {
    const on = (node: NodeName) => (poly: PolyMesh, slot: MaterialSlot) => m.part(poly, { slot, node });
    const body = on('body');
    const head = on('head');

    // The robe: six-sided, flared over the thighs, narrow at the waist, broad at the shoulders.
    body(
      lathe(
        [
          [0.2, 0.6],
          [0.165, 0.84],
          [0.15, 1.04],
          [0.19, 1.28],
          [0.09, 1.38],
        ],
        { segments: 6 },
      ),
      'cloth',
    );
    // The belt and its buckle, a satchel on the left of it.
    body(cylinder(0.172, 0.168, 0.07, 6).translate([0, 0.86, 0]), 'leather');
    body(box([0.05, 0.05, 0.02]).translate([0, 0.895, 0.172]), 'metal');
    body(box([0.1, 0.1, 0.06]).translate([-0.11, 0.78, 0.15]), 'leather');

    // The hood, pointed and tipped back; the face and two eyes under its brim.
    head(cone(0.165, 0.36, 6).rotate(0, -0.3).translate([0, 1.35, -0.02]), 'cloth');
    head(box([0.14, 0.11, 0.06]).translate([0, 1.46, 0.105]), 'skin');
    head(box([0.032, 0.022, 0.02]).translate([0.035, 1.475, 0.14]).symmetric('x'), 'glow_resonator');

    for (const side of [-1, 1] as const) {
      const [x] = PIVOTS[side < 0 ? 'arm_l' : 'arm_r'];
      const arm = on(side < 0 ? 'arm_l' : 'arm_r');
      const leg = on(side < 0 ? 'leg_l' : 'leg_r');
      // The arm: a sleeve from the shoulder, a bracer, a small hand.
      arm(box([0.09, 0.44, 0.1]).translate([x, 1.08, 0]), 'cloth');
      arm(box([0.1, 0.12, 0.11]).translate([x, 0.86, 0]), 'leather');
      arm(box([0.075, 0.09, 0.085]).translate([x, HAND_R[1], 0]), 'skin');
      // The leg: cloth to the shin, a boot.
      const lx = PIVOTS[side < 0 ? 'leg_l' : 'leg_r'][0];
      leg(box([0.11, 0.6, 0.13]).translate([lx, 0.48, 0]), 'cloth');
      leg(box([0.13, 0.2, 0.21]).translate([lx, 0.1, 0.03]), 'leather');
    }

    // The cloak's back panel, hanging from the shoulders and widening to the hem.
    on('cloak')(
      box([0.34, 0.98, 0.03])
        .map(([px, py, pz]) => [px * (1 + (0.49 - py) * 0.5), py, pz])
        .translate([0, PIVOTS.cloak[1] - 0.49, PIVOTS.cloak[2]]),
      'cloth',
    );

    // The Resonator: a metal rim and the bright disc in it, facing ahead.
    const resonator = on('resonator');
    const [, ry, rz] = PIVOTS.resonator;
    resonator(
      cylinder(0.095, 0.095, 0.02, 8)
        .rotate(0, Math.PI / 2)
        .translate([0, ry, rz - 0.015]),
      'metal',
    );
    resonator(
      cylinder(0.07, 0.06, 0.03, 8)
        .rotate(0, Math.PI / 2)
        .translate([0, ry, rz - 0.01]),
      'glow_resonator',
    );
  },
});
