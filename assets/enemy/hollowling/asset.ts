// The Hollowling, imported (docs/game/compendium/hollow.md#hollowling, ADR 0027, card M5.B5): the AI draft
// (`draft/characters/hollowling.glb`, a ragged hound rigged by mesh2motion) made into `source/hollowling.glb` by
// `pnpm rework hollowling`. Rigid, as the crowd draws it: everything rides the body (it crumbles whole) but the jaw,
// its mouth bones, which opens on its own hinge. Its violet eyes and cracks glow. The warning reads from above:
// before a bite it rears its front up and back about its hind end and gapes, then lunges low and snaps.
import { defineAsset, type Easing, type Vec3 } from '@ww/assetkit';
import { dsin } from '@ww/shared';
import { poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'jaw'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

/** The body rears about its hind end; the jaw opens about its hinge under the face. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, 0.08, -0.2],
  jaw: [0, 0.25, 0.33],
};
const rig = { nodes: NODES, pivots: PIVOTS, turned: ['jaw'] } as const;
const clip = (frames: Frame[]) => poseClip<NodeName>(rig, frames);
const TAU = Math.PI * 2;

// ── Clips ────────────────────────────────────────────────────────────────────────────────────────────
/** A skitter: the body bobs twice a cycle and rocks side to side, the jaw working. */
const CRAWL_KEYS = 8;
const crawl: Frame[] = Array.from({ length: CRAWL_KEYS + 1 }, (_, i) => {
  const t = i / CRAWL_KEYS;
  const s = dsin(TAU * t);
  return {
    t,
    body: { rotate: [0.06 * s, 0.05, 0.08 * s], translate: [0, -0.015 * Math.abs(s), 0] },
    own: { jaw: { rotate: [0, 0.12 * Math.abs(dsin(2 * TAU * t)), 0] } },
  };
});

/** Reared: the front up and back, the jaw gaping (the warning, held to the strike). */
const reared = (t: number, ease?: Easing): Frame => ({
  t,
  ...(ease && { ease }),
  body: { rotate: [0, -0.55, 0], translate: [0, 0, -0.05] },
  own: { jaw: { rotate: [0, 0.65, 0] } },
});
const bite_wind: Frame[] = [
  { t: 0 },
  reared(0.35, 'out-back'),
  reared(0.8),
  { ...reared(1), body: { rotate: [0, -0.6, 0], translate: [0, 0, -0.06] } },
];

/** From reared, a low lunge forward and a snap of the jaw, then back to rest. */
const bite: Frame[] = [
  reared(0),
  {
    t: 0.25,
    body: { rotate: [0, 0.25, 0], translate: [0, 0, 0.14] },
    own: { jaw: { rotate: [0, 0.5, 0] } },
  },
  {
    t: 0.4,
    body: { rotate: [0, 0.22, 0], translate: [0, 0, 0.15] },
    own: { jaw: { rotate: [0, -0.05, 0] } },
  },
  { t: 1 },
];

/** A flinch: knocked back and up, the jaw slack. */
const hurt: Frame[] = [
  { t: 0 },
  {
    t: 0.15,
    body: { rotate: [0.2, -0.3, 0.15], translate: [0, 0.02, -0.06] },
    own: { jaw: { rotate: [0, 0.35, 0] } },
  },
  { t: 1, ease: 'out-back' },
];

/** Crumbling into ash: it sags, tips and shrinks to a smear on the floor. */
const die: Frame[] = [
  { t: 0 },
  { t: 0.2, body: { rotate: [0, -0.3, 0.2] }, own: { jaw: { rotate: [0, 0.6, 0] } } },
  {
    t: 0.5,
    body: { rotate: [0, 0.15, 0.35], scale: 0.7, translate: [0, -0.03, 0] },
    own: { jaw: { rotate: [0, 0.3, 0], scale: 0.7 } },
  },
  {
    t: 1,
    body: { rotate: [0, 0.1, 0.4], scale: 0.05, translate: [0, -0.09, 0.2] },
    own: { jaw: { scale: 0.05 } },
  },
];

export default defineAsset({
  id: 'hollowling',
  category: 'enemy',
  size: [0.3, 0.5, 0.9],
  slots: ['hollow_flesh', 'glow_eye'],
  nodes: PIVOTS,
  clips: {
    crawl: clip(crawl),
    bite_wind: clip(bite_wind),
    bite: clip(bite),
    hurt: clip(hurt),
    die: clip(die),
  },
  import: {
    slot: 'hollow_flesh',
    glow: { slot: 'glow_eye', hues: [255, 310] },
    node: 'body',
    bones: { hips: 'body', mouth: 'jaw' },
  },
});
