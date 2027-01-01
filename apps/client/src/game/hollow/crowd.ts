// A kind of Hollow as one draw for its solid slots and one a glow slot (cards M3.C5, M5.D6, docs/systems/effects.md#the-hollow). Its baked parts
// (bake.ts) of a slot are one geometry, each vertex tagged with its part; the keys of every clip are one float
// texture (a row a key, four texels a part: its matrix's columns). A body is an instance: where it stands (`place`:
// x, y, z and its squash as it sinks) and how it turns (`turn`: cos, sin of its facing, the row of its clip's key),
// so the vertex reads its part's matrix at that key and stands it in the world. The shadow pass draws the same
// position, so a slot casts its whole shadow in one draw.
import type { MaterialSlot } from '@ww/shared/rules/assets';
import {
  attribute,
  Fn,
  float,
  instancedDynamicBufferAttribute,
  int,
  ivec2,
  mat4,
  positionGeometry,
  textureLoad,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { kitTags, rim } from '../../rendering/materials/library';
import { SCENE } from '../../rendering/palette';
import { bySlot, drawnAs, mergePieces } from '../merge';
import { type BakedKind, FRAMES } from './bake';

export interface MergedSlot {
  /** A glow slot, or the solid slots together (each vertex its slot's look: `kitMaterial`). */
  readonly slot: MaterialSlot | 'solid';
  /** The slot's parts as one geometry, `part` the first texel of each vertex's part in the keys' row. */
  readonly geometry: THREE.BufferGeometry;
  /** It holds the part that casts the kind's shadow. */
  readonly shadow: boolean;
  /** An imported rework's texture (every part of a model shares it; card M5.C10), else null. */
  readonly map: THREE.Texture | null;
}

export interface MergedKind {
  readonly slots: readonly MergedSlot[];
  /** Every clip's keys: row `clip × (FRAMES + 1) + frame`, texels `4·part` to `4·part + 3` its matrix's columns. */
  readonly keys: THREE.DataTexture;
}

/** One body's per-instance data, shared by the kind's slots. */
export interface CrowdBuffers {
  readonly place: THREE.InstancedBufferAttribute;
  readonly turn: THREE.InstancedBufferAttribute;
}

const merged = new WeakMap<BakedKind, MergedKind>();

/** The kind's slots and keys, made once per baked model (kept for the page's life, like the bake). */
export function mergedKind(baked: BakedKind): MergedKind {
  let made = merged.get(baked);
  if (!made) {
    made = merge(baked);
    merged.set(baked, made);
  }
  return made;
}

/**
 * A crowd's geometry without its normals: its material shades the faces flat (`crowdMaterial`), and a textured kind's `uv`
 * with the parts' tags, the look's and the bodies' buffers would pass the eight vertex buffers a WebGPU pipeline may
 * have (card M5.B5: the imported Hollow).
 */
function flat(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.deleteAttribute('normal');
  return geometry;
}

/** The row of `clip`'s key `frame` in the keys. */
export const keyRow = (clip: number, frame: number): number => Math.max(0, clip) * (FRAMES + 1) + frame;

/** A solid part's look as vertex tags. */
const kitOf = (p: { slot: MaterialSlot } | undefined) => kitTags(p?.slot ?? 'hollow_flesh');

function merge(baked: BakedKind): MergedKind {
  const parts = baked.parts.map((p, i) => ({ ...p, i }));
  const slots = [...bySlot(parts, (p) => drawnAs(p.slot))].map(([slot, list]) => ({
    slot,
    geometry: flat(
      mergePieces(
        list.map((p) => ({ geometry: p.geometry })),
        [
          { name: 'part', itemSize: 1, type: 'float', of: (j) => [4 * (list[j]?.i ?? 0)] },
          ...(slot === 'solid'
            ? [
                { name: 'kit', itemSize: 4, type: 'float' as const, of: (j: number) => kitOf(list[j]).kit },
                { name: 'trim', itemSize: 3, type: 'float' as const, of: (j: number) => kitOf(list[j]).trim },
              ]
            : []),
        ],
      ),
    ),
    shadow: list.some((p) => p.shadow),
    map: list.find((p) => p.map)?.map ?? null,
  }));
  const width = 4 * Math.max(1, parts.length);
  const rows = baked.clips.length * (FRAMES + 1);
  const data = new Float32Array(width * rows * 4);
  const identity = new THREE.Matrix4().toArray();
  baked.parts.forEach((p, i) => {
    for (let c = 0; c < baked.clips.length; c++)
      for (let f = 0; f <= FRAMES; f++) {
        const at = (keyRow(c, f) * width + 4 * i) * 4;
        const keys = p.keys[c];
        if (keys) data.set(keys.subarray(f * 16, f * 16 + 16), at);
        else data.set(identity, at);
      }
  });
  const keys = new THREE.DataTexture(data, width, rows, THREE.RGBAFormat, THREE.FloatType);
  keys.magFilter = THREE.NearestFilter;
  keys.minFilter = THREE.NearestFilter;
  keys.generateMipmaps = false;
  keys.needsUpdate = true;
  return { slots, keys };
}

/** Per-instance buffers for `size` bodies (squash 1: standing). */
export function crowdBuffers(size: number): CrowdBuffers {
  const place = new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4);
  const turn = new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4);
  return { place, turn };
}

