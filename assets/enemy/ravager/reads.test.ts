// The Ravager's warning reads (card M5.B11) at 64 px, from the client's camera whichever way it faces: before a
// charge it bows, head to the ash, and throws its forelegs out wide, so its outline grows across the screen past
// every moment of its run (when it only sank it read as the run). Its feet stay on the ash meanwhile.
import { buildAsset, rotate, type Vec3 } from '@ww/assetkit';
import { Camera, discoverAssets, loadAsset, pipelinePaths, poseAt, trianglesOf, VIEWS } from '@ww/pipeline';
import { expect, it } from 'vitest';

/** Imported (card M5.B5): its source and texture through the pipeline. */
const source = discoverAssets(pipelinePaths().assets).sources.find((s) => s.id === 'ravager');
if (!source) throw new Error('no ravager');
const built = buildAsset(await loadAsset(source));
/** The client's camera (yaw 225 in the sheet's terms), framing the asset as the sheet's 64 px moments do (states.ts). */
const [W, H, D] = built.info.size;
const camera = new Camera({ ...VIEWS.game, yaw: 225 }, [0, H / 2, 0], 0.56 * Math.hypot(W, H, D), 64, 64);
const FACINGS = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2);
/** The run's moments, as the sheet shows them; the wind-up's held crouch, its claw down and lifted. */
const RUN = [0, 0.2, 0.4, 0.6, 0.8, 1];
const HELD = [0.45, 0.6, 1];

const posed = (clip: string, t: number, only?: readonly string[]): Vec3[] =>
  trianglesOf(
    built.nodes.filter((n) => only === undefined || only.includes(n.name ?? '')),
    poseAt(built, clip, t),
  ).flatMap((tri) => tri.p);
/** Its outline's width on the screen, in pixels of the 64 px moment. */
const across = (ps: Vec3[], yaw: number) => {
  const xs = ps.map((p) => camera.project(rotate(p, yaw))[0]);
  return Math.max(...xs) - Math.min(...xs);
};
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const span = (values: number[]) => Math.max(...values) - Math.min(...values);

it.each(FACINGS)('grows wider on the screen than at any moment of its run, facing %f', (yaw) => {
  const run = Math.max(...RUN.map((t) => across(posed('run', t), yaw)));
  for (const t of HELD) expect(across(posed('charge_wind', t), yaw) / run, `at ${t}`).toBeGreaterThan(1.08);
});

it('throws its forelegs out wide', () => {
  const claws = ['claw_l', 'claw_r'] as const;
  const run = Math.max(...RUN.map((t) => span(posed('run', t, claws).map((p) => p[0]))));
  for (const t of HELD)
    expect(span(posed('charge_wind', t, claws).map((p) => p[0])) / run).toBeGreaterThan(2);
});

it('bows its head to the ash', () => {
  const height = (clip: string, t: number) => mean(posed(clip, t, ['head']).map((p) => p[1]));
  const run = Math.min(...RUN.map((t) => height('run', t)));
  for (const t of HELD) expect(height('charge_wind', t) / run, `at ${t}`).toBeLessThan(0.45);
});

it('keeps its feet on the ash while it runs, winds up and charges', () => {
  for (const [clip, t] of [
    ...RUN.map((t) => ['run', t] as const),
    ...RUN.map((t) => ['charge', t] as const),
    ...HELD.map((t) => ['charge_wind', t] as const),
  ]) {
    const low = Math.min(...posed(clip, t).map((p) => p[1]));
    expect(low, `${clip} at ${t}`).toBeGreaterThan(-0.12);
  }
});
