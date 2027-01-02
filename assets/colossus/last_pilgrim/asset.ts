// The Last Pilgrim, imported (docs/game/compendium/colossus.md#the-last-pilgrim, ADR 0027, card M5.B6): the AI draft of
// its redesign, a knuckle-walking guardian of mossy stone with teal crystals on its shoulders, a glowing chest and a ruined
// temple on its back, made into `source/last_pilgrim.glb` by `pnpm rework last_pilgrim`. Of its two rigs (mesh2motion's
// horse) `last_pilgrim.rig-2.glb` is taken: the first turned the skeleton across the body (one side's fore and hind legs
// on the two fists), the second stands it along it, each limb in its own. Contract first: the rig only cuts the mesh onto
// the nodes and poses it so that its four feet stand on the data's places (`colossi/last_pilgrim.json`, feet.test.ts):
// the arms brought in under the shoulders and a little forward, the hind legs back and out, fists and soles kept flat.
// The draft's left (+x) is the contract's right. The clips are whole key poses (pose.ts) the client stretches and blends.
import { defineAsset, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { clip, type Frame, type NodeName } from './pose';

/** The data's feet (x, z) and the limbs that stand on them: hind at z −3, fore at z +3. */
export const FEET: Record<'fore_l' | 'fore_r' | 'leg_l' | 'leg_r', [number, number]> = {
  leg_l: [-2.2, -3],
  fore_l: [-2.4, 3],
  leg_r: [2.2, -3],
  fore_r: [2.4, 3],
};

/**
 * The joints each node turns from (the draft's, `pnpm rework last_pilgrim`): the hips carry the torso. The hind legs turn
 * lower than the draft's hip joints (7.86 m), in the thighs: the sanctuary's Legs stands apart from its Back there.
 */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0.04, 9.09, -1.36],
  head: [0.04, 8, 1.5],
  fore_l: [-3.07, 10.1, 0.43],
  fore_r: [3.3, 10.1, 0.31],
  leg_l: [-1.59, 6.6, -2.54],
  leg_r: [1.43, 6.6, -2.65],
  core: [0, 5.8, 1.6],
};

/** Shoulder to knuckles, hip to sole: what a limb's swing lifts the far end by. */
const ARM = Math.hypot(PIVOTS.fore_r[1], PIVOTS.fore_r[2] - FEET.fore_r[1]);
const LEG = Math.hypot(PIVOTS.leg_r[1], PIVOTS.leg_r[2] - FEET.leg_r[1]);

/** The core is the chest's glowing plates: it swells a third as far as the clips say (they were written for a gem). */
const swell = (k: number) => ({ scale: 1 + (k - 1) / 3 });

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
  { t: 0.25, own: { head: { rotate: [0.06, -0.02, 0] }, core: swell(1.06) } },
  {
    t: 0.5,
    body: { translate: [0, 0.1, 0] },
    own: { head: { rotate: [0, -0.04, 0] }, core: swell(1.12) },
  },
  { t: 0.75, own: { head: { rotate: [-0.06, -0.02, 0] }, core: swell(1.06) } },
  { t: 1 },
];

/**
 * Both fists rise high over its head as it rears on its hind legs, then fall together (the arms leave the flanks they are
 * fused to: `import.blend`, card M5.B12).
 */
const raised = { rotate: [0, -2.1, 0] as Vec3 };
const struck = { rotate: [0, -0.3, 0] as Vec3 };
const slam: Frame[] = [
  { t: 0 },
  {
    t: 0.5,
    body: { rotate: [0, -0.22, 0], translate: [0, 0.2, 0] },
    own: { head: { rotate: [0, -0.25, 0] }, core: swell(1.2), fore_l: raised, fore_r: raised },
  },
  {
    t: 0.6,
    body: { rotate: [0, -0.24, 0], translate: [0, 0.25, 0] },
    own: {
      head: { rotate: [0, -0.3, 0] },
      core: swell(1.25),
      fore_l: { rotate: [0, -2.25, 0] },
      fore_r: { rotate: [0, -2.25, 0] },
    },
  },
  {
    t: 0.7,
    body: { rotate: [0, 0.1, 0], translate: [0, -0.2, 0] },
    own: { head: { rotate: [0, 0.12, 0] }, core: swell(1.4), fore_l: struck, fore_r: struck },
  },
  {
    t: 0.8,
    body: { rotate: [0, 0.07, 0], translate: [0, -0.15, 0] },
    own: { head: { rotate: [0, 0.08, 0] }, core: swell(1.2), fore_l: struck, fore_r: struck },
  },
  { t: 1, ease: 'out-back' },
];

