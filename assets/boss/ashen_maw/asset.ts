// The Ashen Maw, simple (docs/game/compendium/hollow.md#ashen-maw, card M3.B1): the "Now" of its entry, the
// colossus breaker at the Black Gate. A hunched mass 5 m high and as wide as the Last Pilgrim's shoulders
// (reads.test.ts): a body of `hollow_flesh` on two short legs, a hump of `hollow_shell` plates crusted with
// `ash`, a wide low head with two ember eyes over an enormous lower jaw, and two tower-thick arms that knuckle
// on great fists. On its flanks two `glow_hollow` blisters, the weak points, each on its own node so the game
// can light and swell them. Everything rides the body, its pivot at the hips. The warnings read from above:
// before a maul both arms rise over its head (`maul_wind`), before the ring it rears and spreads its arms
// (`ring_wind`); staggered it falls to its knees and the blisters open (`stagger`).
import { bevelBox, box, cone, defineAsset, type Easing, lathe, type PolyMesh, type Vec3 } from '@ww/assetkit';
import { datan2, dcos, dsin } from '@ww/shared';
import { type Change, poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'head', 'jaw', 'arm_l', 'arm_r', 'weak_l', 'weak_r'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

const SHOULDER: Vec3 = [2.15, 3.5, 0.7];
const WEAK: Vec3 = [2.0, 2.35, -0.95];
/** The body leans about its hips; the head at the neck, the jaw at its hinge, each arm at its shoulder. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, 1.4, -0.4],
  head: [0, 3.2, 1.2],
  jaw: [0, 2.65, 1.2],
  arm_l: [-SHOULDER[0], SHOULDER[1], SHOULDER[2]],
  arm_r: SHOULDER,
  weak_l: [-WEAK[0], WEAK[1], WEAK[2]],
  weak_r: WEAK,
};

const rig = { nodes: NODES, pivots: PIVOTS, turned: NODES.filter((n) => n !== 'body') } as const;
const clip = (frames: Frame[]) => poseClip<NodeName>(rig, frames);
const TAU = Math.PI * 2;

/** Both arms turned alike, mirrored across the body: [yaw, pitch, roll] for the left, the right mirrors. */
const arms = (rotate: Vec3, extra: Change = {}): Pick<Record<NodeName, Change>, 'arm_l' | 'arm_r'> => ({
  arm_l: { ...extra, rotate },
  arm_r: { ...extra, rotate: [-rotate[0], rotate[1], -rotate[2]] },
});
const weak = (scale: number) => ({ weak_l: { scale }, weak_r: { scale } });

// ── Clips ────────────────────────────────────────────────────────────────────────────────────────────
/** A lumbering knuckle-walk: the arms swing in turn, the mass rolls over the side that bears, the head low. */
const WALK_KEYS = 8;
const walk: Frame[] = Array.from({ length: WALK_KEYS + 1 }, (_, i) => {
  const t = i / WALK_KEYS;
  const s = dsin(TAU * t);
  const c = dcos(TAU * t);
  return {
    t,
    body: { rotate: [0.04 * s, 0.03 * c, 0.05 * s], translate: [0, -0.08 * Math.abs(c), 0] },
    own: {
      head: { rotate: [-0.06 * s, 0.05, 0] },
      jaw: { rotate: [0, 0.04 + 0.04 * Math.abs(s), 0] },
      arm_l: { rotate: [0, -0.35 * s, 0] },
      arm_r: { rotate: [0, 0.35 * s, 0] },
      ...weak(1 + 0.05 * Math.abs(s)),
    },
  };
});

/** Both arms high over its head, the body reared back, the jaw hanging: held over the warning. */
const raised = (t: number, lift: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, -0.22 * lift, 0], translate: [0, 0.15 * lift, -0.15 * lift] },
  own: {
    head: { rotate: [0, -0.15 * lift, 0] },
    jaw: { rotate: [0, 0.3 * lift, 0] },
    ...arms([0, -2.75 * lift, 0.25 * lift]),
  },
});
const maul_wind: Frame[] = [{ t: 0 }, raised(0.4, 0.85, 'out-back'), raised(0.75, 0.95), raised(1, 1)];

/** The maul: both fists slammed into the ground before it, the body thrown down after them. */
const slammed = (t: number): Frame => ({
  t,
  body: { rotate: [0, 0.3, 0], translate: [0, -0.2, 0.3] },
  own: { head: { rotate: [0, 0.15, 0] }, jaw: { rotate: [0, 0.1, 0] }, ...arms([0, -0.75, 0.1]) },
});
const maul: Frame[] = [raised(0, 1), { ...slammed(0.15), ease: 'bounce' }, slammed(0.55), { t: 1 }];

/** Reared up, the arms spread wide, the jaw agape, the blisters swelling: held over the ring's warning. */
const reared = (t: number, lift: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, -0.35 * lift, 0], translate: [0, 0.3 * lift, -0.2 * lift] },
  own: {
    head: { rotate: [0, -0.25 * lift, 0] },
    jaw: { rotate: [0, 0.45 * lift, 0] },
    ...arms([0, -0.7 * lift, -1.1 * lift]),
    ...weak(1 + 0.35 * lift),
  },
});
const ring_wind: Frame[] = [{ t: 0 }, reared(0.4, 0.8, 'out-back'), reared(0.75, 0.95), reared(1, 1)];

