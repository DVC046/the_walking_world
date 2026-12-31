// The Screamer's warnings read (card M3.B1) from the client's camera whichever way it faces: before a spit the
// sac swells to half again its size on the screen; before a scream it sinks lower than it stands, then throws
// its head back.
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
const source = discoverAssets(pipelinePaths().assets).sources.find((s) => s.id === 'screamer');
if (!source) throw new Error('no screamer');
const built = buildAsset(await loadAsset(source));
/** The client's camera looks from the south-west: yaw 225 in the sheet's terms (assets/module.test.ts). */
const camera = new Camera({ ...VIEWS.game, yaw: 225 }, [0, 0.8, 0], 1.2, 400, 400);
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
/** Its extent on the screen, in pixels, across and up. */
const extent = (ps: Vec3[], yaw: number) => {
  const s = onScreen(ps, yaw);
  const x = span(s.map((p) => p[0]));
  const y = span(s.map((p) => p[1]));
  return { across: x.high - x.low, up: y.high - y.low };
};
const rise = (ps: Vec3[], yaw: number) =>
  camera.project([0, 0, 0])[1] - span(onScreen(ps, yaw).map((p) => p[1])).low;

it.each(FACINGS)('swells its sac before a spit, facing %f', (yaw) => {
  const idle = extent(posed('idle', 0, 'sac'), yaw);
  const full = extent(posed('spit_wind', 1, 'sac'), yaw);
  expect(full.across / idle.across).toBeGreaterThan(1.5);
  expect(full.up / idle.up).toBeGreaterThan(1.5);
});

it.each(FACINGS)('sinks before a scream, lower on the screen, facing %f', (yaw) => {
  expect(rise(posed('scream_wind', 1), yaw) / rise(posed('idle', 0), yaw)).toBeLessThan(0.92);
});

it('throws its head back to scream', () => {
  const forward = (ps: Vec3[]) => ps.reduce((sum, p) => sum + p[2], 0) / ps.length;
  expect(forward(posed('scream', 0.4, 'head'))).toBeLessThan(forward(posed('idle', 0, 'head')) - 0.15);
});

it('keeps its feet on the ash while it stands and winds up', () => {
  for (const [clip, t] of [
    ['idle', 0.25],
    ['spit_wind', 1],
    ['scream_wind', 1],
  ] as const) {
    const { low } = span(posed(clip, t).map((p) => p[1]));
    expect(low, `${clip} at ${t}`).toBeGreaterThan(-0.12);
  }
});
