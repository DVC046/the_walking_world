// The Ashen Maw, imported (docs/game/compendium/hollow.md#ashen-maw, ADR 0027, card M5.B7): the AI draft
// (`draft/characters/ashen_maw.glb`, a hunched beast of ash and fused bone on tower-thick forelegs, rigged by
// mesh2motion on its fox skeleton) made into `source/ashen_maw.glb` by `pnpm rework ashen_maw`. Smooth, as the
// colossus is: the body (hips, hind legs, tail) leans about the hips, the head and the jaw turn on their bones, each
// foreleg at its shoulder. Its violet blisters glow; the two on its shoulders are the weak points, each on its own node
// (only the glowing triangles: the flesh round them stays on its bone) so the game lights and swells them, riding their
// forelegs. The warnings read from above in black and white (reads.test.ts): before a maul it rears and lifts both
// forelegs high (`maul_wind`), before the ring it half rears and spreads them wide (`ring_wind`); staggered its
// forelegs buckle, its chest drops and the blisters swell open (`stagger`).
import { defineAsset, type Easing, rotate, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { type Change, poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'head', 'jaw', 'arm_l', 'arm_r', 'weak_l', 'weak_r'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

/**
 * Where `pnpm rework ashen_maw` puts the draft's bones, fitted: the body leans about its hips, the head turns at the
 * skull's root, the jaw at its hinge, each foreleg at its shoulder (the draft's left, +x, is the contract's right),
 * each blister about its middle.
 */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, 2.24, -0.94],
  head: [0, 3.4, 3.18],
  jaw: [0, 3.0, 3.2],
  arm_l: [-2.22, 2.44, 1.74],
  arm_r: [1.7, 2.44, 1.73],
  weak_l: [-1.75, 3.4, 2.2],
  weak_r: [1.1, 3.6, 1.8],
};

/** The body carries every other node and turns them with it (pose.ts). */
const rig = { nodes: NODES, pivots: PIVOTS, turned: NODES.filter((n) => n !== 'body') } as const;
const TAU = Math.PI * 2;

/**
 * The blisters sit on the shoulders, whose flesh the forelegs carry: each rides its foreleg, turned as it is and
 * moved where the leg's turn about its shoulder takes it, then swells by its own scale.
 */
const RIDES = [
  ['weak_l', 'arm_l'],
  ['weak_r', 'arm_r'],
] as const;
const ride = (frame: Frame): Frame => {
  const own = { ...frame.own };
  const lean = frame.body?.rotate ?? [0, 0, 0];
  for (const [blister, arm] of RIDES) {
    const turn = own[arm]?.rotate;
    if (!turn) continue;
    const from = PIVOTS[blister].map((v, k) => v - (PIVOTS[arm][k] as number)) as Vec3;
    const to = rotate(from, ...turn);
    const moved = rotate([to[0] - from[0], to[1] - from[1], to[2] - from[2]], ...lean);
    own[blister] = { ...own[blister], rotate: turn, translate: moved };
  }
  return { ...frame, own };
};
const clip = (frames: Frame[]) => poseClip<NodeName>(rig, frames.map(ride));

/** Both forelegs turned alike, mirrored across the body: [yaw, pitch, roll] for the left, the right mirrors. */
const arms = (turn: Vec3, extra: Change = {}): Pick<Record<NodeName, Change>, 'arm_l' | 'arm_r'> => ({
  arm_l: { ...extra, rotate: turn },
  arm_r: { ...extra, rotate: [-turn[0], turn[1], -turn[2]] },
});
const weak = (scale: number) => ({ weak_l: { scale }, weak_r: { scale } });

// ── Clips ────────────────────────────────────────────────────────────────────────────────────────────
// A pitch below 0 lifts the nose (the body, the head) or swings a foreleg forward and up; the jaw opens above 0.

/** A lumbering prowl: the forelegs reach in turn, the mass rolls over the side that bears, the head low. */
const WALK_KEYS = 8;
const walk: Frame[] = Array.from({ length: WALK_KEYS + 1 }, (_, i) => {
  const t = i / WALK_KEYS;
  const s = dsin(TAU * t);
  const c = dcos(TAU * t);
  return {
    t,
    body: { rotate: [0.04 * s, 0.03 * c, 0.04 * s], translate: [0, -0.08 * Math.abs(c), 0] },
    own: {
      head: { rotate: [-0.06 * s, 0.05, 0] },
      jaw: { rotate: [0, 0.04 + 0.04 * Math.abs(s), 0] },
      arm_l: { rotate: [0, -0.3 * s, 0] },
      arm_r: { rotate: [0, 0.3 * s, 0] },
      ...weak(1 + 0.05 * Math.abs(s)),
    },
  };
});

/** Reared on its hind legs, both forelegs high before it, the jaw hanging: held over the warning. */
const raised = (t: number, lift: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, -0.45 * lift, 0], translate: [0, -0.08 * lift, -0.3 * lift] },
  own: {
    head: { rotate: [0, -0.3 * lift, 0] },
    jaw: { rotate: [0, 0.5 * lift, 0] },
    ...arms([0, -0.95 * lift, 0.12 * lift]),
  },
});
const maul_wind: Frame[] = [{ t: 0 }, raised(0.4, 0.85, 'out-back'), raised(0.75, 0.95), raised(1, 1)];

/** The maul: both fists slammed into the ground before it, the chest thrown down after them. */
const slammed = (t: number): Frame => ({
  t,
  body: { rotate: [0, 0.16, 0], translate: [0, -0.2, 0.4] },
  own: { head: { rotate: [0, 0.15, 0] }, jaw: { rotate: [0, 0.15, 0] }, ...arms([0, -0.45, 0.05]) },
});
const maul: Frame[] = [raised(0, 1), { ...slammed(0.15), ease: 'bounce' }, slammed(0.55), { t: 1 }];

