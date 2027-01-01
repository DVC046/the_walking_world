// The skills' effects are drawn from a few batches (docs/systems/effects.md#skills): each piece one instanced mesh
// made when the screen opens, drawn once empty so no pipeline is built in the middle of a fight, then hidden while
// it has no instances (rendering/perf/instances.ts). A glowing piece is added on: it fades by its colour toward black.
import { float, mix, normalView, normalWorld, positionViewDirection, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { type Look, painted } from '../../rendering/effects/light';
import { sliceGeometry } from '../../rendering/effects/shapes';
import { showInstances } from '../../rendering/perf/instances';

export interface Piece {
  readonly mesh: THREE.InstancedMesh;
  /** The most shown at once. */
  readonly capacity: number;
  /** Instances this frame. */
  n: number;
}

const black = new THREE.Color(0);
const tint = new THREE.Color();

/** The materials, one a look for every piece of it: a pipeline each, so a map's loading builds a few and not fifty. */
const materials = new Map<string, THREE.MeshBasicNodeMaterial>();

function materialOf(glow: boolean, look: Look | undefined, opacity: number): THREE.MeshBasicNodeMaterial {
  const key = `${glow}/${look ?? 'whole'}/${opacity}`;
  const made = materials.get(key);
  if (made) return made;
  const material = new THREE.MeshBasicNodeMaterial({
    name: `piece/${look ?? 'whole'}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    opacity,
    ...(glow ? { blending: THREE.AdditiveBlending } : {}),
  });
  // Both its sides in one draw: a light has no back to hide (three draws a see-through body twice otherwise).
  material.forceSinglePass = true;
  material.fog = false;
  // A solid shape is lit from above without a light of its own, so a flying stone is a stone and not a hexagon.
  if (!look && !glow)
    material.colorNode = vec3(
      mix(float(0.28), float(1.15), normalWorld.y.mul(0.5).add(normalWorld.x.mul(0.25)).add(0.5).clamp(0, 1)),
    ) as unknown as THREE.Node<'vec3'>;
  if (look) material.colorNode = painted(look, normalView.dot(positionViewDirection) as THREE.Node<'float'>);
  materials.set(key, material);
  return material;
}

/** Room for instances: a batch's count is written in its shader, so batches keep to a few sizes and share it. */
const ROOMS = [16, 96, 512] as const;

/**
 * A batch of `capacity` of one shape. `glow`: added on, faded by its colour; else blended, faded by its opacity. `look`:
 * how its light is painted over the shape's `uv` (rendering/effects/light.ts); without it the shape is flat and whole.
 */
export function makePiece(
  name: string,
  geometry: THREE.BufferGeometry,
  capacity: number,
  options: { glow: boolean; look?: Look; opacity?: number; order?: number },
): Piece {
  const room = ROOMS.find((r) => r >= capacity) ?? capacity;
  const mesh = new THREE.InstancedMesh(
    geometry,
    materialOf(options.glow, options.look, options.opacity ?? 1),
    room,
  );
  mesh.name = name;
  mesh.setColorAt(0, black);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = options.order ?? 3;
  return { mesh, capacity, n: 0 };
}

/** Adds an instance at `matrix`, its colour `colour` times `k` (a glow's fade). Past the capacity it is left out. */
export function put(piece: Piece, matrix: THREE.Matrix4, colour: THREE.Color, k = 1): void {
  if (piece.n >= piece.capacity) return;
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
    p.mesh.dispose();
  }
  for (const g of geometries) g.dispose();
}

/** A ring of radius 1 on the ground from `inner` out, its `uv.y` running outward (what `band` and `line` read). */
export const ringOf = (inner: number): THREE.BufferGeometry => sliceGeometry(360, inner).clone();

/** A flat shape lying on the ground (its plane turned from XY onto XZ). */
export function flat(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  return geometry.rotateX(-Math.PI / 2);
}
