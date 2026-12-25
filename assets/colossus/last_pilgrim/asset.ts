// The Last Pilgrim, simple (docs/game/compendium/colossus.md#the-last-pilgrim, card M0.B4): the "Now" of
// its entry. A broad faceted torso of two stretched octahedra (stone over stone_dark), a low wedge head,
// long front arms of three boxes ending in fists, short hind legs, roots round the joints, moss on the
// shoulders, a ruined shrine on the back, a crystal on each shoulder and a core in the chest. Its four feet
// stand on the data's places (`colossi/last_pilgrim.json`, checked by feet.test.ts); left is −x, as the
// data's frame. The clips are whole key poses (pose.ts) the client stretches and blends.
import {
  type BuildContext,
  bevelBox,
  box,
  cylinder,
  defineAsset,
  dome,
  lathe,
  type MaterialSlot,
  type Point2,
  type PolyMesh,
  type Vec3,
} from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { clip, type Frame, type NodeName } from './pose';

/** The data's feet (x, z) and the limbs that stand on them: hind at z −3, fore at z +3. */
export const FEET: Record<'fore_l' | 'fore_r' | 'leg_l' | 'leg_r', [number, number]> = {
  leg_l: [-2.2, -3],
  fore_l: [-2.4, 3],
  leg_r: [2.2, -3],
  fore_r: [2.4, 3],
};

/** The joints each node turns from: the hips carry the torso, so it sways and rears about them. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, 6.5, -3],
  head: [0, 7.2, 3.6],
  fore_l: [-2.4, 9.6, 3],
  fore_r: [2.4, 9.6, 3],
  leg_l: [-2, 6, -3],
  leg_r: [2, 6, -3],
  core: [0, 9, 3.8],
};

/** Shoulder to knuckles, hip to sole: what a limb's swing lifts the far end by. */
const ARM = 9.6;
const LEG = 6;
const SQRT_HALF = dsin(Math.PI / 4);

/** The torso's two masses (centre, half-extents) and what stands on them. */
const CHEST = { at: [0, 8.6, 1] as Vec3, half: [2.3, 3.4, 3.1] as Vec3 };
const HIPS = { at: [0, 7, -3] as Vec3, half: [2.1, 2.4, 2.5] as Vec3 };
/** How far the torso leans, its front up (a pitch < 0 lifts +z). */
const LEAN = -0.12;
/** The hindquarters' flat top (the profile's 0.55 of its half-height) at z from their centre. */
const hipsTop = (dz: number) => 7 + 0.55 * 2.4 - dz * dsin(LEAN);
const SHRINE_FLOOR = 10.7;
const SHRINE_Z = 1;

/** A stretched octahedron (four sides about +Y) whose waist is the rectangle ±hx by ±hz at y = 0. */
const octahedron = (profile: Point2[], [hx, hy, hz]: Vec3) =>
  lathe(profile, { segments: 4 })
    .rotate(Math.PI / 4)
    .scale([hx / SQRT_HALF, hy, hz / SQRT_HALF]);
const POINTED: Point2[] = [
  [0, -1],
  [1, 0],
  [0, 1],
];
/** Cut flat on top (the back the shrine and the turrets stand on), a deep keel under the belly. */
const FLAT_TOPPED: Point2[] = [
  [0, -1.4],
  [1, 0],
  [0.62, 0.55],
];

// ── Clips ────────────────────────────────────────────────────────────────────────────────────────────
const TAU = Math.PI * 2;
/** Each limb's swing about its joint, to each side of hanging straight. */
const SWING = { fore: 0.2, leg: 0.24 };
/** The lateral gait (docs/game/04-colossus.md#walking): left hind, left fore, right hind, right fore. */
const GAIT: Record<keyof typeof FEET, number> = { leg_l: 0, fore_l: 0.25, leg_r: 0.5, fore_r: 0.75 };
/** A foot is in the air for a quarter of the stride and planted for the rest. */
const AIRBORNE = 0.25;
const WALK_KEYS = 16;

