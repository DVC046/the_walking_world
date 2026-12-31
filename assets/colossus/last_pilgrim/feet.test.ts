// The Last Pilgrim's feet stand on the data's four places (card M0.B4, within 0.1 u), so the footfalls
// the simulation lands are where the model's fists and soles touch the ground; and its walk lifts them
// in the lateral order, left hind, left fore, right hind, right fore (docs/game/04-colossus.md#walking).
// Imported (card M5.B6): a carved fist touches with its lumps, so a limb touches where `contactOf` says (the middle
// of its points near its lowest), and every limb reaches the floor.
import { readFileSync } from 'node:fs';
import { buildAsset, contactOf } from '@ww/assetkit';
import { discoverAssets, loadAsset, pipelinePaths } from '@ww/pipeline';
import { expect, it } from 'vitest';
import { FEET } from './asset';

const data = JSON.parse(
  readFileSync(
    new URL('../../../packages/game-data/data/colossi/last_pilgrim.json', import.meta.url),
    'utf8',
  ),
) as { feet: { x: number; z: number; radius: number }[] };
const source = discoverAssets(pipelinePaths().assets).sources.find((s) => s.id === 'last_pilgrim');
if (!source) throw new Error('no last_pilgrim');
const built = buildAsset(await loadAsset(source));

/** Where what a limb's node touches the floor with is, in the asset's space, and its lowest point. */
function contact(name: string) {
  const node = built.nodes.find((n) => n.name === name);
  if (!node) throw new Error(`no node '${name}'`);
  const points: number[] = [];
  for (const { mesh } of node.meshes)
    for (let i = 0; i < mesh.positions.length; i += 3)
      for (let k = 0; k < 3; k++) points.push((mesh.positions[i + k] as number) + (node.pivot[k] as number));
  return contactOf(points);
}

it('the data’s feet are the asset’s', () => {
  expect(data.feet.map((f) => [f.x, f.z]).sort()).toEqual(Object.values(FEET).sort());
});

it('stands its four limbs on the data’s feet, each foot on one limb, within 0.1 u', () => {
  expect(data.feet).toHaveLength(4);
  const limbs = Object.keys(FEET);
  const taken = new Set<string>();
  for (const foot of data.feet) {
    const nearest = limbs
      .map((name) => {
        const { x, z, low } = contact(name);
        expect(low, `'${name}' reaches the floor`).toBeLessThanOrEqual(0.05);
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
