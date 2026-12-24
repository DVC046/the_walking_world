// The Hollowling, simple (docs/game/compendium/hollow.md#hollowling, card M1.B1): the "Now" of its entry.
// A low spiky lump of ash 0.7 m long: a squashed icosahedron for a body, five spikes raked back along its
// spine, four stub legs splayed under it, a wedge of a jaw hinged under its front and two glowing eyes.
// Everything rides the body (it crumbles whole); the jaw opens on its own hinge. The warning reads from
// above: before a bite it rears its front up and back and gapes, then lunges low and snaps.
import { cone, cylinder, defineAsset, type Easing, PolyMesh, type Vec3 } from '@ww/assetkit';
import { dsin } from '@ww/shared';
import { poseClip, type Frame as RigFrame } from '../../lib/pose';

const NODES = ['body', 'jaw'] as const;
type NodeName = (typeof NODES)[number];
type Frame = RigFrame<NodeName>;

/** The body rears about its hind end; the jaw opens about its hinge under the face. */
const PIVOTS: Record<NodeName, Vec3> = {
  body: [0, 0.1, -0.2],
  jaw: [0, 0.17, 0.14],
};
/** The lump: its centre and its half extents (wide, tall, long). */
const LUMP: { at: Vec3; half: Vec3 } = { at: [0, 0.27, -0.01], half: [0.25, 0.17, 0.29] };
/** The spikes along the spine, front to back: [z, height, how far raked back]. */
const SPIKES: [number, number, number][] = [
  [0.12, 0.17, -0.55],
  [0.02, 0.2, -0.7],
  [-0.09, 0.19, -0.8],
  [-0.19, 0.15, -0.95],
];
/** The side spikes, one pair over the shoulders: [x, z, height, splay]. */
const SIDE_SPIKE: [number, number, number, number] = [0.13, -0.02, 0.14, 0.75];
/** The legs: [x, z] of each hip on the left; the right mirrors them. */
const FEET: [number, number][] = [
  [-0.13, 0.13],
  [-0.12, -0.16],
];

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

// ── The model ────────────────────────────────────────────────────────────────────────────────────────
/** A unit icosahedron, its faces counter-clockwise seen from outside. */
function icosahedron(): PolyMesh {
  const g = (1 + Math.sqrt(5)) / 2;
  const raw: Vec3[] = [
    [-1, g, 0],
    [1, g, 0],
    [-1, -g, 0],
    [1, -g, 0],
    [0, -1, g],
    [0, 1, g],
    [0, -1, -g],
    [0, 1, -g],
    [g, 0, -1],
    [g, 0, 1],
    [-g, 0, -1],
    [-g, 0, 1],
  ];
  const r = Math.hypot(1, g);
  const faces = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];
  return new PolyMesh(
    raw.map(([x, y, z]) => [x / r, y / r, z / r]),
    faces,
  );
}

export default defineAsset({
  id: 'hollowling',
  category: 'enemy',
  size: [0.7, 0.6, 0.7],
  slots: ['hollow_flesh', 'glow_eye'],
  nodes: PIVOTS,
  clips: {
    crawl: clip(crawl),
    bite_wind: clip(bite_wind),
    bite: clip(bite),
    hurt: clip(hurt),
    die: clip(die),
  },
  build({ m }) {
    const body = (poly: PolyMesh, slot: 'hollow_flesh' | 'glow_eye' = 'hollow_flesh') =>
      m.part(poly, { slot, node: 'body' });

    // The lump, squashed low and long, its top turned a little so the spine is a ridge.
    body(icosahedron().rotate(0.3).scale(LUMP.half).translate(LUMP.at));
    // The spikes raked back along the spine, and a pair splayed over the shoulders.
    for (const [z, height, rake] of SPIKES) {
      const top = LUMP.at[1] + LUMP.half[1] * (1 - (z / LUMP.half[2]) ** 2) ** 0.5 - 0.04;
      body(
        cone(0.05, height, 4)
          .rotate(Math.PI / 4)
          .rotate(0, rake)
          .translate([0, top, z]),
      );
    }
    const [sx, sz, sh, splay] = SIDE_SPIKE;
    body(
      cone(0.04, sh, 4)
        .rotate(Math.PI / 4)
        .rotate(0, -0.4, splay)
        .translate([-sx, LUMP.at[1] + 0.09, sz])
        .symmetric('x'),
    );
    // The stub legs, splayed out from under the lump to the floor.
    for (const [x, z] of FEET)
      body(
        cylinder(0.05, 0.032, 0.22, 4)
          .rotate(Math.PI / 4)
          .rotate(0, 0, Math.PI - 0.55)
          .translate([x, 0.18, z])
          .map(([px, py, pz]) => [px, Math.max(py, 0), pz])
          .symmetric('x'),
      );
    // The eyes, two embers on the brow.
    body(
      cylinder(0.03, 0.025, 0.03, 4)
        .rotate(Math.PI / 4)
        .rotate(0, Math.PI / 2)
        .translate([0.075, 0.33, 0.215])
        .symmetric('x'),
      'glow_eye',
    );

    // The jaw: a wedge under the face, from its hinge forward to the chin.
    const [, jy, jz] = PIVOTS.jaw;
    m.part(
      new PolyMesh(
        [
          [-0.12, jy + 0.02, jz - 0.02],
          [0.12, jy + 0.02, jz - 0.02],
          [0.07, jy + 0.03, jz + 0.2],
          [-0.07, jy + 0.03, jz + 0.2],
          [-0.11, jy - 0.07, jz - 0.02],
          [0.11, jy - 0.07, jz - 0.02],
          [0.04, jy - 0.02, jz + 0.19],
          [-0.04, jy - 0.02, jz + 0.19],
        ],
        [
          [0, 3, 2, 1],
          [4, 5, 6, 7],
          [3, 7, 6, 2],
          [0, 1, 5, 4],
          [0, 4, 7, 3],
          [1, 2, 6, 5],
        ],
      ),
      { slot: 'hollow_flesh', node: 'jaw' },
    );
  },
});
