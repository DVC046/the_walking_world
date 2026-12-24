// A world point on the game camera's screen, for the HUD's markers at the edge (the compass, the ember chevrons).
import * as THREE from 'three/webgpu';

/** Normalised device coordinates (−1 … 1, y up) and whether the point lies before the camera. */
export interface ScreenPoint {
  x: number;
  y: number;
  ahead: boolean;
}

const scratch = new THREE.Vector3();

/** Where the world point (x, y, z) in m falls on the camera's screen; written into `out`. */
export function screenOf(
  camera: THREE.Camera,
  x: number,
  y: number,
  z: number,
  out: ScreenPoint,
): ScreenPoint {
  scratch.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  // The view looks down −z: a point at z ≥ 0 lies behind a perspective camera (its projection comes out mirrored).
  const ortho = (camera as THREE.OrthographicCamera).isOrthographicCamera === true;
  out.ahead = ortho || scratch.z < 0;
  scratch.applyMatrix4(camera.projectionMatrix);
  const flip = out.ahead ? 1 : -1;
  // Behind the camera the point is pushed far off screen the way it lies, so the marker stays at the edge.
  out.x = scratch.x * flip * (out.ahead ? 1 : 1e3);
  out.y = scratch.y * flip * (out.ahead ? 1 : 1e3);
  return out;
}