/** The core flares and the body straightens, the head lifted. */
const pulse: Frame[] = [
  { t: 0 },
  {
    t: 0.3,
    body: { rotate: [0, -0.1, 0], translate: [0, 0.3, 0] },
    own: { head: { rotate: [0, -0.18, 0] }, core: swell(1.7) },
  },
  {
    t: 0.5,
    body: { rotate: [0, -0.1, 0], translate: [0, 0.3, 0] },
    own: { head: { rotate: [0, -0.15, 0] }, core: swell(1.55) },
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
    core: swell(0.8),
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
    own: { head: { rotate: [0.1, -0.2, 0] }, core: swell(1.3) },
  },
  { t: 0.35, body: { rotate: [0, 0.03, -0.02] }, own: { head: { rotate: [0, 0.05, 0] } } },
  { t: 1, ease: 'out-back' },
];

/**
 * At rest: sunk to its elbows and its belly in the ash, the head bowed; waking, it draws itself out of the ground. Its
 * limbs stay by its sides: laid out or stretched forward they tore the skin they are fused to, and a resting giant is
 * looked at from nearby.
 */
const lying = (t: number, ease?: Frame['ease'], breath = 0): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.07, 0], translate: [0, -3.3 + breath, 0] },
  own: {
    head: { rotate: [0, 0.2, 0] },
    core: swell(0.85 + breath),
    fore_l: { rotate: [0, -0.07, 0] },
    fore_r: { rotate: [0, -0.07, 0] },
    leg_l: { rotate: [0, -0.07, 0] },
    leg_r: { rotate: [0, -0.07, 0] },
  },
});
/** Halfway down or up: in the ash to its knees, one shoulder first. */
const kneeling: Frame = {
  t: 0.45,
  body: { rotate: [0, 0.06, 0.06], translate: [0, -1.5, 0] },
  own: {
    head: { rotate: [0, 0.2, 0] },
    core: swell(0.9),
    fore_l: { rotate: [0, -0.1, 0] },
    fore_r: { rotate: [0, -0.06, 0] },
  },
};
const LIMBS: NodeName[] = ['fore_l', 'fore_r', 'leg_l', 'leg_r'];
const ARMS: NodeName[] = ['fore_l', 'fore_r'];

/** The arms in under the shoulders and forward, the hind legs back and out; each wrist and ankle turned back flat. */
const ARM_IN = { l: [0.1, 0.245, 0], r: [0.1, 0.222, 0] };
const LEG_OUT = { l: [0.185, 0.107, 0.05], r: [0.185, 0.14, 0.05] };
/** The draft's `_l` side (+x, the contract's right) turns about z one way, its `_r` the other. */
function stance(): Record<string, Vec3> {
  const pose: Record<string, Vec3> = {};
  for (const [side, sign] of [
    ['l', 1],
    ['r', -1],
  ] as const) {
    const [forward, inward, elbow] = ARM_IN[side];
    const [back, out, knee] = LEG_OUT[side];
    pose[`front_scapula_${side}`] = [-forward, 0, -sign * inward];
    pose[`front_leg_lower_${side}`] = [elbow, 0, 0];
    pose[`front_leg_ankle_${side}`] = [forward - elbow, 0, sign * inward];
    pose[`back_leg_upper_${side}`] = [back, 0, sign * out];
    pose[`back_leg_lower_${side}`] = [knee, 0, 0];
    pose[`back_leg_ankle_${side}`] = [-back - knee, 0, -sign * out];
  }
  return pose;
}

