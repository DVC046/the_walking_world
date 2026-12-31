// The render mesh: indexed triangles with flat normals (ADR 0005: flat shading). `toMesh` gives every
// face its own vertices and its own normal, so each facet reads as one plane of light; a face of n
// corners becomes n − 2 triangles (quads along their shorter diagonal, others as a fan).
import type { PolyMesh } from './poly';
import { length, sub, type Vec3 } from './vec';

export interface Mesh {
  /** xyz per vertex. */
  positions: Float32Array;
  /** Unit normals, xyz per vertex. */
  normals: Float32Array;
  /** Three per triangle, counter-clockwise from outside. */
  indices: Uint32Array;
  /** Texture coordinates, uv per vertex: an imported rework's only (imported.ts); the kit's own have none. */
  uvs?: Float32Array;
  /**
   * A smoothly skinned rework's (card M5.B5): per vertex its two nodes and their weights, [a, b, wa, wb], a and b
   * indexing the root (0) then the declared nodes in their order. Written as the glb's `_SKIN`.
   */
  skin?: Float32Array;
}

function triangulate(poly: PolyMesh, face: number[]): [number, number, number][] {
  if (face.length === 4) {
    const [a, b, c, d] = face as [number, number, number, number];
    const P = poly.positions;
    const ac = length(sub(P[a] as Vec3, P[c] as Vec3));
    const bd = length(sub(P[b] as Vec3, P[d] as Vec3));
    return ac <= bd + 1e-9
      ? [
          [0, 1, 2],
          [0, 2, 3],
        ]
      : [
          [0, 1, 3],
          [1, 2, 3],
        ];
  }
  const tris: [number, number, number][] = [];
  for (let i = 1; i + 1 < face.length; i++) tris.push([0, i, i + 1]);
  return tris;
}

export function toMesh(poly: PolyMesh): Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const face of poly.faces) {
    const n = poly.faceNormal(face);
    const base = positions.length / 3;
    for (const v of face) {
      const p = poly.positions[v] as Vec3;
      positions.push(p[0], p[1], p[2]);
      normals.push(n[0], n[1], n[2]);
    }
    for (const [a, b, c] of triangulate(poly, face)) indices.push(base + a, base + b, base + c);
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
  };
}

export const triangleCount = (mesh: Mesh): number => mesh.indices.length / 3;
export const vertexCount = (mesh: Mesh): number => mesh.positions.length / 3;

/** FNV-1a over the mesh's bytes: equal hashes mean byte-identical builds. */
export function hashMesh(mesh: Mesh): number {
  let h = 0x811c9dc5;
  for (const array of [mesh.positions, mesh.normals, mesh.indices]) {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ (bytes[i] as number), 0x01000193) >>> 0;
  }
  return h >>> 0;
}
