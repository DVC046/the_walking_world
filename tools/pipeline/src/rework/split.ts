// Cutting a shaded soup into the asset's parts (ADR 0027): each triangle onto a node (a static draft's by
// region, a skinned draft's by its strongest bone) and a slot (the glow slot where the texture paints
// light, else the surface's). Triangles keep their order within a part.
import type { ImportSpec, MeshPart, Vec3 } from '@ww/assetkit';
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
  /** A node's index in the skin's order (`skinNodes`): a region's triangles ride their node alone. */
  nodeIndex?: (node: string | null) => number;
  /** The asset's node pivots: a region with `scale` grows about its node's. */
  pivots?: Record<string, Vec3>;
}

/** The nodes a smooth skin's indices name: the root (null), then the declared nodes in their order. */
export const skinNodes = (nodes: Record<string, unknown>): (string | null)[] => [null, ...Object.keys(nodes)];

/** Barycentric points a triangle's light is sampled at: its centre and towards each corner. */
const SAMPLES: [number, number, number][] = [
  [1 / 3, 1 / 3, 1 / 3],
  [2 / 3, 1 / 6, 1 / 6],
  [1 / 6, 2 / 3, 1 / 6],
  [1 / 6, 1 / 6, 2 / 3],
];

/** Per triangle, 1 where the texture paints light: at two of its four sample points. */
export function litTriangles(
  soup: Pick<Shaded, 'uvs' | 'indices'>,
  glowAt: (u: number, v: number) => boolean,
): Uint8Array {
  const { uvs: U, indices: I } = soup;
  const lit = new Uint8Array(I.length / 3);
  for (let t = 0; t < lit.length; t++) {
    const corners = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]] as [number, number, number];
    let hits = 0;
    for (const w of SAMPLES) {
      const u = corners.reduce((s, c, i) => s + (w[i] as number) * (U[c * 2] as number), 0);
      const v = corners.reduce((s, c, i) => s + (w[i] as number) * (U[c * 2 + 1] as number), 0);
      if (glowAt(u, v) && ++hits >= 2) break;
    }
    lit[t] = hits >= 2 ? 1 : 0;
  }
  return lit;
}

/** The parts, one per node and slot used. */
export function cutParts(soup: Shaded, spec: ImportSpec, options: CutOptions = {}): MeshPart[] {
  const { positions: P, indices: I } = soup;
  const fallback = spec.node ?? null;
  const litAt = spec.glow && options.glowAt ? litTriangles(soup, options.glowAt) : undefined;
  const fromBone =
    soup.bone && options.bones?.length ? boneNodes(options.bones, spec.bones ?? {}, fallback) : undefined;
  const regions = Object.entries(spec.regions ?? {});
  const groups = new Map<
    string,
    { node: string | null; slot: MaterialSlot; tris: number[]; region: boolean }
  >();
  for (let t = 0; t < I.length / 3; t++) {
    const corners = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]] as [number, number, number];
    let node = fallback;
    if (fromBone && soup.bone) {
      // The bone most of its corners follow (the first corner's on a tie).
      const votes = corners.map((v) => soup.bone?.[v] as number);
      const bone = votes.find((b, i) => votes.indexOf(b) !== i) ?? (votes[0] as number);
      node = bone >= 0 ? (fromBone[bone] ?? fallback) : fallback;
    }
    const lit = litAt?.[t] === 1;
    let region = false;
    if (regions.length) {
      const centre = [0, 1, 2].map((k) => corners.reduce((s, v) => s + (P[v * 3 + k] as number), 0) / 3);
      // A glow region takes only the light in its box (the Maw's blisters: the flesh round them stays on its bone).
      const hit = regions.find(
        ([, { min, max, glow }]) =>
          (!glow || lit) && centre.every((x, k) => x >= (min[k] as number) && x <= (max[k] as number)),
      );
      if (hit) [node, region] = [hit[0], true];
    }
    let slot = spec.slot;
    if (spec.glow && lit) {
      slot = spec.glow.slot;
      if (spec.glow.node !== undefined && !region) node = spec.glow.node;
    }
    const key = `${node ?? ''}|${slot}|${region}`;
    const group = groups.get(key) ?? { node, slot, tris: [], region };
    for (const c of corners) group.tris.push(c);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ node, slot, tris, region }) => {
    const part = compact({ ...soup, indices: Uint32Array.from(tris) });
    const skin = part.skin;
    if (skin && region) {
      // A region's triangles ride their node alone (the Resonator swells as a whole), or blend into it by
      // their depth inside its box (a cloak hinged where it meets the body).
      const at = options.nodeIndex?.(node) ?? 0;
      const box = spec.regions?.[node ?? ''];
      for (let v = 0; v < skin.length / 4; v++) {
        let w = 1;
        if (box?.fade) {
          let depth = Infinity;
          for (let k = 0; k < 3; k++) {
            const x = part.positions[v * 3 + k] as number;
            depth = Math.min(depth, x - (box.min[k] as number), (box.max[k] as number) - x);
          }
          w = Math.min(1, Math.max(0, depth / box.fade));
        }
        const own = skin[v * 4] as number;
        skin.set(w >= 1 || own === at ? [at, at, 1, 0] : [at, own, w, 1 - w], v * 4);
      }
    }
    // A region grown about its node's pivot (the workshop's lamps, small in the draft).
    const grow = region ? spec.regions?.[node ?? '']?.scale : undefined;
    const pivot = node === null ? undefined : options.pivots?.[node];
    if (grow !== undefined && pivot) {
      const P = part.positions;
      for (let i = 0; i < P.length; i++)
        P[i] = (pivot[i % 3] as number) + ((P[i] as number) - (pivot[i % 3] as number)) * grow;
    }
    return {
      slot,
      node,
      mesh: {
        positions: part.positions,
        normals: part.normals,
        uvs: part.uvs,
        indices: part.indices,
        ...(skin && { skin }),
      },
    };
  });
}
