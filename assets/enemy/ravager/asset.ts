// The Ravager, simple (docs/game/compendium/hollow.md#ravager, card M1.B1): the "Now" of its entry. A
// hunched wolf of boxes 1.6 m long, high at the shoulders and low at the hips: a deep chest, lean
// hindquarters on two bent hind legs, a tail, three `hollow_shell` plates along its spine, a long head
// with a jaw and two glowing eyes, and two long forelimbs ending in hooked claws, each on its own node
// (they are its front legs, and what it climbs with). The body carries everything. The warning reads
// from above: before a charge it drops low, head down, and scrapes the ash with a claw.
import { box, cone, defineAsset, type Easing, type PolyMesh, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'head', 'claw_l', 'claw_r'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

/** The body leans and rears about its hips; the head turns about the neck, each forelimb at its shoulder. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, 0.68, -0.36],
  head: [0, 0.9, 0.38],
  claw_l: [-0.22, 0.95, 0.24],
  claw_r: [0.22, 0.95, 0.24],
};
/** The plates along the spine, front to back: [z, y, length, tilt]. */
const PLATES: [number, number, number, number][] = [
  [0.14, 1.22, 0.36, -0.2],
  [-0.18, 1.08, 0.32, -0.4],
  [-0.42, 0.9, 0.28, -0.3],
];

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
      body: { rotate: [0, low + 0.08 * c, 0], translate: [0, -0.04 * Math.abs(s) - low * 0.3, 0] },
      own: {
        head: { rotate: [0, -0.08 * c - low * 0.5, 0] },
        claw_l: { rotate: [0, -stride * s, 0] },
        claw_r: { rotate: [0, -stride * dsin(TAU * t + 0.6), 0] },
      },
    };
  });
const run = gallop(8, 0.55, 0);

/** Crouched for the charge: low at the chest, head down and out, one claw drawn back to scrape. */
const crouched = (t: number, scrape: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.2, 0], translate: [0, -0.16, -0.04] },
  own: {
    head: { rotate: [0, 0.1, 0], translate: [0, -0.04, 0.04] },
    claw_l: { rotate: [0, -0.35, -0.12] },
    claw_r: { rotate: [0, scrape, 0.1] },
  },
});
const charge_wind: Frame[] = [
  { t: 0 },
  crouched(0.25, -0.2, 'out-back'),
  crouched(0.45, 0.55),
  crouched(0.6, -0.2),
  crouched(0.8, 0.55),
  crouched(1, 0.1),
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

export default defineAsset({
  id: 'ravager',
  category: 'enemy',
  size: [0.9, 1.3, 1.6],
  slots: ['hollow_flesh', 'hollow_shell', 'glow_eye'],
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
  build({ m }) {
    const on =
      (node: NodeName) =>
      (poly: PolyMesh, slot: 'hollow_flesh' | 'hollow_shell' | 'glow_eye' = 'hollow_flesh') =>
        m.part(poly, { slot, node });
    const body = on('body');
    const head = on('head');

    // The chest, deep and high; the hindquarters lean and lower; a tail trailing behind.
    body(box([0.46, 0.5, 0.52]).rotate(0, -0.2).translate([0, 0.95, 0.14]));
    body(box([0.34, 0.34, 0.46]).rotate(0, -0.3).translate([0, 0.74, -0.3]));
    body(
      cone(0.08, 0.32, 4)
        .rotate(Math.PI / 4)
        .rotate(0, -2.4)
        .translate([0, 0.74, -0.5]),
    );
    // The hind legs: a thigh back and down, a shin forward to the floor, a paw.
    for (const x of [-0.15, 0.15]) {
      body(limb([x, 0.74, -0.36], [x, 0.38, -0.5], 0.13, 0.18));
      body(limb([x, 0.38, -0.5], [x, 0.04, -0.38], 0.09, 0.1));
      body(box([0.12, 0.06, 0.16]).translate([x, 0.03, -0.34]));
    }
    // The bone plates along the spine, following the spine down from the shoulders.
    for (const [z, y, length, tilt] of PLATES)
      body(box([0.3, 0.07, length]).rotate(0, tilt).translate([0, y, z]), 'hollow_shell');
    // The shoulder spurs, either side of the first plate.
    body(
      cone(0.05, 0.18, 4)
        .rotate(Math.PI / 4)
        .rotate(0, -0.7, 0.5)
        .translate([-0.18, 1.15, 0.24])
        .symmetric('x'),
      'hollow_shell',
    );

    // The head: a skull, a long muzzle, a hanging jaw, two eyes on the brow and swept-back horns.
    const [, hy, hz] = PIVOTS.head;
    head(box([0.28, 0.22, 0.24]).translate([0, hy, hz + 0.1]));
    head(
      box([0.18, 0.12, 0.2])
        .rotate(0, 0.15)
        .translate([0, hy - 0.02, hz + 0.3]),
    );
    head(
      box([0.16, 0.05, 0.2])
        .rotate(0, -0.15)
        .translate([0, hy - 0.11, hz + 0.24]),
    );
    head(
      box([0.08, 0.055, 0.05])
        .translate([0.072, hy + 0.06, hz + 0.215])
        .symmetric('x'),
      'glow_eye',
    );
    head(
      cone(0.045, 0.2, 4)
        .rotate(Math.PI / 4)
        .rotate(0, -1.9, -0.3)
        .translate([-0.1, hy + 0.1, hz + 0.05])
        .symmetric('x'),
      'hollow_shell',
    );

    // The forelimbs: an upper arm, a long forearm to the floor and three hooked claws forward.
    for (const side of [-1, 1] as const) {
      const node = side < 0 ? 'claw_l' : 'claw_r';
      const claw = on(node);
      const [x, y, z] = PIVOTS[node];
      claw(limb([x, y, z], [x, 0.5, z + 0.12], 0.14, 0.17));
      claw(limb([x, 0.5, z + 0.12], [x, 0.05, z + 0.02], 0.1, 0.11));
      for (const dx of [-0.04, 0, 0.04])
        claw(
          cone(0.025, 0.2, 4)
            .rotate(Math.PI / 4)
            .rotate(0, 1.35)
            .translate([x + dx, 0.05, z + 0.04]),
          'hollow_shell',
        );
    }
  },
});
