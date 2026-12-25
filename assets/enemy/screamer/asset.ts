// The Screamer, simple (docs/game/compendium/hollow.md#screamer, card M3.B1): the "Now" of its entry, the
// Hollow that keeps its distance and spits. A thin upright body 1.6 m high on three stilt legs whose knees
// rise above the hips, a long neck forward, an eyeless head whose three petal jaws part on a glowing
// mouth (`glow_eye`), and a `glow_hollow` sac on the throat that swells. The legs ride the body, whose
// pivot is on the ash between the feet, so a sway leaves the feet where they stand. The neck and head turn
// together about the neck's base; the sac swells about its own middle. The warnings read from above: before
// a spit the sac swells and the head draws back (`spit_wind`), before a scream it sinks, head down and the
// sac full (`scream_wind`), then throws its head back (`scream`).
import { box, cone, defineAsset, type Easing, lathe, type PolyMesh, type Vec3 } from '@ww/assetkit';
import { datan2, dcos, dsin } from '@ww/shared';
import { poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'head', 'sac'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

/** The body sways about the ash between its feet; the neck turns at its base, the sac swells about its middle. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, 0, 0],
  head: [0, 1.04, 0.05],
  sac: [0, 0.98, 0.17],
};
/** The legs, by their angle from the front (radians): two forward, one back. */
const LEGS = [-0.95, 0.95, Math.PI];
const HIP_Y = 0.72;
const KNEE: [number, number] = [0.3, 0.9];
const FOOT_R = 0.44;

const rig = { nodes: NODES, pivots: PIVOTS, turned: ['head', 'sac'] } as const;
const clip = (frames: Frame[]) => poseClip<NodeName>(rig, frames);
const TAU = Math.PI * 2;

// ── Clips ────────────────────────────────────────────────────────────────────────────────────────────
/** Swaying on its stilts, the head weaving, the sac breathing: its way of moving and of standing. */
const IDLE_KEYS = 8;
const idle: Frame[] = Array.from({ length: IDLE_KEYS + 1 }, (_, i) => {
  const t = i / IDLE_KEYS;
  const s = dsin(TAU * t);
  const c = dcos(TAU * t);
  return {
    t,
    body: { rotate: [0, 0.03 * c, 0.05 * s] },
    own: {
      head: { rotate: [0.12 * s, 0.08 * c, 0] },
      sac: { scale: 1 + 0.08 * Math.abs(s) },
    },
  };
});

/** Drawing back to spit: the sac swells and the head pulls up and back, held. */
const drawn = (t: number, swell: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, -0.08, 0] },
  own: { head: { rotate: [0, -0.5, 0], translate: [0, 0, -0.04] }, sac: { scale: swell } },
});
const spit_wind: Frame[] = [{ t: 0 }, drawn(0.35, 1.45, 'out-back'), drawn(0.7, 1.7), drawn(1, 1.85)];

/** The spit: the head jerks forward and down, the sac empties, then it settles. */
const spit: Frame[] = [
  drawn(0, 1.85),
  {
    t: 0.2,
    body: { rotate: [0, 0.1, 0] },
    own: { head: { rotate: [0, 0.55, 0], translate: [0, 0, 0.08] }, sac: { scale: 0.7 } },
  },
  { t: 1, ease: 'out-back' },
];

/** How far the body's squash brings the neck down (the rig carries a pivot through turns and shifts, not scale). */
const SUNK = (1 - 0.78) * PIVOTS.head[1];
/** Gathering a scream: sunk on its stilts, the neck curled down, the sac full. */
const gathered = (t: number, swell: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.12, 0], scale: [1.1, 0.78, 1.1] },
  own: {
    head: { rotate: [0, 0.75, 0], translate: [0, -SUNK, 0] },
    sac: { scale: swell, translate: [0, -SUNK, 0] },
  },
});
const scream_wind: Frame[] = [
  { t: 0 },
  gathered(0.4, 1.3, 'out-back'),
  gathered(0.75, 1.5),
  gathered(1, 1.6),
];

/** The scream: the head thrown back to the sky, the body rearing, held, then down. */
const thrown = (t: number): Frame => ({
  t,
  body: { rotate: [0, -0.15, 0], translate: [0, 0.04, 0] },
  own: { head: { rotate: [0, -1.05, 0] }, sac: { scale: 1.25 } },
});
const scream: Frame[] = [gathered(0, 1.6), { ...thrown(0.15), ease: 'out-back' }, thrown(0.7), { t: 1 }];

/** A flinch: knocked back on its stilts, the neck whipping. */
const hurt: Frame[] = [
  { t: 0 },
  {
    t: 0.15,
    body: { rotate: [0.1, -0.14, 0.08] },
    own: { head: { rotate: [-0.2, -0.45, 0] }, sac: { scale: 0.85 } },
  },
  { t: 1, ease: 'out-back' },
];

