// An asset carved from its draft and painted from it (`import.carve`, docs/systems/reworks.md#carving): the draft as a
// field of distances (solid.ts), cut onto the nodes by the rig's weights and the spec's regions, each part closed,
// simplified together so that one error holds for all, then unwrapped and baked (bake.ts).
import type { Asset, CarveSpec, MeshPart, Vec3 } from '@ww/assetkit';
import { MeshoptSimplifier } from 'meshoptimizer';
import { bake, type Unwrapped, unwrap } from './bake';
import type { Soup } from './mesh';
import {
  cornerCount,
  distanceField,
  type Grid,
  gridAbout,
  smoothNormals,
  spread,
  surfaceNets,
  surfaceOf,
} from './solid';
import type { Pixels } from './texture';

export interface Carved {
  parts: (MeshPart & { node: string | null })[];
  /** The draft's vertex nearest each vertex of each part, −1 inside a cut: whose bones pose it. */
  nearest: Int32Array[];
  colour: Pixels;
  normal: Pixels;
  report: { triangles: number; charts: number; used: number; inner: number; error: number };
}

const boxDistance = (p: Vec3, min: Vec3, max: Vec3, round: number) => {
  let out = 0;
  let inside = -Infinity;
  for (let k = 0; k < 3; k++) {
    const half = (max[k] - min[k]) / 2 - round;
    const d = Math.abs(p[k] - (max[k] + min[k]) / 2) - half;
    out += Math.max(0, d) ** 2;
    inside = Math.max(inside, d);
  }
  return Math.sqrt(out) + Math.min(0, inside) - round;
};

/**
 * `draft`: fitted, in the asset's space, as it was sculpted (the pose comes after: bent first, its flanks tear); `skin`: each vertex's two nodes and weights ([a, b, wa, wb], null for a
 * static one), `nodes` the names they index (null the body's).
 */
export async function carve(
  asset: Asset,
  spec: CarveSpec,
  draft: Soup,
  nodes: readonly (string | null)[],
  paint: Pixels,
  triangles: number,
  size: number,
  say: (line: string) => void = () => {},
): Promise<Carved> {
  const started = performance.now();
  const note = (what: string) => say(`${((performance.now() - started) / 1000).toFixed(1)} s ${what}`);
  const surface = surfaceOf(draft.positions, draft.indices);
  note(`${surface.positions.length / 3} places`);
  const g = gridAbout(surface.positions, spec.voxel);
  const { field, nearest } = distanceField(surface, g, spec.holes ?? 0.1);
  note(`a field of ${g.n.join(' × ')}`);
  const fields = cutFields(asset, spec, draft, surface.from, nodes, g, field, nearest);
  note(`${fields.size} parts`);

  // Every part's surface in one list, simplified under one error, then parted again.
  const raw = [...fields].map(([node, f]) => {
    const { mesh, dropped } = wholePieces(surfaceNets(f, g), (spec.voxel * 8) ** 3);
    note(
      `${node ?? 'main'}: ${mesh.indices.length / 3} triangles, ${dropped.pieces} pieces dropped (${dropped.triangles})`,
    );
    return { node, ...mesh };
  });
  fields.clear();
  const { low, kept, error } = await simplifyTogether(raw, triangles);
  note(`${kept} kept of the ${triangles} asked, error ${error.toFixed(4)}`);
  const { meshes, charts, used } = await unwrap(low, size);
  note(`unwrapped on ${charts} charts, ${(used * 100).toFixed(0)} % used`);
  const { colour, normal, inner } = await bake(
    meshes,
    { ...surface, uvs: draft.uvs, corners: draft.indices },
    paint,
    size,
    {
      reach: spec.reach ?? spec.voxel * 2.5,
      field,
      grid: g,
      inner: spec.inner ?? [108, 104, 97],
      stones: spec.stones ?? 0.55,
    },
  );
  note('baked');
  const back = new Int32Array(surface.positions.length / 3);
  for (let v = 0; v < surface.from.length; v++) back[surface.from[v]] = v;
  const nearestTo = (P: Float32Array) =>
    Int32Array.from({ length: P.length / 3 }, (_, v) => {
      const [i, j, k] = [0, 1, 2].map((a) => Math.round((P[v * 3 + a] - g.min[a]) / g.h));
      const at = nearest[(k * g.n[1] + j) * g.n[0] + i];
      return at < 0 ? -1 : back[at];
    });
  return {
    parts: meshes.map(({ positions, normals, uvs, indices }: Unwrapped, i) => ({
      slot: asset.import?.slot ?? 'stone',
      node: low[i].node,
      mesh: { positions, normals, uvs, indices },
    })),
    nearest: meshes.map((m) => nearestTo(m.positions)),
    colour,
    normal,
    report: { triangles: kept, charts, used, inner, error },
  };
}

