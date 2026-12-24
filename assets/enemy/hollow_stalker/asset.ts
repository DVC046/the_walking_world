// The Hollow Stalker, simple (docs/game/compendium/hollow.md#hollow-stalker, card M2.B2): the "Now" of its
// entry, the elite that hunts outside the Wake. A tall lean biped of boxes 2 m high, hunched forward from
// the hips: digitigrade legs (knee forward, heel high), a narrow torso under broad shoulders, a
// `glow_hollow` ridge down the spine, a `hollow_shell` mask with two glowing eyes and swept-back horns,
// and long arms hanging to the ash with three blade fingers each. Every part rides `body` except the
// legs, on nodes of their own at the hips so that they can step and fold: they follow the body's shift,
// not its lean. The warning reads from above: before its leap it folds its legs and crouches deep, chest
// down, head up, arms swept back (`leap_wind`), then springs in an arc (`leap`).
import { box, cone, defineAsset, type Easing, type PolyMesh, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'head', 'arm_l', 'arm_r', 'leg_l', 'leg_r'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

const HIP: [number, number] = [0.95, -0.05];
/** The body leans about its hips; the head turns about the neck, each arm at its shoulder, each leg at its hip. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, HIP[0], HIP[1]],
  head: [0, 1.6, 0.22],
  arm_l: [-0.27, 1.5, 0.2],
  arm_r: [0.27, 1.5, 0.2],
  leg_l: [-0.14, HIP[0], HIP[1]],
  leg_r: [0.14, HIP[0], HIP[1]],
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

// ── The model ────────────────────────────────────────────────────────────────────────────────────────
/** A box from `a` to `b` (its long axis), `w` wide and `h` thick, turned only by pitch (no roll). */
function limb(a: Vec3, b: Vec3, w: number, h: number): PolyMesh {
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const len = Math.hypot(dy, dz);
  const pitch = Math.atan2(dz, dy);
  return box([w, len, h])
    .translate([0, len / 2, 0])
    .rotate(0, pitch)
    .translate(a);
}
/** A blade or horn: a four-sided spike from `at`, pitched from +Y by `pitch`. */
const spike = (r: number, length: number, pitch: number, at: Vec3, yaw = 0) =>
  cone(r, length, 4)
    .rotate(Math.PI / 4)
    .rotate(yaw, pitch)
    .translate(at);

type Slot = 'hollow_flesh' | 'hollow_shell' | 'glow_hollow' | 'glow_eye';

export default defineAsset({
  id: 'hollow_stalker',
  category: 'enemy',
  size: [1.2, 2, 1.2],
  slots: ['hollow_flesh', 'hollow_shell', 'glow_hollow', 'glow_eye'],
  nodes: PIVOTS,
  clips: {
    stalk: clip(stalk),
    leap_wind: clip(leap_wind),
    leap: clip(leap),
    bite: clip(bite),
    hurt: clip(hurt),
    die: clip(die),
  },
  build({ m }) {
    const on =
      (node: NodeName) =>
      (poly: PolyMesh, slot: Slot = 'hollow_flesh') =>
        m.part(poly, { slot, node });
    const body = on('body');
    const head = on('head');

    // The pelvis; the torso leaning forward from it; the broad shoulders over it.
    body(box([0.32, 0.2, 0.24]).translate(PIVOTS.body));
    body(limb([0, 0.95, -0.07], [0, 1.5, 0.16], 0.28, 0.22));
    body(limb([0, 1.28, 0.02], [0, 1.6, 0.24], 0.5, 0.26));
    // The ridge of light down the spine, proud of the back.
    body(limb([0, 1.0, -0.2], [0, 1.58, 0.05], 0.08, 0.12), 'glow_hollow');
    // The shoulder spurs.
    body(spike(0.05, 0.22, -0.5, [-0.25, 1.6, 0.14]).symmetric('x'), 'hollow_shell');

    // The head: a long skull, the bone mask over the face, the eyes in it, the horns swept back.
    const [, hy, hz] = PIVOTS.head;
    head(box([0.2, 0.22, 0.3]).translate([0, hy + 0.1, hz + 0.1]));
    head(
      box([0.26, 0.3, 0.1])
        .rotate(0, 0.25)
        .translate([0, hy + 0.08, hz + 0.25]),
      'hollow_shell',
    );
    head(
      box([0.06, 0.04, 0.04])
        .translate([0.065, hy + 0.13, hz + 0.31])
        .symmetric('x'),
      'glow_eye',
    );
    head(spike(0.045, 0.26, -0.8, [-0.08, hy + 0.2, hz + 0.08], -0.25).symmetric('x'), 'hollow_shell');

    // The arms: an upper arm forward to the elbow, a long forearm down to the wrist, three blade fingers.
    for (const node of ['arm_l', 'arm_r'] as const) {
      const arm = on(node);
      const [x, y, z] = PIVOTS[node];
      arm(limb([x, y, z], [x, 1.0, z + 0.14], 0.12, 0.13));
      arm(limb([x, 1.0, z + 0.14], [x, 0.42, z + 0.18], 0.09, 0.1));
      for (const dx of [-0.035, 0, 0.035])
        arm(spike(0.022, 0.34, Math.PI - 0.3, [x + dx, 0.44, z + 0.18]), 'hollow_shell');
    }

    // The legs: a thigh forward to the knee, a shin back to the high heel, a long foot flat on the ash.
    for (const node of ['leg_l', 'leg_r'] as const) {
      const leg = on(node);
      const [x] = PIVOTS[node];
      leg(limb([x, HIP[0], HIP[1]], [x, 0.55, 0.12], 0.13, 0.16));
      leg(limb([x, 0.55, 0.12], [x, 0.1, -0.12], 0.09, 0.1));
      leg(box([0.1, 0.06, 0.26]).translate([x, 0.03, -0.02]));
    }
  },
});