/** Buckling on its stilts, the neck dropping, crumbling into ash. */
const die: Frame[] = [
  { t: 0 },
  {
    t: 0.3,
    body: { rotate: [0, 0.1, 0.25], translate: [0, -0.1, 0], scale: [1.1, 0.85, 1.1] },
    own: {
      head: { rotate: [0, 0.9, 0], translate: [0, -0.15, 0] },
      sac: { scale: 0.8, translate: [0, -0.15, 0] },
    },
  },
  {
    t: 0.6,
    body: { rotate: [0, 0.15, 0.6], translate: [0, -0.3, 0], scale: [1.1, 0.5, 1.1] },
    own: {
      head: { rotate: [0, 1.2, 0], translate: [0, -0.5, 0], scale: 0.7 },
      sac: { scale: 0.5, translate: [0, -0.5, 0] },
    },
  },
  {
    t: 1,
    body: { rotate: [0, 0.2, 0.8], translate: [0, -0.35, 0], scale: 0.05 },
    own: { head: { translate: [0, -0.95, 0], scale: 0.05 }, sac: { translate: [0, -0.9, 0], scale: 0.05 } },
  },
];

// ── The model ────────────────────────────────────────────────────────────────────────────────────────
/** A box from `a` to `b` (its long axis), `w` thick each way: turned by roll then pitch onto the line. */
function strut(a: Vec3, b: Vec3, w: number): PolyMesh {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(...d);
  const roll = datan2(-d[0], Math.hypot(d[1], d[2]));
  const pitch = datan2(d[2], d[1]);
  return box([w, len, w])
    .translate([0, len / 2, 0])
    .rotate(0, pitch, roll)
    .translate(a);
}

export default defineAsset({
  id: 'screamer',
  category: 'enemy',
  size: [0.9, 1.6, 1],
  slots: ['hollow_flesh', 'glow_hollow', 'glow_eye'],
  nodes: PIVOTS,
  clips: {
    idle: clip(idle),
    spit_wind: clip(spit_wind),
    spit: clip(spit),
    scream_wind: clip(scream_wind),
    scream: clip(scream),
    hurt: clip(hurt),
    die: clip(die),
  },
  build({ m }) {
    const on =
      (node: NodeName) =>
      (poly: PolyMesh, slot: 'hollow_flesh' | 'glow_hollow' | 'glow_eye' = 'hollow_flesh') =>
        m.part(poly, { slot, node });
    const body = on('body');
    const head = on('head');

    // The body: a narrow upright trunk, a hunch of spines down its back.
    body(box([0.22, 0.42, 0.26]).rotate(0, 0.12).translate([0, 0.9, -0.03]));
    for (const [y, z, tilt] of [
      [1.02, -0.13, -2.1],
      [0.84, -0.15, -2.4],
    ] as const)
      body(
        cone(0.05, 0.2, 4)
          .rotate(Math.PI / 4)
          .rotate(0, tilt)
          .translate([0, y, z]),
      );
    // Three stilt legs: up and out from the hip to a high knee, then a long shin down to a point.
    for (const angle of LEGS) {
      const out = (r: number, y: number): Vec3 => [r * dsin(angle), y, r * dcos(angle)];
      body(strut(out(0.08, HIP_Y), out(...KNEE), 0.07));
      body(strut(out(...KNEE), out(FOOT_R, 0.02), 0.05));
      body(cone(0.04, 0.08, 4).rotate(0, Math.PI).translate(out(FOOT_R, 0.08)));
    }

    // The neck forward and up; the eyeless head hung from it, snout down; three petal jaws around a glowing mouth.
    head(strut(PIVOTS.head, [0, 1.4, 0.24], 0.09));
    head(box([0.14, 0.13, 0.22]).rotate(0, 0.35).translate([0, 1.46, 0.3]));
    for (const [x, y, roll] of [
      [-0.06, 1.44, 0.5],
      [0.06, 1.44, -0.5],
      [0, 1.36, 0],
    ] as const)
      head(
        cone(0.04, 0.14, 4)
          .rotate(0, Math.PI / 2 + 0.3, roll)
          .translate([x, y, 0.36]),
      );
    head(box([0.07, 0.06, 0.04]).translate([0, 1.41, 0.39]), 'glow_eye');

    // The sac on the throat, a teardrop that swells about its middle.
    m.part(
      lathe(
        [
          [0, 0],
          [0.07, 0.03],
          [0.1, 0.1],
          [0.07, 0.18],
          [0.02, 0.21],
        ],
        { segments: 6 },
      ).translate([0, PIVOTS.sac[1] - 0.11, PIVOTS.sac[2]]),
      { slot: 'glow_hollow', node: 'sac' },
    );
  },
});
