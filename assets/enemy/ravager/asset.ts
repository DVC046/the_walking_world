// The Ravager, imported (docs/game/compendium/hollow.md#ravager, ADR 0027, card M5.B5): the AI draft
// (`draft/characters/ravager.glb`, a lean hound with bone plates rigged by mesh2motion) made into
// `source/ravager.glb` by `pnpm rework ravager`. Rigid, as the crowd draws it: the body carries the hind legs and
// the tail, the head and neck turn about the neck, each foreleg (what it climbs with) at its shoulder. The draft's
// left (+x) is the contract's right. The warning reads from above (card M5.B11, reads.test.ts): before a charge it
// bows, chest and head to the ash and haunches high, its forelegs splayed wide, and paws the ash with one claw.
import { defineAsset, type Easing, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'head', 'claw_l', 'claw_r'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

/** The body leans and rears about its hips; the head turns about the neck, each forelimb at its shoulder. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, 0.6, -0.24],
  head: [0, 0.74, 0.5],
  claw_l: [-0.1, 0.65, 0.39],
  claw_r: [0.12, 0.65, 0.31],
};
const rig = { nodes: NODES, pivots: PIVOTS, turned: ['head', 'claw_l', 'claw_r'] } as const;
const clip = (frames: Frame[]) => poseClip<NodeName>(rig, frames);
const TAU = Math.PI * 2;

// ── Clips ────────────────────────────────────────────────────────────────────────────────────────────
/** A loping gallop: the forelimbs reach and pull a little out of step, the back rocks, the head steady. */
const gallop = (keys: number, stride: number, low: number) =>
  Array.from({ length: keys + 1 }, (_, i): Frame => {
    const t = i / keys;
    const s = dsin(TAU * t);
    const c = dcos(TAU * t);
    return {
      t,
      body: { rotate: [0, low + 0.08 * c, 0], translate: [0, -0.04 * Math.abs(s) + low * 0.6, 0] },
      own: {
        head: { rotate: [0, -0.08 * c - low * 0.5, 0] },
        claw_l: { rotate: [0, -stride * s, 0] },
        claw_r: { rotate: [0, -stride * dsin(TAU * t + 0.6), 0] },
      },
    };
  });
const run = gallop(8, 0.55, 0);

/**
 * Bowed for the charge (card M5.B11): the chest and head down to the ash, the haunches high, the forelegs thrown out
 * wide and forward so the outline grows across (it read as the run at 64 px when it only sank); `paw` lifts the right
 * claw forward (-1.5) or sets it down on the ash (-1), as a bull paws before it charges.
 */
const crouched = (t: number, paw: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.4, 0], translate: [0, -0.08, -0.12] },
  own: {
    head: { rotate: [0, 0.12, 0], translate: [0, 0, 0.14] },
    claw_l: { rotate: [0, -1.05, -0.6] },
    claw_r: { rotate: [0, paw, 0.6] },
  },
});
const charge_wind: Frame[] = [
  { t: 0 },
  crouched(0.25, -1, 'out-back'),
  crouched(0.45, -1.5),
  crouched(0.6, -1),
  crouched(0.8, -1.5),
  crouched(1, -1),
];

/** The charge: a straight run flat out, low and stretched, the head thrust forward. */
const charge = gallop(8, 0.8, 0.18);

/** A snap of the head forward and down, the shoulders following. */
const bite: Frame[] = [
  { t: 0 },
  { t: 0.2, body: { rotate: [0, -0.08, 0] }, own: { head: { rotate: [0, -0.35, 0] } } },
  {
    t: 0.4,
    body: { rotate: [0, 0.12, 0], translate: [0, 0, 0.08] },
    own: { head: { rotate: [0, 0.35, 0], translate: [0, 0, 0.12] } },
  },
  { t: 1 },
];

/** Reared up against a leg, the claws hooked over it in turn. */
const reared = (t: number, reach: number): Frame => ({
  t,
  body: { rotate: [0, -0.85, 0], translate: [0, 0.05, 0.1] },
  own: {
    head: { rotate: [0, 0.45, 0] },
    claw_l: { rotate: [0, -0.9 - reach, 0] },
    claw_r: { rotate: [0, -0.9 + reach, 0] },
  },
});
const climb: Frame[] = [reared(0, 0), reared(0.25, 0.35), reared(0.5, 0), reared(0.75, -0.35), reared(1, 0)];

/** A flinch: knocked back on its haunches, the head thrown up. */
const hurt: Frame[] = [
  { t: 0 },
  {
    t: 0.15,
    body: { rotate: [0.1, -0.2, 0.08], translate: [0, 0, -0.08] },
    own: {
      head: { rotate: [0, -0.35, 0] },
      claw_l: { rotate: [0, -0.3, 0] },
      claw_r: { rotate: [0, -0.2, 0] },
    },
  },
  { t: 1, ease: 'out-back' },
];

/** Collapsing on its side and crumbling into ash. */
const die: Frame[] = [
  { t: 0 },
  {
    t: 0.25,
    body: { rotate: [0, 0.15, 0.3], translate: [0, -0.2, 0] },
    own: { head: { rotate: [0, 0.4, 0] }, claw_l: { rotate: [0, -0.6, 0] }, claw_r: { rotate: [0, 0.3, 0] } },
  },
  {
    t: 0.55,
    body: { rotate: [0, 0.1, 1.1], translate: [0, -0.45, 0], scale: 0.75 },
    own: { head: { rotate: [0, 0.6, 0], scale: 0.75 }, claw_l: { scale: 0.75 }, claw_r: { scale: 0.75 } },
  },
  {
    t: 1,
    body: { rotate: [0, 0.1, 1.3], translate: [0, -0.68, 0.2], scale: 0.05 },
    own: { head: { scale: 0.05 }, claw_l: { scale: 0.05 }, claw_r: { scale: 0.05 } },
  },
];

export default defineAsset({
  id: 'ravager',
  category: 'enemy',
  size: [0.5, 1, 1.6],
  slots: ['hollow_flesh', 'glow_eye'],
  nodes: PIVOTS,
  clips: {
    run: clip(run),
    charge_wind: clip(charge_wind),
    charge: clip(charge),
    bite: clip(bite),
    climb: clip(climb),
    hurt: clip(hurt),
    die: clip(die),
  },
  import: {
    slot: 'hollow_flesh',
    glow: { slot: 'glow_eye', hues: [255, 310] },
    node: 'body',
    // The draft's left (+x) is the contract's right.
    bones: {
      hips: 'body',
      spine_5: 'head',
      front_leg_shoulder_r: 'claw_l',
      front_leg_shoulder_l: 'claw_r',
    },
  },
});
