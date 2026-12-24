// Applies the rig's pose to the canvas's camera each frame, and the layout's framing (the lens, the
// Wayfarer's place on screen) when the window or the layout changes.
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect } from 'react';
import type * as THREE from 'three/webgpu';
import { useScreen } from '../../app/screen-class';
import { FOV, LAYOUT_FRAMING } from './framing';
import type { CameraRig, Focus } from './rig';

export function FollowCamera({ rig, follow }: { rig: CameraRig; follow: () => Focus }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const layout = useScreen((s) => s.layout);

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
    const pose = rig.update(Math.min(dt, 0.1), follow(), layout, size.width / size.height);
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
  });
  return null;
}