/** One limb at phase t of the stride: swinging forward lifted, then planted and sweeping back. */
function limbAt(limb: keyof typeof FEET, t: number) {
  const fore = limb.startsWith('fore');
  const swing = fore ? SWING.fore : SWING.leg;
  const length = fore ? ARM : LEG;
  const phase = (((t - GAIT[limb]) % 1) + 1) % 1;
  // pitch > 0 takes the foot back (−z), < 0 forward.
  let pitch: number;
  let lift = 0;
  if (phase < AIRBORNE) {
    const s = phase / AIRBORNE;
    pitch = swing * (1 - 2 * s);
    lift = (fore ? 0.9 : 0.6) * dsin(Math.PI * s);
  } else pitch = -swing + (2 * swing * (phase - AIRBORNE)) / (1 - AIRBORNE);
  // A planted foot stays on the floor as the limb leans: the joint drops by what the lean lifts it.
  const drop = -length * (1 - dcos(pitch));
  return { rotate: [0, pitch, 0] as Vec3, translate: [0, drop + lift, 0] as Vec3 };
}

const walk: Frame[] = Array.from({ length: WALK_KEYS + 1 }, (_, i) => {
  const t = i / WALK_KEYS;
  return {
    t,
    // Swaying 4° onto the planted side and sinking a little at each footfall (t = 0, ¼, ½, ¾).
    body: { rotate: [0, 0, -0.07 * dsin(TAU * t)], translate: [0, -0.075 * (dcos(4 * TAU * t) + 1), 0] },
    own: {
      head: { rotate: [0, 0.04 * dcos(4 * TAU * t), 0] },
      fore_l: limbAt('fore_l', t),
      fore_r: limbAt('fore_r', t),
      leg_l: limbAt('leg_l', t),
      leg_r: limbAt('leg_r', t),
    },
  };
});

const idle: Frame[] = [
  { t: 0 },
  { t: 0.25, own: { head: { rotate: [0.06, -0.02, 0] }, core: { scale: 1.06 } } },
  {
    t: 0.5,
    body: { translate: [0, 0.1, 0] },
    own: { head: { rotate: [0, -0.04, 0] }, core: { scale: 1.12 } },
  },
  { t: 0.75, own: { head: { rotate: [-0.06, -0.02, 0] }, core: { scale: 1.06 } } },
  { t: 1 },
];

/** Both fists rise high as it rears on its hind legs, then fall together. */
const raised = { rotate: [0, -2.1, 0] as Vec3 };
const struck = { rotate: [0, -0.3, 0] as Vec3 };
const slam: Frame[] = [
  { t: 0 },
  {
    t: 0.5,
    body: { rotate: [0, -0.22, 0], translate: [0, 0.2, 0] },
    own: { head: { rotate: [0, -0.25, 0] }, core: { scale: 1.2 }, fore_l: raised, fore_r: raised },
  },
  {
    t: 0.6,
    body: { rotate: [0, -0.24, 0], translate: [0, 0.25, 0] },
    own: {
      head: { rotate: [0, -0.3, 0] },
      core: { scale: 1.25 },
      fore_l: { rotate: [0, -2.25, 0] },
      fore_r: { rotate: [0, -2.25, 0] },
    },
  },
  {
    t: 0.7,
    body: { rotate: [0, 0.1, 0], translate: [0, -0.2, 0] },
    own: { head: { rotate: [0, 0.12, 0] }, core: { scale: 1.4 }, fore_l: struck, fore_r: struck },
  },
  {
    t: 0.8,
    body: { rotate: [0, 0.07, 0], translate: [0, -0.15, 0] },
    own: { head: { rotate: [0, 0.08, 0] }, core: { scale: 1.2 }, fore_l: struck, fore_r: struck },
  },
  { t: 1, ease: 'out-back' },
];

/** The core flares and the body straightens, the head lifted. */
const pulse: Frame[] = [
  { t: 0 },
  {
    t: 0.3,
    body: { rotate: [0, -0.1, 0], translate: [0, 0.3, 0] },
    own: { head: { rotate: [0, -0.18, 0] }, core: { scale: 1.7 } },
  },
  {
    t: 0.5,
    body: { rotate: [0, -0.1, 0], translate: [0, 0.3, 0] },
    own: { head: { rotate: [0, -0.15, 0] }, core: { scale: 1.55 } },
  },
  { t: 1 },
];

