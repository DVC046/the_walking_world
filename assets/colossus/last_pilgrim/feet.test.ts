// The Last Pilgrim's feet stand on the data's four places (card M0.B4: within 0.1 u), so the footfalls
// the simulation lands are where the model's fists and soles touch the ground; and its walk lifts them
// in the lateral order, left hind, left fore, right hind, right fore (docs/game/04-colossus.md#walking).
import { readFileSync } from 'node:fs';
import { buildAsset } from '@ww/assetkit';
import { expect, it } from 'vitest';
import pilgrim, { FEET } from './asset';

const data = JSON.parse(
  readFileSync(
    new URL('../../../packages/game-data/data/colossi/last_pilgrim.json', import.meta.url),
    'utf8',
  ),
) as { feet: { x: number; z: number; radius: number }[] };
const built = buildAsset(pilgrim);

/** The centre of what a limb's node touches the floor with, in the asset's space. */
function contact(name: string): [number, number] {
  const node = built.nodes.find((n) => n.name === name);
  if (!node) throw new Error(`no node '${name}'`);
  const xs: number[] = [];
  const zs: number[] = [];
  for (const { mesh } of node.meshes)
    for (let i = 0; i < mesh.positions.length; i += 3) {
      if ((mesh.positions[i + 1] as number) + node.pivot[1] > 0.05) continue;
      xs.push((mesh.positions[i] as number) + node.pivot[0]);
      zs.push((mesh.positions[i + 2] as number) + node.pivot[2]);
    }
  expect(xs.length, `'${name}' touches the floor`).toBeGreaterThan(0);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
}

it('stands its four limbs on the data’s feet, each foot on one limb, within 0.1 u', () => {
  expect(data.feet).toHaveLength(4);
  const limbs = Object.keys(FEET);
  const taken = new Set<string>();
  for (const foot of data.feet) {
    const nearest = limbs
      .map((name) => {
        const [x, z] = contact(name);
        return { name, off: Math.hypot(x - foot.x, z - foot.z) };
      })
      .sort((a, b) => a.off - b.off)[0];
    expect(nearest?.off, `the foot at (${foot.x}, ${foot.z})`).toBeLessThanOrEqual(0.1);
    taken.add(nearest?.name ?? '');
  }
  expect([...taken].sort()).toEqual([...limbs].sort());
});

it('lifts its feet in the lateral order of the walk', () => {
  const walk = built.animations.find((a) => a.name === 'walk');
  // When each limb is highest above its rest: the middle of its swing.
  const highest = (node: string) => {
    const channel = walk?.channels.find((c) => c.node === node && c.path === 'translation');
    if (!channel) throw new Error(`the walk does not move '${node}'`);
    let best = 0;
    for (let k = 1; k < channel.times.length; k++)
      if ((channel.values[k * 3 + 1] as number) > (channel.values[best * 3 + 1] as number)) best = k;
    return channel.times[best] as number;
  };
  const order = ['leg_l', 'fore_l', 'leg_r', 'fore_r'].map(highest);
  expect(order).toEqual([...order].sort((a, b) => a - b));
});