/** Parts simplified to `triangles` in all, under one error: a small part gets what its shape needs, no more. */
export async function simplifyTogether<T extends { positions: Float32Array; indices: Uint32Array }>(
  raw: readonly T[],
  triangles: number,
) {
  const offsets: number[] = [];
  let vertices = 0;
  for (const r of raw) {
    offsets.push(vertices);
    vertices += r.positions.length / 3;
  }
  const P = new Float32Array(vertices * 3);
  for (const [i, r] of raw.entries()) P.set(r.positions, offsets[i] * 3);
  const I = Uint32Array.from(raw.flatMap((r, i) => Array.from(r.indices, (v) => v + offsets[i])));
  await MeshoptSimplifier.ready;
  // Two parts share their cut's points to the bit, and the simplifier welds equal places: such a knot it never lets go,
  // and the outside pays for it. A tenth of a millimetre apart, every part is its own.
  const apart = P.slice();
  for (const [i, from] of offsets.entries())
    for (let at = from * 3; at < (offsets[i + 1] ?? vertices) * 3; at++)
      apart[at] = (apart[at] as number) + i * 1e-4;
  const [kept, error] = MeshoptSimplifier.simplify(I, apart, 3, triangles * 3, 0.05, []);
  const low = raw.map((r, i) => {
    const [from, to] = [offsets[i], offsets[i + 1] ?? vertices];
    const order = new Map<number, number>();
    const indices: number[] = [];
    for (const v of kept) {
      if (v < from || v >= to) continue;
      if (!order.has(v)) order.set(v, order.size);
      indices.push(order.get(v) as number);
    }
    const positions = new Float32Array(order.size * 3);
    for (const [v, at] of order) for (let k = 0; k < 3; k++) positions[at * 3 + k] = P[v * 3 + k];
    const I = Uint32Array.from(indices);
    return { ...r, positions, indices: I, normals: smoothNormals(positions, I) };
  });
  return { low, kept: kept.length / 3, error };
}

/**
 * A part without what nobody sees: the walls of closed hollows inside the stone (their volume counts below 0) and crumbs
 * under `crumb` m³. Left in, they take the triangles the outside needs.
 */
export function wholePieces(mesh: { positions: Float32Array; indices: Uint32Array }, crumb: number) {
  const { positions: P, indices: I } = mesh;
  const up = Uint32Array.from({ length: P.length / 3 }, (_, v) => v);
  const root = (v: number) => {
    let at = v;
    while (up[at] !== at) {
      up[at] = up[up[at] as number] as number;
      at = up[at] as number;
    }
    return at;
  };
  for (let t = 0; t < I.length; t += 3) {
    const a = root(I[t] as number);
    up[root(I[t + 1] as number)] = a;
    up[root(I[t + 2] as number)] = a;
  }
  const volume = new Map<number, number>();
  const at = (i: number, k: number) => P[(I[i] as number) * 3 + k] as number;
  for (let t = 0; t < I.length; t += 3) {
    const v =
      (at(t, 0) * (at(t + 1, 1) * at(t + 2, 2) - at(t + 1, 2) * at(t + 2, 1)) -
        at(t, 1) * (at(t + 1, 0) * at(t + 2, 2) - at(t + 1, 2) * at(t + 2, 0)) +
        at(t, 2) * (at(t + 1, 0) * at(t + 2, 1) - at(t + 1, 1) * at(t + 2, 0))) /
      6;
    const r = root(I[t] as number);
    volume.set(r, (volume.get(r) ?? 0) + v);
  }
  const indices: number[] = [];
  for (let t = 0; t < I.length; t += 3)
    if ((volume.get(root(I[t] as number)) ?? 0) >= crumb)
      indices.push(I[t] as number, I[t + 1] as number, I[t + 2] as number);
  const pieces = [...volume.values()].filter((v) => v < crumb).length;
  return {
    mesh: { positions: P, indices: Uint32Array.from(indices) },
    dropped: { pieces, triangles: (I.length - indices.length) / 3 },
  };
}

