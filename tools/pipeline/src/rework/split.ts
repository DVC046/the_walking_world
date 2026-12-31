// Cutting a shaded soup into the asset's parts (ADR 0027): each triangle onto a node (a static draft's by
// region, a skinned draft's by its strongest bone) and a slot (the glow slot where the texture paints
// light, else the surface's). Triangles keep their order within a part.
import type { ImportSpec, MeshPart } from '@ww/assetkit';
import type { MaterialSlot } from '@ww/shared/rules/assets';
import type { Bone } from './draft';
import { compact, type Shaded } from './mesh';

/** Each bone's node: its own from the map, else its parent's, else `fallback`. */
export function boneNodes(bones: readonly Bone[], map: Record<string, string>, fallback: string | null) {
  const byName = new Map(bones.map((bone) => [bone.name, bone]));
  const nodeOf = (name: string | null, depth = 0): string | null => {
    if (name === null || depth > bones.length) return fallback;
    if (name in map) return map[name] as string;
    return nodeOf(byName.get(name)?.parent ?? null, depth + 1);
  };
  return bones.map((bone) => nodeOf(bone.name));
}

export interface CutOptions {
  /** The draft's bones (a skinned draft's). */
  bones?: readonly Bone[];
  /** Whether the texture paints light at (u, v). */
  glowAt?: (u: number, v: number) => boolean;
}

/** Barycentric points a triangle's light is sampled at: its centre and towards each corner. */
const SAMPLES: [number, number, number][] = [
  [1 / 3, 1 / 3, 1 / 3],
  [2 / 3, 1 / 6, 1 / 6],
  [1 / 6, 2 / 3, 1 / 6],
  [1 / 6, 1 / 6, 2 / 3],
];

/** The parts, one per node and slot used. */
export function cutParts(soup: Shaded, spec: ImportSpec, options: CutOptions = {}): MeshPart[] {
  const { positions: P, uvs: U, indices: I } = soup;
  const fallback = spec.node ?? null;
  const fromBone =
    soup.bone && options.bones?.length ? boneNodes(options.bones, spec.bones ?? {}, fallback) : undefined;
  const regions = Object.entries(spec.regions ?? {});
  const groups = new Map<string, { node: string | null; slot: MaterialSlot; tris: number[] }>();
  for (let t = 0; t < I.length / 3; t++) {
    const corners = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]] as [number, number, number];
    let node = fallback;
    if (fromBone && soup.bone) {
      // The bone most of its corners follow (the first corner's on a tie).
      const votes = corners.map((v) => soup.bone?.[v] as number);
      const bone = votes.find((b, i) => votes.indexOf(b) !== i) ?? (votes[0] as number);
      node = bone >= 0 ? (fromBone[bone] ?? fallback) : fallback;
    }
    if (regions.length) {
      const centre = [0, 1, 2].map((k) => corners.reduce((s, v) => s + (P[v * 3 + k] as number), 0) / 3);
      const hit = regions.find(([, { min, max }]) =>
        centre.every((x, k) => x >= (min[k] as number) && x <= (max[k] as number)),
      );
      if (hit) node = hit[0];
    }
    let slot = spec.slot;
    if (spec.glow && options.glowAt) {
      const lit = SAMPLES.filter((w) => {
        const u = corners.reduce((s, v, i) => s + (w[i] as number) * (U[v * 2] as number), 0);
        const v = corners.reduce((s, c, i) => s + (w[i] as number) * (U[c * 2 + 1] as number), 0);
        return options.glowAt?.(u, v);
      }).length;
      if (lit >= 2) slot = spec.glow.slot;
    }
    const key = `${node ?? ''}|${slot}`;
    const group = groups.get(key) ?? { node, slot, tris: [] };
    group.tris.push(...corners);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ node, slot, tris }) => {
    const part = compact({ ...soup, indices: Uint32Array.from(tris) });
    return {
      slot,
      node,
      mesh: { positions: part.positions, normals: part.normals, uvs: part.uvs, indices: part.indices },
    };
  });
}