/** Half reared, the forelegs spread wide, the jaw agape, the blisters swelling: held over the ring's warning. */
const reared = (t: number, lift: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, -0.28 * lift, 0], translate: [0, 0.15 * lift, -0.15 * lift] },
  own: {
    head: { rotate: [0, -0.3 * lift, 0] },
    jaw: { rotate: [0, 0.5 * lift, 0] },
    ...arms([0, -0.45 * lift, -0.75 * lift]),
    ...weak(1 + 0.35 * lift),
  },
});
const ring_wind: Frame[] = [{ t: 0 }, reared(0.4, 0.8, 'out-back'), reared(0.75, 0.95), reared(1, 1)];

/** The ring: it drops, both forelegs slam down at its sides, the ground breaks around it. */
const dropped = (t: number): Frame => ({
  t,
  body: { rotate: [0, 0.12, 0], translate: [0, -0.2, 0] },
  own: { jaw: { rotate: [0, 0.15, 0] }, ...arms([0, -0.1, -0.35]), ...weak(1.1) },
});
const ring: Frame[] = [reared(0, 1), { ...dropped(0.15), ease: 'bounce' }, dropped(0.55), { t: 1 }];

/** A roar to the sky as a phase turns: the head thrown up, the jaw wide, the forelegs braced, the blisters pulsing. */
const roaring = (t: number, pulse: number): Frame => ({
  t,
  body: { rotate: [0, -0.18, 0], translate: [0, 0.1, 0] },
  own: {
    head: { rotate: [0, -0.45, 0] },
    jaw: { rotate: [0, 0.6, 0] },
    ...arms([0, -0.2, -0.3]),
    ...weak(1.2 + 0.15 * pulse),
  },
});
const roar: Frame[] = [
  { t: 0 },
  { ...roaring(0.2, 0), ease: 'out-back' },
  roaring(0.4, 1),
  roaring(0.6, 0),
  roaring(0.8, 1),
  { t: 1 },
];

/** Its forelegs buckled under it, the chest on the ash, the head hanging and the blisters burst open. */
const kneeling = (t: number, open: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.22, 0.06], translate: [0, -0.35, 0.1] },
  own: {
    head: { rotate: [0.1, 0.3, 0] },
    jaw: { rotate: [0, 0.35, 0] },
    ...arms([0, 0.3, 0.1]),
    ...weak(open),
  },
});
const stagger: Frame[] = [
  { t: 0 },
  { ...kneeling(0.2, 1.5), ease: 'out-back' },
  kneeling(0.5, 1.75),
  kneeling(0.8, 1.6),
  kneeling(1, 1.75),
];

/** A flinch: the mass rocks back, the head jerks up. */
const hurt: Frame[] = [
  { t: 0 },
  {
    t: 0.15,
    body: { rotate: [0.05, -0.12, 0.04], translate: [0, 0, -0.1] },
    own: { head: { rotate: [0, -0.2, 0] }, jaw: { rotate: [0, 0.25, 0] }, ...arms([0, -0.15, -0.1]) },
  },
  { t: 1, ease: 'out-back' },
];

/**
 * Its forelegs give, it slumps onto its chest and rolls onto its side, the jaw slack and the blisters spent; the client
 * crumbles and sinks it (BossActor.tsx). Nothing scales but the blisters: a smooth body's joints would tear.
 */
const slumped = (t: number, roll: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.22, roll], translate: [0, -0.35 - roll, 0.2] },
  own: {
    head: { rotate: [0, 0.3, 0] },
    jaw: { rotate: [0, 0.45, 0] },
    ...arms([0, 0.3, -0.3 * roll]),
    ...weak(1.4 - 2.4 * roll),
  },
});
const die: Frame[] = [
  { t: 0 },
  {
    t: 0.3,
    body: { rotate: [0, 0.2, 0.05], translate: [0, -0.3, 0] },
    own: { head: { rotate: [0, -0.3, 0] }, jaw: { rotate: [0, 0.6, 0] }, ...arms([0, 0.3, 0]), ...weak(1.4) },
  },
  slumped(0.6, 0.25),
  slumped(1, 0.45, 'bounce'),
];

export default defineAsset({
  id: 'ashen_maw',
  category: 'boss',
  size: [7, 5, 8],
  slots: ['hollow_flesh', 'glow_hollow'],
  nodes: PIVOTS,
  clips: {
    walk: clip(walk),
    maul_wind: clip(maul_wind),
    maul: clip(maul),
    ring_wind: clip(ring_wind),
    ring: clip(ring),
    roar: clip(roar),
    stagger: clip(stagger),
    hurt: clip(hurt),
    die: clip(die),
  },
  import: {
    slot: 'hollow_flesh',
    glow: { slot: 'glow_hollow', hues: [250, 310] },
    node: 'body',
    texture: 2048,
    // The draft's left (+x) is the contract's right: map by place. The regions box the shoulders' blisters.
    smooth: true,
    regions: {
      weak_l: { min: [-2.8, 2.6, 1.2], max: [-0.9, 4.3, 2.8], glow: true },
      weak_r: { min: [0.6, 2.6, 1.2], max: [2.5, 4.3, 2.8], glow: true },
    },
    bones: {
      hips: 'body',
      spine_5: 'head',
      mouth: 'jaw',
      front_leg_shoulder_l: 'arm_r',
      front_leg_shoulder_r: 'arm_l',
    },
  },
});
