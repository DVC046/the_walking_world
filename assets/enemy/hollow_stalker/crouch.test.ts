// The stalker's crouch reads (card M2.B2): held in `leap_wind`, it is much lower than when it stalks, in the
// world and on the screen from the client's camera whichever way it faces, and its folded legs keep its
// feet on the ash (neither sunk into it nor lifted off it) through the whole warning.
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

/** Imported (card M5.B5): its source and texture through the pipeline. */
const source = discoverAssets(pipelinePaths().assets).sources.find((s) => s.id === 'hollow_stalker');
if (!source) throw new Error('no hollow_stalker');
const built = buildAsset(await loadAsset(source));
/** The client's camera looks from the south-west: yaw 225 in the sheet's terms (assets/module.test.ts). */
const camera = new Camera({ ...VIEWS.game, yaw: 225 }, [0, 1, 0], 2, 400, 400);
const FACINGS = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2);

const points = (tris: Tri[]): Vec3[] => tris.flatMap((tri) => tri.p);
const span = (values: number[]) => ({ low: Math.min(...values), high: Math.max(...values) });
const posed = (clip: string, t: number) => points(trianglesOf(built.nodes, poseAt(built, clip, t)));
/** How far it rises on the screen above the spot it stands on, in pixels, turned to face `yaw`. */
const rise = (ps: Vec3[], yaw: number) => {
  const top = span(ps.map((p) => camera.project(rotate(p, yaw))[1])).low;
  return camera.project([0, 0, 0])[1] - top;
};

const standing = points(trianglesOf(built.nodes));
const stalking = posed('stalk', 0);

it('crouches to under three quarters of its height in the world', () => {
  const top = span(posed('leap_wind', 0.8).map((p) => p[1])).high;
  expect(top).toBeLessThan(0.75 * span(stalking.map((p) => p[1])).high);
  expect(top).toBeLessThan(0.75 * span(standing.map((p) => p[1])).high);
});

it.each(FACINGS)('stands lower on the screen crouched, facing %f', (yaw) => {
  const ratio = rise(posed('leap_wind', 0.8), yaw) / rise(stalking, yaw);
  expect(ratio).toBeLessThan(0.85);
});

it('keeps its feet on the ash through the warning', () => {
  for (const t of [0, 0.3, 0.55, 0.8, 1]) {
    const { low } = span(posed('leap_wind', t).map((p) => p[1]));
    expect(low, `at ${t}`).toBeGreaterThan(-0.03);
    expect(low, `at ${t}`).toBeLessThan(0.03);
  }
});
