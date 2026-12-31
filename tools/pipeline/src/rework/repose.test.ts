// Reposing a skinned draft and its weights onto the nodes (card M5.B5): an arm held out to the side, turned down
// about its shoulder, its hand following; a vertex shared by two bones bends half way.
import { describe, expect, it } from 'vitest';
import type { Bone } from './draft';
import { checkPose, cutSeams, narrowSkin, nodeSkin, poseMatrices, repose } from './repose';
import { cutParts, skinNodes } from './split';

const BONES: Bone[] = [
  { name: 'spine', parent: null, at: [0, 1, 0] },
  { name: 'arm', parent: 'spine', at: [0.2, 1.4, 0] },
  { name: 'hand', parent: 'arm', at: [0.7, 1.4, 0] },
];
const DOWN = { arm: [0, 0, -Math.PI / 2] as [number, number, number] };

describe('a pose', () => {
  it('turns a bone about its place, its children following', () => {
    const [spine, arm, hand] = poseMatrices(BONES, DOWN);
    expect([...(spine ?? [])]).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    // The hand's place, 0.5 out along the arm, ends 0.5 under the shoulder.
    const at = (m: Float64Array | undefined, [x, y, z]: number[]) =>
      [0, 1, 2].map(
        (r) =>
          (m?.[r * 4] ?? 0) * (x ?? 0) +
          (m?.[r * 4 + 1] ?? 0) * (y ?? 0) +
          (m?.[r * 4 + 2] ?? 0) * (z ?? 0) +
          (m?.[r * 4 + 3] ?? 0),
      );
    for (const m of [arm, hand]) {
      const [x, y, z] = at(m, [0.7, 1.4, 0]);
      expect([x, y, z].map((v) => Math.round((v ?? 0) * 1000) / 1000)).toEqual([0.2, 0.9, 0]);
    }
  });

  it('moves each vertex by its bones, blended by their weights', () => {
    const positions = Float32Array.from([0.7, 1.4, 0, 0.2, 1.4, 0, 0.45, 1.4, 0]);
    const joints = Int32Array.from([2, -1, -1, -1, 0, -1, -1, -1, 0, 1, -1, -1]);
    const weights = Float32Array.from([1, 0, 0, 0, 1, 0, 0, 0, 0.5, 0.5, 0, 0]);
    const soup = { positions, uvs: new Float32Array(6), indices: Uint32Array.from([0, 1, 2]) };
    repose(soup, { joints, weights }, BONES, DOWN);
    const r = [...soup.positions].map((v) => Math.round(v * 1000) / 1000);
    expect(r.slice(0, 3)).toEqual([0.2, 0.9, 0]); // the hand's vertex, under the shoulder
    expect(r.slice(3, 6)).toEqual([0.2, 1.4, 0]); // the spine's stays
    expect(r.slice(6, 9)).toEqual([0.325, 1.275, 0]); // half way between where each puts it
  });

  it('names the bones a draft lacks', () => {
    expect(checkPose(BONES, { arm: [0, 0, 1], tail: [1, 0, 0] })).toEqual([
      "its pose turns the bone 'tail', which the draft does not have",
    ]);
  });
});

describe('a smooth skin', () => {
  it('keeps each vertex its two strongest nodes', () => {
    // Bones 0 and 1 on node 1, bone 2 on node 2, bone 3 on node 3.
    const joints = Int32Array.from([0, 1, 2, 3, 2, -1, -1, -1]);
    const weights = Float32Array.from([0.3, 0.3, 0.3, 0.1, 1, 0, 0, 0]);
    const skin = nodeSkin({ joints, weights }, [1, 1, 2, 3], 0);
    expect([...skin.subarray(0, 4)].map((v) => Math.round(v * 100) / 100)).toEqual([1, 2, 0.67, 0.33]);
    expect([...skin.subarray(4, 8)]).toEqual([2, 2, 1, 0]);
  });

  it('rides a region alone, and every part keeps the skin', () => {
    const soup = {
      positions: Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 5, 1, 0, 5, 0, 1, 5]),
      normals: new Float32Array(18),
      uvs: new Float32Array(12),
      indices: Uint32Array.from([0, 1, 2, 3, 4, 5]),
      skin: Float32Array.from([
        1, 2, 0.5, 0.5, 1, 2, 0.5, 0.5, 1, 1, 1, 0, 1, 2, 0.5, 0.5, 1, 1, 1, 0, 1, 1, 1, 0,
      ]),
    };
    const order = skinNodes({ body: [0, 0, 0], disc: [0, 0, 5] });
    const parts = cutParts(
      soup,
      { slot: 'cloth', node: 'body', regions: { disc: { min: [-1, -1, 4], max: [2, 2, 6] } } },
      { nodeIndex: (n) => order.indexOf(n) },
    );
    expect(parts.map((p) => p.node)).toEqual(['body', 'disc']);
    expect([...(parts[0]?.mesh.skin ?? [])].slice(0, 4)).toEqual([1, 2, 0.5, 0.5]);
    expect([...(parts[1]?.mesh.skin ?? [])]).toEqual([2, 2, 1, 0, 2, 2, 1, 0, 2, 2, 1, 0]);
  });
});

describe("a limb's bends kept to its joint (card M5.B12)", () => {
  it('keeps a half-and-half vertex on the body, a mostly-limb one on the limb', () => {
    // Node 1 the body, node 2 the arm (banded from 0.55): half and half, 0.8 on the arm, wholly the body's.
    const skin = Float32Array.from([1, 2, 0.5, 0.5, 2, 1, 0.8, 0.2, 1, 1, 1, 0]);
    narrowSkin(skin, [undefined, undefined, [0.55, 1]]);
    expect([...skin.subarray(0, 4)]).toEqual([1, 1, 1, 0]);
    expect([...skin.subarray(4, 8)].map((v) => Math.round(v * 100) / 100)).toEqual([2, 1, 0.56, 0.44]);
    expect([...skin.subarray(8, 12)]).toEqual([1, 1, 1, 0]);
  });

  it('cuts a seam far from the joint, keeps one near it bent', () => {
    // Two triangles across the arm's seam: one by its shoulder (y 10), one 5 m below it.
    const soup = {
      positions: Float32Array.from([0, 10, 0, 1, 10, 0, 0, 9.5, 0, 0, 5, 0, 1, 5, 0, 0, 4.5, 0]),
      normals: new Float32Array(18),
      uvs: new Float32Array(12),
      indices: Uint32Array.from([0, 1, 2, 3, 4, 5]),
      skin: Float32Array.from([2, 2, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 2, 2, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0]),
    };
    const cut = cutSeams(soup, [{ node: 2, pivot: [0, 10, 0], bend: 1.8 }]);
    // The near one still spans the seam; the far one goes wholly to the body, its arm corner copied.
    expect([...cut.indices]).toEqual([0, 1, 2, 6, 4, 5]);
    expect([...(cut.skin ?? new Float32Array()).subarray(24, 28)]).toEqual([1, 1, 1, 0]);
    expect([...cut.positions.subarray(18, 21)]).toEqual([0, 5, 0]);
    expect(cut.positions.length).toBe(21);
  });
});
