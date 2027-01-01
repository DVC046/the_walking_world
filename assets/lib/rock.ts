// Broken rock (docs/game/compendium/ashen-marches.md#fallen-rocks, #ash-rubble): a round lump cut flat by a few planes,
// as stone splits: broad faces meeting at hard edges, none of them alike, where a turned profile would read as a gem.
import { lathe, type PolyMesh, type Vec3 } from '@ww/assetkit';
import { dcos, dsin, type Rng } from '@ww/shared';

/** A rock of `size` standing on y = 0 with its widest a third of the way up. `cuts`: its split faces; `grain`: how finely it is turned. */
export function rock(rng: Rng, size: Vec3, cuts: number, grain: [segments: number, rings: number]): PolyMesh {
  const [segments, rings] = grain;
  // From the foot, tucked in a little, over the widest to the crown: a unit ball standing a third deep.
  const profile = Array.from({ length: rings + 1 }, (_, j): [number, number] => {
    const a = -0.72 + (Math.PI / 2 + 0.72) * (j / rings);
    return [j === rings ? 0 : dcos(a), dsin(a)];
  });
  const planes = Array.from({ length: cuts }, (_, i) => {
    const yaw = ((i + rng.range(-0.35, 0.35)) / cuts) * Math.PI * 2;
    const up = rng.range(-0.25, 0.95);
    const flat = Math.sqrt(1 - up * up);
    return { n: [flat * dsin(yaw), up, flat * dcos(yaw)] as Vec3, d: rng.range(0.56, 0.8) };
  });
  return lathe(profile, { segments })
    .jitter(rng, [0.05, 0.05, 0.05])
    .map((p) => {
      let [x, y, z] = p;
      for (const { n, d } of planes) {
        const over = x * n[0] + y * n[1] + z * n[2] - d;
        if (over <= 0) continue;
        x -= n[0] * over;
        y -= n[1] * over;
        z -= n[2] * over;
      }
      return [(x * size[0]) / 1.5, y, (z * size[2]) / 1.5];
    })
    .ground()
    .map(([x, y, z]) => [x, (y * size[1]) / 1.5, z]);
}
