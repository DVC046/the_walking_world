// A body seen through what hides it (card M2.C2, ADR 0024): its own shape drawn flat where something already drawn is
// nearer. Drawn a little nearer to the camera along each line of sight (the same pixels), so its own limbs never count
// as hiding it. One draw a body or a crowd, sharing the body's geometry and pose.
import { cameraProjectionMatrix, positionView, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { clearOfWayfarer } from './window';

/** How much nearer, in m: more than any of these bodies is deep. */
const NEARER = 1.5;

/** Drawn after everything opaque; `node` (a crowd's own) places its vertices, as the body's material does. */
export function silhouetteMaterial(
  color: number,
  opacity: number,
  node: THREE.Node | null = null,
  /** Another's than the Wayfarer's: never drawn over it. */
  aside = false,
): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ color, transparent: true, opacity, depthWrite: false });
  m.name = 'silhouette';
  m.depthFunc = THREE.GreaterDepth;
  m.fog = false;
  if (aside) m.opacityNode = clearOfWayfarer().mul(opacity);
  if (node) m.positionNode = node as THREE.Node<'vec3'>;
  const near = positionView.mul(positionView.length().sub(NEARER).div(positionView.length()));
  m.vertexNode = cameraProjectionMatrix.mul(vec4(near, 1));
  return m;
}

/** How a silhouette is set on the scene. */
export function asSilhouette<T extends THREE.Mesh>(mesh: T): T {
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}