/** The ring: it drops, both arms slam down at its sides, the ground breaks around it. */
const dropped = (t: number): Frame => ({
  t,
  body: { rotate: [0, 0.15, 0], translate: [0, -0.3, 0] },
  own: { jaw: { rotate: [0, 0.15, 0] }, ...arms([0, -0.2, -0.45]), ...weak(1.1) },
});
const ring: Frame[] = [reared(0, 1), { ...dropped(0.15), ease: 'bounce' }, dropped(0.55), { t: 1 }];

/** A roar to the sky as a phase turns: the head thrown up, the jaw wide, the arms out, the blisters pulsing. */
const roaring = (t: number, pulse: number): Frame => ({
  t,
  body: { rotate: [0, -0.2, 0], translate: [0, 0.15, 0] },
  own: {
    head: { rotate: [0, -0.45, 0] },
    jaw: { rotate: [0, 0.65, 0] },
    ...arms([0, -0.5, -0.65]),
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

/** Fallen to its knees, slumped forward on its fists, the head hanging and the blisters burst open. */
const kneeling = (t: number, open: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.22, 0.06], translate: [0, -1.1, 0.15] },
  own: {
    head: { rotate: [0.1, 0.3, 0] },
    jaw: { rotate: [0, 0.35, 0] },
    ...arms([0, -0.8, 0.12]),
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
    own: { head: { rotate: [0, -0.2, 0] }, jaw: { rotate: [0, 0.25, 0] }, ...arms([0, -0.2, -0.1]) },
  },
  { t: 1, ease: 'out-back' },
];

/** Toppling forward onto its jaw and falling apart into ash. */
const die: Frame[] = [
  { t: 0 },
  {
    t: 0.3,
    body: { rotate: [0, 0.2, 0.05], translate: [0, -0.5, 0] },
    own: {
      head: { rotate: [0, -0.3, 0] },
      jaw: { rotate: [0, 0.6, 0] },
      ...arms([0, -0.9, -0.5]),
      ...weak(1.4),
    },
  },
  {
    t: 0.6,
    body: { rotate: [0, 0.45, 0.15], translate: [0, -1.1, 0.3], scale: 0.85 },
    own: {
      head: { rotate: [0, 0.3, 0] },
      jaw: { rotate: [0, 0.2, 0] },
      ...arms([0, -0.2, -0.6]),
      ...weak(0.6),
    },
  },
  {
    t: 1,
    body: { rotate: [0, 0.5, 0.2], translate: [0, -1.5, 0.4], scale: 0.05 },
    own: { head: { scale: 0.05 }, jaw: { scale: 0.05 }, ...arms([0, 0, 0], { scale: 0.05 }), ...weak(0.05) },
  },
];

// ── The model ────────────────────────────────────────────────────────────────────────────────────────
/** A box from `a` to `b` (its long axis), `w` wide and `h` thick: turned by roll then pitch onto the line. */
function strut(a: Vec3, b: Vec3, w: number, h = w): PolyMesh {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(...d);
  return bevelBox([w, len, h], Math.min(w, h) * 0.18)
    .translate([0, len / 2, 0])
    .rotate(0, datan2(d[2], d[1]), datan2(-d[0], Math.hypot(d[1], d[2])))
    .translate(a);
}

/** A plate of bone `w` × `d`, pitched by `tilt` and rolled by `roll`, its middle at `at`. */
const plateAt = (at: Vec3, w: number, d: number, tilt: number, roll = 0) =>
  bevelBox([w, 0.22, d], 0.06).rotate(0, tilt, roll).translate(at);

type Slot = 'hollow_flesh' | 'hollow_shell' | 'ash' | 'glow_hollow' | 'glow_eye';

export default defineAsset({
  id: 'ashen_maw',
  category: 'boss',
  size: [6.8, 5, 5.7],
  slots: ['hollow_flesh', 'hollow_shell', 'ash', 'glow_hollow', 'glow_eye'],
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
  build({ m }) {
    const on =
      (node: NodeName) =>
      (poly: PolyMesh, slot: Slot = 'hollow_flesh') =>
        m.part(poly, { slot, node });
    const body = on('body');
    const head = on('head');
    const jaw = on('jaw');

    // Two short thick legs under the mass, splayed, each on a broad foot.
    for (const x of [-1.25, 1.25]) {
      body(strut([x, 1.6, -0.6], [x * 1.12, 0.35, -0.5], 1.0, 1.15));
      body(bevelBox([1.2, 0.4, 1.4], 0.1).translate([x * 1.12, 0.2, -0.38]));
    }
    // The mass: a great hunched trunk leaning forward, the hump behind the shoulders.
    body(bevelBox([4.0, 2.5, 3.2], 0.4).rotate(0, 0.3).translate([0, 2.45, -0.3]));
    body(bevelBox([3.2, 1.6, 2.5], 0.4).rotate(0, 0.45).translate([0, 3.75, -0.75]));
    body(bevelBox([3.0, 1.2, 1.6], 0.3).rotate(0, 0.1).translate([0, 3.35, 0.65]));
    // The plates of fused bone down the hump, and over each shoulder.
    for (const [y, z, w, tilt] of [
      [4.6, -0.2, 2.6, 0.35],
      [4.45, -1.1, 2.4, 0.6],
      [3.9, -1.85, 2.0, 1.0],
    ] as const)
      body(plateAt([0, y, z], w, 1.1, tilt), 'hollow_shell');
    for (const s of [-1, 1]) body(plateAt([s * 1.75, 4.15, 0.55], 1.3, 1.5, 0.15, -s * 0.55), 'hollow_shell');
    // Ash heaped on the hump and pouring down its back.
    for (const [x, y, z, r, h] of [
      [-0.7, 4.65, -0.7, 0.5, 0.32],
      [0.55, 4.55, -1.0, 0.45, 0.4],
      [0.1, 4.0, -1.95, 0.55, 0.3],
    ] as const)
      body(cone(r, h, 5).rotate(0.4, 0.5).translate([x, y, z]), 'ash');
    body(bevelBox([1.6, 1.5, 0.35], 0.1).rotate(0, -0.25).translate([0, 2.5, -2.05]), 'ash');
    // Spurs of bone along the ridge.
    for (const [x, y, z] of [
      [-0.6, 4.6, 0.25],
      [0.6, 4.6, 0.25],
      [0, 4.55, -0.65],
    ] as const)
      body(
        cone(0.18, 0.4, 4)
          .rotate(Math.PI / 4)
          .rotate(0, -0.6)
          .translate([x, y, z]),
        'hollow_shell',
      );

    // The weak points: a blister on each flank, bulging out, each on its own node.
    const blister = lathe(
      [
        [0, 0],
        [0.42, 0.08],
        [0.5, 0.3],
        [0.34, 0.5],
        [0, 0.58],
      ],
      { segments: 7 },
    );
    for (const side of [-1, 1] as const) {
      const node = side < 0 ? 'weak_l' : 'weak_r';
      const [x, y, z] = PIVOTS[node];
      m.part(
        blister
          .clone()
          .translate([0, -0.12, 0])
          .rotate(0, 0, -side * (Math.PI / 2))
          .translate([x, y, z]),
        { slot: 'glow_hollow', node },
      );
    }

    // The head: a wide low skull under a brow plate, two ember eyes.
    const [, hy, hz] = PIVOTS.head;
    head(
      bevelBox([2.1, 0.9, 1.4], 0.22)
        .rotate(0, 0.15)
        .translate([0, hy + 0.05, hz + 0.65]),
    );
    head(plateAt([0, hy + 0.55, hz + 0.55], 2.3, 1.2, 0.3), 'hollow_shell');
    head(
      box([0.36, 0.16, 0.1])
        .rotate(0, 0.15)
        .translate([-0.55, hy + 0.12, hz + 1.36])
        .symmetric('x'),
      'glow_eye',
    );
    // The jaw: enormous, jutting past the skull, a row of teeth up its rim.
    const [, jy, jz] = PIVOTS.jaw;
    jaw(
      bevelBox([2.5, 0.65, 1.55], 0.2)
        .rotate(0, -0.08)
        .translate([0, jy - 0.3, jz + 0.85]),
    );
    for (const x of [-0.95, -0.35, 0.35, 0.95])
      jaw(cone(0.14, 0.38, 4).translate([x, jy - 0.02, jz + 1.45]), 'hollow_shell');

    // The arms: tower-thick, from the shoulder down and out to a club of a fist knuckled on the ash.
    for (const side of [-1, 1] as const) {
      const node = side < 0 ? 'arm_l' : 'arm_r';
      const arm = on(node);
      const [x, y, z] = PIVOTS[node];
      const elbow: Vec3 = [x + side * 0.55, 1.85, z + 0.45];
      const fist: Vec3 = [x + side * 0.6, 0.55, z + 0.95];
      arm(strut([x, y + 0.3, z], elbow, 1.0, 1.1));
      arm(strut(elbow, fist, 0.85, 0.95));
      arm(bevelBox([1.15, 1.05, 1.15], 0.22).translate([fist[0], 0.53, fist[2] + 0.05]));
      arm(
        plateAt([elbow[0] + side * 0.35, elbow[1] + 0.35, elbow[2] - 0.1], 0.9, 1.0, 0.2, -side * 1.3),
        'hollow_shell',
      );
      for (const dz of [-0.3, 0.05, 0.4])
        arm(
          cone(0.12, 0.35, 4)
            .rotate(Math.PI / 4)
            .rotate(0, 0, -side * 0.45)
            .translate([fist[0] + side * 0.3, 0.95, fist[2] + dz]),
          'hollow_shell',
        );
    }
  },
});