export default defineAsset({
  id: 'last_pilgrim',
  category: 'colossus',
  // 8.3 u wide (the shoulders' crystals), 12.07 u high at the shrine's pediment (the height fits it), 8.5 u long.
  size: [8.3, 12.1, 9],
  slots: ['stone', 'glow_core'],
  nodes: PIVOTS,
  sockets: {
    // Side by side on the flat of the back between the shrine and the rump.
    back_1: { at: [-0.8, 9, -2], dir: [0, 1, 0], node: 'body', room: [1.6, 2.4, 1.2] },
    back_2: { at: [0.8, 9, -2], dir: [0, 1, 0], node: 'body', room: [1.6, 2.4, 1.2] },
    // The shrine's step before its arch.
    back_shrine: { at: [0, 9.5, 0.9], dir: [0, 1, 0], node: 'body', room: [1.4, 2.4, 1.2] },
    // Up and out over the crystals of each shoulder.
    shoulder_l: { at: [-3, 9.4, 1], dir: [-0.5, 1, 0], node: 'body', room: [1.2, 1.4, 1.2] },
    shoulder_r: { at: [3, 9.4, 1], dir: [0.5, 1, 0], node: 'body', room: [1.2, 1.4, 1.2] },
    // Out of the outer face of each fist, riding its arm (the knuckle upgrades).
    arm_l: { at: [-3.4, 0.9, 2.95], dir: [-1, 0, 0], node: 'fore_l', room: [1.8, 1, 2] },
    arm_r: { at: [3.45, 0.9, 2.95], dir: [1, 0, 0], node: 'fore_r', room: [1.8, 1, 2] },
    crown: { at: [0, 9.4, 1.9], dir: [0, 1, 0], node: 'head', room: [1.2, 0.8, 1.2] },
    // Before the glowing plates of the chest.
    chest: { at: [0, 5.8, 2.3], dir: [0, 0, 1], node: 'body', room: [1.4, 0.8, 1.4] },
    // Out of the outer face of each hind knee, riding its leg (the sanctuary's Legs; the legs' upgrades after the MVP).
    knee_l: { at: [-2.7, 3.3, -2.8], dir: [-1, 0, 0], node: 'leg_l', room: [1.2, 1.6, 1.6] },
    knee_r: { at: [2.7, 3.3, -2.9], dir: [1, 0, 0], node: 'leg_r', room: [1.2, 1.6, 1.6] },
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
  import: {
    draft: 'characters/last_pilgrim.rig-2.glb',
    slot: 'stone',
    glow: { slot: 'glow_core', hues: [150, 205] },
    node: 'body',
    smooth: true,
    // The rig fuses each arm to its flank from the shoulder to the hip: carved, every limb is a closed stone of its own,
    // its shoulder or hip reaching in under the body's, and the faces behind a raised arm are stone too.
    carve: {
      voxel: 0.05,
      holes: 0.3,
      // Before the pose: the arms part from the chest along its flanks, the legs below the hips.
      cut: {
        fore_l: [
          [-0.936, 0, 0.351, 1.53],
          [-1, 0, 0, 1.35],
          [0, 0.2425, 0.97, -0.485],
        ],
        fore_r: [
          [0.936, 0, 0.351, 1.53],
          [1, 0, 0, 1.35],
          [0, 0.2425, 0.97, -0.485],
        ],
        leg_l: [
          [-0.77, -0.64, 0, -1.98],
          [-1, 0, 0, 0.3],
          [0, 0, -1, 0.9],
          [0.98, -0.196, 0, -3.04],
        ],
        leg_r: [
          [0.77, -0.64, 0, -1.98],
          [1, 0, 0, 0.5],
          [0, 0, -1, 0.9],
          [-0.98, -0.196, 0, -3.04],
        ],
      },
      joints: {
        fore_l: [{ at: [-1.8, 8.3, 0.3], radius: 1.3 }],
        fore_r: [{ at: [1.8, 8.3, 0.3], radius: 1.3 }],
        leg_l: [{ at: [-1.25, 5, -2.3], radius: 1.2 }],
        leg_r: [{ at: [1.25, 5, -2.3], radius: 1.2 }],
        head: [{ at: [0, 8, 1.3], radius: 0.8 }],
      },
    },
    pose: stance(),
    feet: FEET,
    shift: [-0.05, 0, 0.02],
    texture: 2048,
    triangles: 30_000,
    regions: {
      // The chest's glowing plates, then the whole head down to its beard's tip (its bones hold only the brow).
      core: { min: [-1.3, 4.2, 0.9], max: [1.3, 7.2, 2.2], fade: 0.5 },
      head: { min: [-1.1, 6.3, 1.4], max: [1.1, 9.7, 2.9], fade: 0.4 },
    },
    bones: {
      hips: 'body',
      spine_5: 'head',
      front_scapula_l: 'fore_r',
      front_scapula_r: 'fore_l',
      back_leg_pelvis_l: 'body',
      back_leg_pelvis_r: 'body',
      back_leg_upper_l: 'leg_r',
      back_leg_upper_r: 'leg_l',
    },
  },
});