/** Writes body `n`: at (x, y, z) facing `facing`, squashed to `squash` of its height, at key `row`. */
export function placeBody(
  b: CrowdBuffers,
  n: number,
  x: number,
  y: number,
  z: number,
  facing: number,
  squash: number,
  row: number,
): void {
  b.place.setXYZW(n, x, y, z, squash);
  b.turn.setXYZW(n, Math.cos(facing), Math.sin(facing), row, 0);
}

/**
 * The library's material for a slot, its vertices placed by the keys and the buffers (the mesh's own instance
 * matrices stay the identity). A copy: the caller disposes it.
 */
export function crowdMaterial(
  base: THREE.MeshStandardNodeMaterial,
  keys: THREE.DataTexture,
  b: CrowdBuffers,
  /** How much larger than its body in the simulation it is drawn: the small ones a little, to be seen on a phone. */
  grown = 1,
): THREE.MeshStandardNodeMaterial {
  const material = base.clone();
  // The vertex is moved here but its normal is not: the faces' own (a textured kit shades smooth elsewhere).
  material.flatShading = true;
  // The dark of their bodies cut from the ash's dark by their own violet along the edge.
  const edge = rim(SCENE.hollow, 0.62, 2.2);
  // Near black against the pale road, so a swarm reads as shapes on a phone.
  if (material.colorNode) material.colorNode = (material.colorNode as THREE.Node<'vec3'>).mul(0.62);
  const glow = material.emissiveNode as THREE.Node<'vec3'> | null;
  material.emissiveNode = glow ? glow.add(edge) : edge;
  const place = perBody(b.place);
  const turn = perBody(b.turn);
  material.positionNode = Fn(() => {
    const first = int(attribute('part', 'float'));
    const row = int(turn.z.add(float(0.5)));
    const column = (j: number) => textureLoad(keys, ivec2(first.add(j), row));
    const local = mat4(column(0), column(1), column(2), column(3)).mul(vec4(positionGeometry, 1)).xyz.toVar();
    local.mulAssign(grown);
    // makeRotationY(facing): x' = c·x + s·z, z' = −s·x + c·z.
    return vec3(
      turn.x.mul(local.x).add(turn.y.mul(local.z)).add(place.x),
      local.y.mul(place.w).add(place.y),
      turn.x.mul(local.z).sub(turn.y.mul(local.x)).add(place.z),
    );
  })();
  return material;
}

/** An instance attribute of four numbers, as a node. */
const perBody = (a: THREE.InstancedBufferAttribute) =>
  instancedDynamicBufferAttribute(a, 'vec4') as unknown as THREE.Node<'vec4'>;
