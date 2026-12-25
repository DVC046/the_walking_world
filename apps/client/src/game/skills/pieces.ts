// The skills' effects are drawn from a few batches (docs/systems/effects.md#skills): each piece one instanced mesh
// made when the screen opens, drawn once empty so no pipeline is built in the middle of a fight, then hidden while
// it has no instances (rendering/perf/instances.ts). A glowing piece is added on: it fades by its colour toward black.
import * as THREE from 'three/webgpu';
import { showInstances } from '../../rendering/perf/instances';

export interface Piece {
  readonly mesh: THREE.InstancedMesh;
  readonly material: THREE.MeshBasicNodeMaterial;
  /** Instances this frame. */
  n: number;
}

const black = new THREE.Color(0);
const tint = new THREE.Color();

/** A batch of `capacity` of one shape. `glow`: added on, faded by its colour; else blended, faded by its opacity. */
export function makePiece(
  name: string,
  geometry: THREE.BufferGeometry,
  capacity: number,
  options: { glow: boolean; opacity?: number; order?: number },
): Piece {
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    opacity: options.opacity ?? 1,
    ...(options.glow ? { blending: THREE.AdditiveBlending } : {}),
  });
  material.fog = false;
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = name;
  mesh.setColorAt(0, black);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = options.order ?? 3;
  return { mesh, material, n: 0 };
}

/** Adds an instance at `matrix`, its colour `colour` times `k` (a glow's fade). Past the capacity it is left out. */
export function put(piece: Piece, matrix: THREE.Matrix4, colour: THREE.Color, k = 1): void {
  if (piece.n >= piece.mesh.instanceMatrix.count) return;
  piece.mesh.setMatrixAt(piece.n, matrix);
  piece.mesh.setColorAt(piece.n, tint.copy(colour).multiplyScalar(Math.max(0, k)));
  piece.n++;
}

/** Shows this frame's instances and starts the next frame empty; returns how many were shown. */
export function show(piece: Piece): number {
  const n = piece.n;
  showInstances(piece.mesh, n);
  piece.mesh.instanceMatrix.needsUpdate = true;
  if (piece.mesh.instanceColor) piece.mesh.instanceColor.needsUpdate = true;
  piece.n = 0;
  return n;
}

export function disposePieces(pieces: readonly Piece[]): void {
  const geometries = new Set<THREE.BufferGeometry>();
  for (const p of pieces) {
    p.mesh.removeFromParent();
    geometries.add(p.mesh.geometry);
    p.material.dispose();
    p.mesh.dispose();
  }
  for (const g of geometries) g.dispose();
}

/** A flat shape lying on the ground (its plane turned from XY onto XZ). */
export function flat(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  return geometry.rotateX(-Math.PI / 2);
}
