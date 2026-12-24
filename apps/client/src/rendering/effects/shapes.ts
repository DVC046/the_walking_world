// The unit shapes the effects draw on the ground (docs/systems/client.md#combat-on-screen), flat in x–z, facing up:
// a slice of a disc round +z (north) of radius 1, from `inner` out (a whole disc, a ring, a cone, a crescent), and
// a strip from the origin 1 m north, 1 m wide (a line). An effect scales and turns them; each is made once per key.
import * as THREE from 'three/webgpu';

const made = new Map<string, THREE.BufferGeometry>();

/** Segments a whole turn gets; a slice gets its share, at least 4. */
const TURN_SEGMENTS = 48;

/** A slice `angle` degrees wide round +z, from `inner` (a share of the radius) to 1. */
export function sliceGeometry(angle: number, inner = 0): THREE.BufferGeometry {
  const a = Math.min(Math.max(angle, 1), 360);
  const k = Math.min(Math.max(inner, 0), 0.99);
  const key = `slice:${a.toFixed(1)}:${k.toFixed(2)}`;
  let g = made.get(key);
  if (g) return g;
  const segments = Math.max(4, Math.ceil((TURN_SEGMENTS * a) / 360));
  const half = (a * Math.PI) / 360;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let s = 0; s <= segments; s++) {
    const phi = -half + (2 * half * s) / segments;
    const x = Math.sin(phi);
    const z = Math.cos(phi);
    positions.push(x * k, 0, z * k, x, 0, z);
    uvs.push(s / segments, 0, s / segments, 1);
    if (s > 0) {
      const b = (s - 1) * 2;
      // Seen from above (+y): counter-clockwise.
      index.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  made.set(key, g);
  return g;
}

/** A strip from the origin to 1 m north, 1 m wide. */
export function stripGeometry(): THREE.BufferGeometry {
  let g = made.get('strip');
  if (g) return g;
  g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  made.set('strip', g);
  return g;
}

type GroundShape =
  | { readonly kind: 'circle' }
  | { readonly kind: 'line' }
  | { readonly kind: 'cone'; readonly angle: number }
  | { readonly kind: 'ring'; readonly inner: number; readonly radius: number };

const innerOf = (shape: { inner: number; radius: number }) =>
  shape.radius > 0 ? shape.inner / shape.radius : 0;

/** A number naming the unit shape a ground shape is drawn on (no string per frame): one batch per key. */
export function shapeKey(shape: GroundShape): number {
  switch (shape.kind) {
    case 'circle':
      return 0;
    case 'line':
      return 1;
    case 'cone':
      return 1000 + Math.round(shape.angle * 10);
    case 'ring':
      return 100000 + Math.round(innerOf(shape) * 100);
  }
}

/** The unit geometry of a ground shape (made once per key). */
export function shapeGeometry(shape: GroundShape): THREE.BufferGeometry {
  switch (shape.kind) {
    case 'circle':
      return sliceGeometry(360);
    case 'line':
      return stripGeometry();
    case 'cone':
      return sliceGeometry(shape.angle);
    case 'ring':
      return sliceGeometry(360, innerOf(shape));
  }
}
