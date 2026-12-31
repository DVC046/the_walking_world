// The Ashen Maw reads (card M3.B1; imported, card M5.B7): it stands about as wide as the Last Pilgrim's shoulders, and
// its warnings read from the client's camera whichever way it faces: the maul's rear lifts its forelegs high before it,
// the ring's half rear spreads them wide, the stagger drops its chest with the weak points swollen open.
import { buildAsset, rotate, type Vec3 } from '@ww/assetkit';
import {
  Camera,
  discoverAssets,
  loadAsset,
  pipelinePaths,
  poseAt,
  skinJoints,
  type Tri,
  trianglesOf,
  VIEWS,
} from '@ww/pipeline';
import { expect, it } from 'vitest';

/** Imported, as the colossus is: both sources through the pipeline. */
const load = async (id: string) => {
  const source = discoverAssets(pipelinePaths().assets).sources.find((s) => s.id === id);
  if (!source) throw new Error(`no ${id}`);
  return buildAsset(await loadAsset(source));
};
const built = await load('ashen_maw');
const pilgrim = await load('last_pilgrim');
const joints = skinJoints(built.info.nodes);
/** The client's camera looks from the south-west: yaw 225 in the sheet's terms (assets/module.test.ts). */
const camera = new Camera({ ...VIEWS.game, yaw: 225 }, [0, 2.5, 0], 6, 400, 400);
const FACINGS = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2);

const points = (tris: Tri[]): Vec3[] => tris.flatMap((tri) => tri.p);
const span = (values: number[]) => ({ low: Math.min(...values), high: Math.max(...values) });
const posed = (clip: string, t: number, only?: string) =>
  points(
    trianglesOf(
      built.nodes.filter((n) => only === undefined || n.name === only),
      poseAt(built, clip, t),
      undefined,
      joints,
    ),
  );
const onScreen = (ps: Vec3[], yaw: number) => ps.map((p) => camera.project(rotate(p, yaw)));
/** How far it rises on the screen above the spot it stands on, in pixels, turned to face `yaw`. */
const rise = (ps: Vec3[], yaw: number) =>
  camera.project([0, 0, 0])[1] - span(onScreen(ps, yaw).map((p) => p[1])).low;
const breadth = (ps: Vec3[], yaw: number) => {
  const { low, high } = span(onScreen(ps, yaw).map((p) => p[0]));
  return high - low;
};

const walking = posed('walk', 0);

it("stands about as wide as the colossus's shoulders", () => {
  const colossus = points(trianglesOf(pilgrim.nodes, {}, undefined, skinJoints(pilgrim.info.nodes)));
  const shoulders = span(colossus.filter((p) => p[1] > 8.5 && p[1] < 11).map((p) => p[0]));
  const own = span(points(trianglesOf(built.nodes, {}, undefined, joints)).map((p) => p[0]));
  const ratio = (own.high - own.low) / (shoulders.high - shoulders.low);
  expect(ratio).toBeGreaterThan(0.8);
  expect(ratio).toBeLessThan(1.25);
});

const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1] as number;

it('rears for the maul, both forelegs lifted high off the ash before it', () => {
  for (const arm of ['arm_l', 'arm_r']) {
    const height = (clip: string, t: number) => median(posed(clip, t, arm).map((p) => p[1]));
    expect(height('maul_wind', 1) - height('walk', 0)).toBeGreaterThan(1);
  }
});

// Facing the camera (π) the rear lifts the forelegs toward it, and the tail it lowers was its outline's top: the test
// above holds that facing.
it.each(FACINGS.filter((yaw) => yaw !== Math.PI))(
  'stands taller on the screen reared for the maul, facing %f',
  (yaw) => {
    expect(rise(posed('maul_wind', 1), yaw) / rise(walking, yaw)).toBeGreaterThan(1.1);
  },
);

// Its half rear is read by the spread: facing the camera it lowers the tail, as the maul's does.
it.each(FACINGS)('spreads its forelegs for the ring, wider on the screen, facing %f', (yaw) => {
  expect(breadth(posed('ring_wind', 1), yaw) / breadth(walking, yaw)).toBeGreaterThan(1.15);
});

it('drops its chest staggered, the weak points swollen open', () => {
  const chest = (ps: Vec3[]) => span(ps.map((p) => p[1])).high;
  expect(chest(posed('stagger', 0.5, 'head'))).toBeLessThan(chest(posed('walk', 0, 'head')) - 0.5);
  const pose = poseAt(built, 'stagger', 0.5);
  for (const node of ['weak_l', 'weak_r']) expect(pose[node]?.scale?.[0]).toBeGreaterThan(1.5);
});
