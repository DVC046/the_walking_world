// The Ashen Maw reads (card M3.B1): it stands as wide as the Last Pilgrim's shoulders, and its warnings read
// from the client's camera whichever way it faces: the maul's arms rise over its head, the ring's rear lifts it
// and spreads its arms, the stagger drops it to its knees with the weak points swollen open.
import { buildAsset, rotate, type Vec3 } from '@ww/assetkit';
import {
  Camera,
  discoverAssets,
  loadAsset,
  pipelinePaths,
  poseAt,
  type Tri,
  trianglesOf,
  VIEWS,
} from '@ww/pipeline';
import { expect, it } from 'vitest';
import maw from './asset';

const built = buildAsset(maw);
/** The colossus is imported (card M5.B6): its source through the pipeline. */
const pilgrimSource = discoverAssets(pipelinePaths().assets).sources.find((s) => s.id === 'last_pilgrim');
if (!pilgrimSource) throw new Error('no last_pilgrim');
const pilgrim = await loadAsset(pilgrimSource);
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

it("stands as wide as the colossus's shoulders", () => {
  const colossus = points(trianglesOf(buildAsset(pilgrim).nodes));
  const shoulders = span(colossus.filter((p) => p[1] > 8.5 && p[1] < 11).map((p) => p[0]));
  const own = span(points(trianglesOf(built.nodes)).map((p) => p[0]));
  const ratio = (own.high - own.low) / (shoulders.high - shoulders.low);
  expect(ratio).toBeGreaterThan(0.9);
  expect(ratio).toBeLessThan(1.1);
});

it('raises both fists over its head for the maul', () => {
  const head = span(posed('maul_wind', 1, 'head').map((p) => p[1])).high;
  for (const arm of ['arm_l', 'arm_r'])
    expect(span(posed('maul_wind', 1, arm).map((p) => p[1])).high).toBeGreaterThan(head + 1);
});

it.each(FACINGS)('stands taller on the screen with its arms up for the maul, facing %f', (yaw) => {
  expect(rise(posed('maul_wind', 1), yaw) / rise(walking, yaw)).toBeGreaterThan(1.2);
});

it.each(FACINGS)('rears and spreads for the ring, wider on the screen, facing %f', (yaw) => {
  const reared = posed('ring_wind', 1);
  expect(rise(reared, yaw)).toBeGreaterThan(rise(walking, yaw));
  expect(breadth(reared, yaw) / breadth(walking, yaw)).toBeGreaterThan(1.15);
});

it('falls to its knees staggered, the weak points swollen open', () => {
  const top = (ps: Vec3[]) => span(ps.map((p) => p[1])).high;
  expect(top(posed('stagger', 0.5))).toBeLessThan(0.85 * top(walking));
  const pose = poseAt(built, 'stagger', 0.5);
  for (const node of ['weak_l', 'weak_r']) expect(pose[node]?.scale?.[0]).toBeGreaterThan(1.5);
});