/** The right arm swings low across the front, from out right to past the left fist (about 9 m). */
const sweep: Frame[] = [
  { t: 0 },
  {
    t: 0.35,
    body: { rotate: [0.12, 0.06, -0.05] },
    own: { head: { rotate: [0.1, 0, 0] }, fore_r: { rotate: [0, -0.5, 0.6] } },
  },
  {
    t: 0.6,
    ease: 'out-back',
    body: { rotate: [-0.15, 0.08, 0.03] },
    own: { head: { rotate: [-0.12, 0, 0] }, fore_r: { rotate: [0, -0.5, -0.65] } },
  },
  {
    t: 0.7,
    body: { rotate: [-0.14, 0.06, 0.02] },
    own: { head: { rotate: [-0.1, 0, 0] }, fore_r: { rotate: [0, -0.45, -0.6] } },
  },
  { t: 1 },
];

/** The torso sags between its limbs onto one knee, holds, and rises. */
const sagged: Frame = {
  t: 0.2,
  body: { rotate: [0, 0.08, 0.08], translate: [0, -1.4, 0] },
  own: {
    head: { rotate: [0, 0.3, 0] },
    core: { scale: 0.8 },
    fore_l: { rotate: [0, 0, -0.2] },
    fore_r: { rotate: [0, 0, 0.15] },
    leg_l: { rotate: [0, -0.35, 0] },
  },
};
const stagger: Frame[] = [{ t: 0 }, sagged, { ...sagged, t: 0.8 }, { t: 1, ease: 'out-back' }];

/** A flinch: thrown back a little, the head jerked up, the core flaring. */
const hurt: Frame[] = [
  { t: 0 },
  {
    t: 0.12,
    body: { rotate: [0, -0.06, 0.04], translate: [0, 0.1, 0] },
    own: { head: { rotate: [0.1, -0.2, 0] }, core: { scale: 1.3 } },
  },
  { t: 0.35, body: { rotate: [0, 0.03, -0.02] }, own: { head: { rotate: [0, 0.05, 0] } } },
  { t: 1, ease: 'out-back' },
];

/**
 * Lying down like a resting hound: the belly near the floor, the arms laid forward side by side with the fists on
 * the ground (splayed, the near arm read as thrown at the camera), the hind legs stretched back.
 */
const lying = (t: number, ease?: Frame['ease'], breath = 0): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.05, 0], translate: [0, -3.5 + breath, 0] },
  own: {
    head: { rotate: [0, 0.4, 0] },
    core: { scale: 0.85 + breath },
    fore_l: { rotate: [0, -0.95, -0.2] },
    fore_r: { rotate: [0, -0.95, 0.2] },
    leg_l: { rotate: [0, 1.15, 0] },
    leg_r: { rotate: [0, 1.15, 0] },
  },
});
/** Halfway down or up: sunk onto its knees, the fists sliding forward on the ground. */
const kneeling: Frame = {
  t: 0.45,
  body: { rotate: [0, 0.1, 0], translate: [0, -1.8, 0] },
  own: {
    head: { rotate: [0, 0.25, 0] },
    core: { scale: 0.9 },
    fore_l: { rotate: [0, -0.8, -0.1] },
    fore_r: { rotate: [0, -0.8, 0.1] },
    leg_l: { rotate: [0, 0.5, 0] },
    leg_r: { rotate: [0, 0.5, 0] },
  },
};
const LIMBS: NodeName[] = ['fore_l', 'fore_r', 'leg_l', 'leg_r'];
const ARMS: NodeName[] = ['fore_l', 'fore_r'];

/** A square frustum standing on y = 0: half-sides `bottom` and `top`, of `height` (limbs, the snout). */
const frustum = (bottom: number, top: number, height: number) =>
  cylinder(bottom / SQRT_HALF, top / SQRT_HALF, height, 4).rotate(Math.PI / 4);

