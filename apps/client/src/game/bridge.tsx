// The input's way into the canvas: the camera and the canvas element held where the input view can reach them
// outside React Three Fiber, and a pointer's ray from them (input/view.ts `cameraView` meets it with the ground).
import { useThree } from '@react-three/fiber';
import { useLayoutEffect } from 'react';
import * as THREE from 'three/webgpu';

export interface CameraHold {
  camera: THREE.Camera | null;
  element: HTMLElement | null;
}

export function CameraBridge({ hold }: { hold: CameraHold }) {
  const camera = useThree((s) => s.camera);
  const element = useThree((s) => s.gl.domElement);
  useLayoutEffect(() => {
    hold.camera = camera;
    hold.element = element;
    return () => {
      hold.camera = null;
      hold.element = null;
    };
  }, [hold, camera, element]);
  return null;
}

const caster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

/** The world ray under a client position, or null before the canvas is drawn. */
export function rayAt(hold: CameraHold, clientX: number, clientY: number) {
  const { camera, element } = hold;
  if (!camera || !element) return null;
  const r = element.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return null;
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  caster.setFromCamera(ndc, camera);
  const { origin: o, direction: d } = caster.ray;
  return { origin: { x: o.x, y: o.y, z: o.z }, dir: { x: d.x, y: d.y, z: d.z } };
}
