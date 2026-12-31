// The Screamer, imported (docs/game/compendium/hollow.md#screamer, ADR 0027, card M5.B5): the AI draft
// (`draft/characters/screamer.glb`, a stilt-legged thing with a long neck and a tail, rigged by mesh2motion) made into
// `source/screamer.glb` by `pnpm rework screamer`, the Hollow that keeps its distance and spits. Rigid, as the crowd
// draws it: the legs and the tail ride the body, whose pivot is on the ash between the feet, so a sway leaves the feet
// where they stand; the neck turns about its base; its head, a dark flower round a violet light (`glow_hollow`), is the
// sac that swells, carried by the neck's turn (`neck`). The warnings read from above: before a spit the flower swells
// and draws back (`spit_wind`), before a scream it sinks, the neck tucked and the flower full (`scream_wind`), then
// throws its head back (`scream`).
import { defineAsset, type Easing, rotate, type Vec3 } from '@ww/assetkit';
import { dcos, dsin } from '@ww/shared';
import { type Change, poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'head', 'sac'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

/**
 * The body sways about the ash between its feet; the neck turns at its base, the flower of a head (the sac) swells about
 * its middle (the draft's joints, `pnpm rework screamer`).
 */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, 0, 0],
  head: [0, 1.19, 0.49],
  sac: [0, 1.4, 0.75],
};
const SAC_FROM_NECK: Vec3 = [0, PIVOTS.sac[1] - PIVOTS.head[1], PIVOTS.sac[2] - PIVOTS.head[2]];

/** The neck's change and the flower's: it rides the neck's turn and shift, swelling (and shifting) on top. */
function neck(head: Change, sac: Change = {}): { head: Change; sac: Change } {
  const turn = head.rotate ?? [0, 0, 0];
  const carried = rotate(SAC_FROM_NECK, ...turn);
  const shift = (k: 0 | 1 | 2) =>
    carried[k] - SAC_FROM_NECK[k] + (head.translate?.[k] ?? 0) + (sac.translate?.[k] ?? 0);
  return {
    head,
    sac: {
      ...sac,
      rotate: [
        turn[0] + (sac.rotate?.[0] ?? 0),
        turn[1] + (sac.rotate?.[1] ?? 0),
        turn[2] + (sac.rotate?.[2] ?? 0),
      ],
      translate: [shift(0), shift(1), shift(2)],
    },
  };
}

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
    own: neck({ rotate: [0.12 * s, 0.08 * c, 0] }, { scale: 1 + 0.08 * Math.abs(s) }),
  };
});

/** Drawing back to spit: the sac swells and the head pulls up and back, held. */
const drawn = (t: number, swell: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, -0.08, 0] },
  own: neck({ rotate: [0, -0.5, 0], translate: [0, 0, -0.04] }, { scale: swell }),
});
const spit_wind: Frame[] = [{ t: 0 }, drawn(0.35, 1.45, 'out-back'), drawn(0.7, 1.7), drawn(1, 2)];

/** The spit: the head jerks forward and down, the sac empties, then it settles. */
const spit: Frame[] = [
  drawn(0, 2),
  {
    t: 0.2,
    body: { rotate: [0, 0.1, 0] },
    own: neck({ rotate: [0, 0.55, 0], translate: [0, 0, 0.08] }, { scale: 0.7 }),
  },
  { t: 1, ease: 'out-back' },
];

/** How far the body's squash brings the neck down (the rig carries a pivot through turns and shifts, not scale). */
const SUNK = (1 - 0.72) * PIVOTS.head[1];
/** Gathering a scream: sunk on its stilts, the neck curled down, the sac full. */
const gathered = (t: number, swell: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, 0.12, 0], scale: [1.05, 0.72, 0.8] },
  own: neck({ rotate: [0, 0.3, 0], translate: [0, -SUNK, -0.12] }, { scale: swell }),
});
const scream_wind: Frame[] = [
  { t: 0 },
  gathered(0.4, 1.15, 'out-back'),
  gathered(0.75, 1.25),
  gathered(1, 1.4),
];

/** The scream: the head thrown back to the sky, the body rearing, held, then down. */
const thrown = (t: number): Frame => ({
  t,
  body: { rotate: [0, -0.15, 0], translate: [0, 0.04, 0] },
  own: neck({ rotate: [0, -1.05, 0] }, { scale: 1.25 }),
});
const scream: Frame[] = [gathered(0, 1.4), { ...thrown(0.15), ease: 'out-back' }, thrown(0.7), { t: 1 }];

/** A flinch: knocked back on its stilts, the neck whipping. */
const hurt: Frame[] = [
  { t: 0 },
  {
    t: 0.15,
    body: { rotate: [0.1, -0.14, 0.08] },
    own: neck({ rotate: [-0.2, -0.45, 0] }, { scale: 0.85 }),
  },
  { t: 1, ease: 'out-back' },
];

/** Buckling on its stilts, the neck dropping, crumbling into ash. */
const die: Frame[] = [
  { t: 0 },
  {
    t: 0.3,
    body: { rotate: [0, 0.1, 0.25], translate: [0, -0.1, 0], scale: [1.1, 0.85, 1.1] },
    own: neck({ rotate: [0, 0.9, 0], translate: [0, -0.15, 0] }, { scale: 0.8 }),
  },
  {
    t: 0.6,
    body: { rotate: [0, 0.15, 0.6], translate: [0, -0.3, 0], scale: [1.1, 0.5, 1.1] },
    own: neck({ rotate: [0, 1.2, 0], translate: [0, -0.5, 0], scale: 0.7 }, { scale: 0.5 }),
  },
  {
    t: 1,
    body: { rotate: [0, 0.2, 0.8], translate: [0, -0.35, 0], scale: 0.05 },
    own: neck({ translate: [0, -0.95, 0], scale: 0.05 }, { scale: 0.05 }),
  },
];

export default defineAsset({
  id: 'screamer',
  category: 'enemy',
  size: [0.5, 1.6, 2],
  slots: ['hollow_flesh', 'glow_hollow'],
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
  import: {
    slot: 'hollow_flesh',
    glow: { slot: 'glow_hollow', hues: [255, 320] },
    node: 'body',
    // The neck from its base; the flower of a head (its petals and its light) is the sac that swells.
    bones: {
      spine_4: 'head',
      front_scapula_l: 'body',
      front_scapula_r: 'body',
      ribcage_front: 'body',
      head: 'sac',
    },
  },
});