function build({ m, rng }: BuildContext) {
  const wear = rng.fork('wear');
  const body = (poly: PolyMesh, slot: MaterialSlot) => m.part(poly, { slot, node: 'body' });

  // The torso: a great stone chest and shoulders over dark hindquarters, both flat on top.
  // Both lean forward and up (LEAN), so the back slopes from the high shoulders down to the rump.
  body(
    octahedron(FLAT_TOPPED, CHEST.half).rotate(0, LEAN).translate(CHEST.at).jitter(wear, [0.08, 0, 0.08]),
    'stone',
  );
  body(
    octahedron(FLAT_TOPPED, HIPS.half).rotate(0, LEAN).translate(HIPS.at).jitter(wear, [0.06, 0, 0.06]),
    'stone_dark',
  );

  // The core in the chest, between the plates.
  m.part(octahedron(POINTED, [0.5, 0.7, 0.5]).translate(PIVOTS.core), { slot: 'glow_core', node: 'core' });

  // The head: a long low wedge held forward under the chest, a dark brow, two eyes.
  const head = (poly: PolyMesh, slot: MaterialSlot) => m.part(poly, { slot, node: 'head' });
  head(
    frustum(1.3, 0.9, 2.6)
      .rotate(0, Math.PI / 2)
      .scale([1, 0.7, 1])
      .translate([0, 6.6, 3.38]),
    'stone',
  );
  head(bevelBox([2.2, 0.4, 0.6], 0.1).translate([0, 7.45, 4.8]), 'stone_dark');
  head(box([0.4, 0.2, 0.3]).translate([0.5, 7.25, 5.4]).symmetric('x'), 'glow_energy');

  for (const s of [-1, 1]) {
    const fore = s < 0 ? 'fore_l' : 'fore_r';
    const leg = s < 0 ? 'leg_l' : 'leg_r';
    const arm = (poly: PolyMesh, slot: MaterialSlot) => m.part(poly, { slot, node: fore });
    const limb = (poly: PolyMesh, slot: MaterialSlot) => m.part(poly, { slot, node: leg });
    const [fx, fz] = FEET[fore];
    const [lx, lz] = FEET[leg];

    // The front arm: a heavy upper arm, a forearm, a fist on its knuckles; roots round elbow and wrist.
    arm(
      frustum(0.72, 0.88, 5.1)
        .rotate(0, 0, s * 0.06)
        .translate([s * 2.7, 5, fz]),
      'stone',
    );
    arm(
      frustum(0.8, 0.64, 4)
        .rotate(0, 0, -s * 0.075)
        .translate([fx, 1.2, fz]),
      'stone',
    );
    arm(bevelBox([2, 1.5, 2.2], 0.22).translate([fx, 0.75, fz]), 'stone_dark');
    // The shoulder's hump over the joint, a root wound under it.
    arm(
      bevelBox([1.75, 1.7, 2.1], 0.35)
        .rotate(0, 0, s * 0.2)
        .translate([s * 2.5, 9.7, fz]),
      'stone',
    );
    arm(
      cylinder(0.98, 0.92, 0.45, 6)
        .rotate(0, -0.2, s * 0.3)
        .translate([s * 2.6, 8.2, fz]),
      'root',
    );
    arm(
      cylinder(0.92, 0.88, 0.45, 6)
        .rotate(0, 0.3, s * 0.25)
        .translate([s * 2.62, 4.95, fz]),
      'root',
    );
    arm(
      cylinder(0.95, 0.9, 0.35, 6)
        .rotate(0, -0.25, -s * 0.2)
        .translate([fx, 1.4, fz]),
      'root',
    );

    // The hind leg: thigh, shin, a broad flat foot; a root round the knee.
    // The knee forward of hip and foot: the thigh leans back to the hip, the shin forward from the ankle.
    limb(
      frustum(0.62, 0.9, 3.7)
        .rotate(0, -0.245)
        .translate([lx, 2.9, lz + 0.6]),
      'stone',
    );
    limb(frustum(0.55, 0.62, 2.7).rotate(0, 0.224).translate([lx, 0.5, lz]), 'stone');
    limb(bevelBox([1.8, 0.6, 2.2], 0.15).translate([lx, 0.3, lz]), 'stone_dark');
    limb(
      cylinder(0.95, 0.9, 0.4, 6)
        .rotate(0, 0.25, -s * 0.2)
        .translate([lx, 2.95, lz + 0.6]),
      'root',
    );
    limb(
      cylinder(1.15, 1.1, 0.45, 6)
        .rotate(0, -0.3, s * 0.25)
        .translate([s * 2.05, 5.4, lz - 0.1]),
      'root',
    );

    // Moss on the shoulder, crystals behind it.
    body(
      dome(1, { height: 0.45, segments: 6 })
        .scale([1, 1, 1.3])
        .rotate(0, 0, -s * 0.5)
        .translate([s * 1.85, 9.5, 3]),
      'tissue',
    );
    body(
      lathe(
        [
          [0.32, 0],
          [0.45, 0.55],
          [0, 1.8],
        ],
        { segments: 5 },
      )
        .rotate(0, -0.25, -s * 0.5)
        .translate([s * 2, 9.1, 1.2]),
      'glow_energy',
    );
    body(
      lathe(
        [
          [0.2, 0],
          [0.28, 0.3],
          [0, 1.1],
        ],
        { segments: 5 },
      )
        .rotate(0, 0.25, -s * 0.85)
        .translate([s * 2.2, 8.8, 2]),
      'glow_energy',
    );
  }

  // The shrine over the shoulders: a floor, two posts and a gold-trimmed arch at its back, two broken pillars.
  const [x0, z0] = [1.1, SHRINE_Z];
  body(bevelBox([2.9, 0.6, 2.6], 0.08).translate([0, SHRINE_FLOOR - 0.3, z0]), 'ruin');
  const pillar = (x: number, z: number, height: number) =>
    cylinder(0.34, 0.3, height, 5)
      .translate([x, SHRINE_FLOOR, z])
      .jitter(rng.fork(`pillar ${x} ${z}`), [0.03, 0, 0.03]);
  body(pillar(-x0, z0 - 0.85, 2.6), 'ruin');
  body(pillar(x0, z0 - 0.85, 2.6), 'ruin');
  body(pillar(-x0, z0 + 0.85, 1.7), 'ruin');
  body(pillar(x0, z0 + 0.85, 0.9), 'ruin');
  body(bevelBox([3, 0.4, 0.75], 0.08).translate([0, SHRINE_FLOOR + 2.8, z0 - 0.85]), 'ruin');
  body(box([3.1, 0.12, 0.82]).translate([0, SHRINE_FLOOR + 3.06, z0 - 0.85]), 'gold');
  body(bevelBox([0.5, 0.3, 0.86], 0.06).translate([0, SHRINE_FLOOR + 3.12, z0 - 0.85]), 'gold');
}

