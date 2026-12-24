import { type BuiltAsset, buildAsset, rotate, type Vec3 } from '@ww/assetkit';
import { sample } from '@ww/assetkit/sample';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadSheetLooks, type SheetLooks } from './looks';
import { placePoint, poseAt } from './pose';
import { renderState, STATE_PX, STATE_TIMES, stateGlow } from './states';

let looks: SheetLooks;
let built: BuiltAsset;
beforeAll(async () => {
  looks = await loadSheetLooks();
  built = buildAsset(sample);
});

describe('a pose', () => {
  it('is the clip at its keys, and turns points as the kernel does', () => {
    const pivot = built.info.nodes.lid as Vec3;
    const shut = poseAt(built, 'close', 0).lid;
    const p: Vec3 = [0.1, 0.02, 0.2];
    const turned = rotate(p, 0, -1.9);
    placePoint(p, pivot, shut).forEach((v, k) => {
      expect(v).toBeCloseTo((turned[k] as number) + (pivot[k] as number), 4);
    });
    // The bounce has settled: the lid is shut at the end.
    placePoint(p, pivot, poseAt(built, 'close', 1).lid).forEach((v, k) => {
      expect(v).toBeCloseTo((p[k] as number) + (pivot[k] as number), 4);
    });
    expect(() => poseAt(built, 'warning', 0)).toThrow("no clip 'warning'");
  });
});

describe('the states in black and white at 64 px', () => {
  it('differ at a glance: the lid open against the lid shut', () => {
    const [open, shut] = ['open', 'close'].map((clip) => renderState(built, clip, 1, looks)) as [
      ReturnType<typeof renderState>,
      ReturnType<typeof renderState>,
    ];
    expect([open.width, open.height]).toEqual([STATE_PX, STATE_PX]);
    let n = 0;
    for (let i = 0; i < open.data.length; i += 4)
      if (Math.abs((open.data[i] as number) - (shut.data[i] as number)) > 25) n++;
    expect(n).toBeGreaterThan(0.02 * STATE_PX ** 2);
    // Grey: every pixel's channels are equal.
    expect(open.data[(32 * STATE_PX + 32) * 4]).toBe(open.data[(32 * STATE_PX + 32) * 4 + 1]);
  });

  it('are lit by the clip: rising over a wind-up, fading as it dies, full otherwise', () => {
    expect(STATE_TIMES.map((t) => stateGlow('idle', t))).toEqual([1, 1, 1, 1, 1, 1]);
    expect(stateGlow('bite_wind', 0.5)).toBeGreaterThan(stateGlow('bite_wind', 0.2));
    expect(stateGlow('die', 1)).toBe(0);
  });
});