/** Each part's own field: the draft's stone on its side of the cuts, and under its neighbours about the joints. */
function cutFields(
  asset: Asset,
  spec: CarveSpec,
  draft: Soup,
  from: Uint32Array,
  nodes: readonly (string | null)[],
  g: Grid,
  field: Float32Array,
  nearest: Int32Array,
): Map<string | null, Float32Array> {
  const total = cornerCount(g);
  const main = asset.import?.node ?? null;
  const blur = spec.blur ?? 0.2;
  const places = from.reduce((n, v) => Math.max(n, v), 0) + 1;
  // What lies past a cut, by part: below 0 on its own side.
  const cuts = new Map<string | null, Float32Array>();
  const each = (run: (at: number, p: Vec3) => void) => {
    const p: Vec3 = [0, 0, 0];
    let at = 0;
    for (let k = 0; k < g.n[2]; k++)
      for (let j = 0; j < g.n[1]; j++)
        for (let i = 0; i < g.n[0]; i++) {
          p[0] = g.min[0] + i * g.h;
          p[1] = g.min[1] + j * g.h;
          p[2] = g.min[2] + k * g.h;
          run(at++, p);
        }
  };
  const S = draft.skin;
  if (S)
    for (const [index, node] of nodes.entries()) {
      if (node === null || node === main || !Object.values(asset.import?.bones ?? {}).includes(node))
        continue;
      if (asset.import?.regions?.[node]) continue;
      const planes = spec.cut?.[node];
      if (planes) {
        const side = new Float32Array(total);
        each((at, p) => {
          let past = -Infinity;
          for (const [x, y, z, d] of planes) past = Math.max(past, d - (x * p[0] + y * p[1] + z * p[2]));
          side[at] = past;
        });
        cuts.set(node, side);
        continue;
      }
      const weight = new Float32Array(places);
      for (let v = 0; v < from.length; v++)
        weight[from[v]] =
          (S[v * 4] === index ? S[v * 4 + 2] : 0) +
          (S[v * 4 + 1] === index && S[v * 4] !== index ? S[v * 4 + 3] : 0);
      const share = spread(g, field, nearest, weight, Math.max(1, Math.round(blur / g.h)));
      const edge = spec.share?.[node] ?? 0.5;
      for (let at = 0; at < total; at++) share[at] = (edge - share[at]) * 2 * blur;
      cuts.set(node, share);
    }
  const regions = Object.entries(asset.import?.regions ?? {});
  for (const [node, { min, max, fade }] of regions) {
    const box = new Float32Array(total);
    each((at, p) => {
      box[at] = boxDistance(p, min, max, fade ?? 0);
    });
    for (const other of cuts.values())
      for (let at = 0; at < total; at++) other[at] = Math.max(other[at], -box[at]);
    cuts.set(node, box);
  }
  const rest = new Float32Array(total).fill(-1e3);
  for (const cut of cuts.values()) for (let at = 0; at < total; at++) rest[at] = Math.max(rest[at], -cut[at]);
  cuts.set(main, rest);
  const out = new Map<string | null, Float32Array>();
  for (const [node, cut] of cuts) {
    const own = new Float32Array(total);
    for (let at = 0; at < total; at++) own[at] = Math.max(field[at], cut[at]);
    out.set(node, own);
  }
  // About a joint both sides keep their stone, drawn in under the surface.
  const deep = spec.deep ?? 1.8 * g.h;
  const body = out.get(main);
  for (const [node, balls] of Object.entries(spec.joints ?? {})) {
    const limb = out.get(node);
    if (!limb || !body) continue;
    each((at, p) => {
      if (field[at] > 0) return;
      for (const { at: c, radius, side } of balls) {
        const ball = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - radius;
        if (ball > g.h * 2) continue;
        if (side !== 'limb') body[at] = Math.min(body[at], Math.max(field[at] + deep, ball));
        if (side !== 'body') limb[at] = Math.min(limb[at], Math.max(field[at] + deep * 1.5, ball));
      }
    });
  }
  return out;
}
