// Applies the rig's pose to the canvas's camera each frame, and the layout's framing (the lens, the
// Wayfarer's place on screen) when the window or the layout changes; then notes where the Wayfarer and the last
// slam fall on the screen (stats.ts, for the dev handle and e2e).
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three/webgpu';
import { useScreen } from '../../app/screen-class';
import { useLoad } from '../../ui/loading/load-store';
import { Arrival } from './arrival';
import { FOV, LAYOUT_FRAMING } from './framing';
import type { CameraRig, Focus } from './rig';
import { cameraStats } from './stats';

/** The Wayfarer's middle above the ground, in m. */
const WAYFARER_MIDDLE = 0.9;

export function FollowCamera({
  rig,
  follow,
  arrive = false,
}: {
  rig: CameraRig;
  follow: () => Focus;
  /** The map opens on the colossus's face (arrival.ts). */
  arrive?: boolean;
}) {
  const arrival = useMemo(() => (arrive ? new Arrival() : null), [arrive]);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const layout = useScreen((s) => s.layout);
  const v = useMemo(() => new THREE.Vector3(), []);

  useLayoutEffect(() => {
    const f = LAYOUT_FRAMING[layout];
    camera.fov = FOV;
    camera.near = 1;
    camera.far = 400;
    // Positive x moves the scene right, positive y moves it down.
    camera.setViewOffset(
      size.width,
      size.height,
      -f.x * size.width,
      -f.y * size.height,
      size.width,
      size.height,
    );
    camera.updateProjectionMatrix();
  }, [camera, size, layout]);

  useFrame((_, dt) => {
    const focus = follow();
    const step = Math.min(dt, 0.1);
    const aspect = size.width / size.height;
    let pose = rig.update(step, focus, layout, aspect);
    // It waits behind the loading screen, so the first thing seen is the face.
    if (arrival && !arrival.done)
      pose = arrival.update(useLoad.getState().ready ? step : 0, focus, pose, aspect);
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    if (!import.meta.env.DEV) return;
    camera.updateMatrixWorld();
    const s = cameraStats;
    s.moment = rig.inMoment;
    s.showing = (focus.show?.length ?? 0) > 0;
    s.glide = focus.glide === true;
    s.frame = s.moment || s.showing ? 'boss' : focus.frame;
    v.set(focus.wayfarer.x, WAYFARER_MIDDLE, focus.wayfarer.z).project(camera);
    s.wayfarer.x = v.x;
    s.wayfarer.y = v.y;
    if (s.slam) {
      v.set(s.slam.strike.x, 0, s.slam.strike.z).project(camera);
      const strike = { x: v.x, y: v.y };
      v.set(s.slam.fists.x, s.slam.fists.y, s.slam.fists.z).project(camera);
      s.slamScreen = { strike, fists: { x: v.x, y: v.y } };
    }
  });
  return null;
}
