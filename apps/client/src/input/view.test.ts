import { describe, expect, it } from 'vitest';
import { VIEW_DIRECTION, YAW } from '../rendering/camera/framing';
import { cameraView, yawScreenToMap } from './view';

describe('the view', () => {
  it('screen up is away from the camera along the ground; screen right is square to it', () => {
    const up = yawScreenToMap(YAW, 0, -1);
    const len = Math.hypot(VIEW_DIRECTION.x, VIEW_DIRECTION.z);
    expect(up.x).toBeCloseTo(-VIEW_DIRECTION.x / len);
    expect(up.z).toBeCloseTo(-VIEW_DIRECTION.z / len);
    const right = yawScreenToMap(YAW, 1, 0);
    expect(right.x * up.x + right.z * up.z).toBeCloseTo(0);
    // As three.js has it: looking down −z (forward 0, −1), right is +x; the same turn at any yaw.
    expect(up.x * right.z - up.z * right.x).toBeCloseTo(1);
  });

  it('a camera view picks where the pointer’s ray meets the ground', () => {
    const view = cameraView(
      {
        yaw: YAW,
        ray: (x) =>
          x < 0
            ? null
            : {
                origin: { x: 10, y: 10, z: 10 },
                dir: { x: -1 / Math.sqrt(3), y: -1 / Math.sqrt(3), z: -1 / Math.sqrt(3) },
              },
      },
      () => ({ x: 0, z: 0 }),
    );
    const p = view.pick(5, 5);
    expect(p?.x).toBeCloseTo(0);
    expect(p?.z).toBeCloseTo(0);
    expect(view.pick(-1, 0)).toBeNull();
  });
});