export default defineAsset({
  id: 'last_pilgrim',
  category: 'colossus',
  // 7 u wide (fists and crystals), 14 u high at the shrine's arch, 12 u long (rump to snout).
  size: [7, 14, 12],
  slots: ['stone', 'stone_dark', 'tissue', 'root', 'gold', 'ruin', 'glow_core', 'glow_energy'],
  nodes: PIVOTS,
  sockets: {
    // The back: two flat places in a row on the hindquarters, and the shrine's floor over the shoulders.
    back_1: { at: [0, hipsTop(0.85), -2.15], dir: [0, 1, 0], node: 'body', room: [1.6, 2.4, 1.2] },
    back_2: { at: [0, hipsTop(-0.85), -3.85], dir: [0, 1, 0], node: 'body', room: [1.6, 2.4, 1.2] },
    back_shrine: { at: [0, SHRINE_FLOOR, SHRINE_Z], dir: [0, 1, 0], node: 'body', room: [1.4, 2.4, 1.2] },
    // Up and out over the mossy shoulders.
    shoulder_l: { at: [-1.95, 10, 3], dir: [-0.5, 1, 0], node: 'body', room: [1.2, 1.4, 1.2] },
    shoulder_r: { at: [1.95, 10, 3], dir: [0.5, 1, 0], node: 'body', room: [1.2, 1.4, 1.2] },
    // Out of each fist, riding its arm (the knuckle upgrades).
    arm_l: { at: [-3.4, 0.8, 3], dir: [-1, 0, 0], node: 'fore_l', room: [1.8, 1, 2] },
    arm_r: { at: [3.4, 0.8, 3], dir: [1, 0, 0], node: 'fore_r', room: [1.8, 1, 2] },
    crown: { at: [0, 7.45, 4.1], dir: [0, 1, 0], node: 'head', room: [1.2, 0.8, 1.2] },
    chest: { at: [0, 9.9, 3.3], dir: [0, 0, 1], node: 'body', room: [1.4, 0.8, 1.4] },
  },
  clips: {
    walk: clip(PIVOTS, walk),
    idle: clip(PIVOTS, idle),
    slam: clip(PIVOTS, slam, ARMS),
    pulse: clip(PIVOTS, pulse),
    sweep: clip(PIVOTS, sweep, ARMS),
    stagger: clip(PIVOTS, stagger),
    hurt: clip(PIVOTS, hurt),
    fall: clip(PIVOTS, [{ t: 0 }, { ...kneeling, t: 0.4 }, lying(1, 'bounce')], LIMBS),
    rise: clip(PIVOTS, [lying(0), kneeling, { t: 1, ease: 'out-back' }], LIMBS),
    rest: clip(PIVOTS, [lying(0), lying(0.5, undefined, 0.08), lying(1)], LIMBS),
  },
  build,
});
