// Export to glTF binary on the asset contract (docs/systems/assets.md#the-glb): metres, +Y up, +Z front.
// One scene; its root node is named by the id and carries the body's mesh; each moving node is a child
// at its pivot with its own mesh; each socket an empty child at its point. One primitive per material
// slot, the material named by the slot and nothing else (the client owns the look). Positions, flat
// normals and indices; no textures, no compression. What the asset is rides in the root's extras under
// `ww`. The bytes depend only on the built asset: a rebuild is byte-identical. Ported from underkeep's kit.
import { Document, Logger, type Material, type Node, WebIO } from '@gltf-transform/core';
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import type { AssetInfo, BuiltAsset, BuiltNode } from './build';
import type { Vec3 } from './kernel/vec';

const GENERATOR = 'the walking world assetkit';

function addMesh(doc: Document, name: string, node: BuiltNode, materials: Map<MaterialSlot, Material>) {
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const mesh = doc.createMesh(name);
  for (const { slot, mesh: part } of node.meshes) {
    const small = part.positions.length / 3 <= 0xffff;
    const indices = small ? Uint16Array.from(part.indices) : part.indices;
    const accessor = (type: 'VEC3' | 'SCALAR', array: Float32Array | Uint16Array | Uint32Array) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    mesh.addPrimitive(
      doc
        .createPrimitive()
        .setAttribute('POSITION', accessor('VEC3', part.positions))
        .setAttribute('NORMAL', accessor('VEC3', part.normals))
        .setIndices(accessor('SCALAR', indices))
        .setMaterial(materials.get(slot) ?? null),
    );
  }
  return mesh;
}

/** The glb's bytes. */
export async function toGlb(built: BuiltAsset): Promise<Uint8Array> {
  const { info } = built;
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  doc.getRoot().getAsset().generator = GENERATOR;
  doc.createBuffer();
  const materials = new Map<MaterialSlot, Material>();
  for (const slot of info.slots)
    materials.set(slot, doc.createMaterial(slot).setRoughnessFactor(1).setMetallicFactor(0));

  const root = doc.createNode(info.id).setExtras({ ww: info });
  doc.createScene(info.id).addChild(root);
  for (const node of built.nodes) {
    if (node.name === null) {
      root.setMesh(addMesh(doc, info.id, node, materials));
      continue;
    }
    root.addChild(
      doc
        .createNode(node.name)
        .setTranslation(node.pivot)
        .setMesh(addMesh(doc, `${info.id}/${node.name}`, node, materials))
        .setExtras({ ww: { node: node.name } }),
    );
  }
  for (const [name, at] of Object.entries(info.sockets))
    root.addChild(
      doc
        .createNode(name)
        .setTranslation(at)
        .setExtras({ ww: { socket: name } }),
    );
  return new WebIO().writeBinary(doc);
}

export interface ReadNode {
  /** null: the body. */
  name: string | null;
  pivot: Vec3;
  slots: MaterialSlot[];
  triangles: number;
}

export interface ReadAsset {
  /** What the file says of itself. */
  info: AssetInfo;
  /** What its nodes and meshes hold, measured. */
  nodes: ReadNode[];
  sockets: Record<string, Vec3>;
  slots: MaterialSlot[];
  triangles: number;
  bounds: { min: Vec3; max: Vec3 };
}

const wwOf = (node: Node): Record<string, unknown> =>
  ((node.getExtras() as { ww?: Record<string, unknown> }).ww ?? {}) as Record<string, unknown>;

/** One node's mesh: its slots and triangles; grows `min` and `max` by its vertices, at rest. */
function measure(node: Node, min: Vec3, max: Vec3) {
  const slots: MaterialSlot[] = [];
  let triangles = 0;
  const [tx, ty, tz] = node.getWorldTranslation();
  for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
    const slot = primitive.getMaterial()?.getName() as MaterialSlot;
    if (!MATERIAL_SLOTS.includes(slot)) throw new Error(`'${slot}' is not a material slot of the library`);
    slots.push(slot);
    triangles += (primitive.getIndices()?.getCount() ?? 0) / 3;
    const position = primitive.getAttribute('POSITION');
    const p: number[] = [];
    for (let i = 0; i < (position?.getCount() ?? 0); i++) {
      position?.getElement(i, p);
      const world: Vec3 = [(p[0] as number) + tx, (p[1] as number) + ty, (p[2] as number) + tz];
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k] as number, world[k] as number);
        max[k] = Math.max(max[k] as number, world[k] as number);
      }
    }
  }
  return { slots, triangles };
}

/** Reads a glb the kit wrote, with gltf-transform: what it says of itself and what it holds. */
export async function readGlb(bytes: Uint8Array): Promise<ReadAsset> {
  const doc = await new WebIO().readBinary(bytes);
  const root = doc.getRoot().listScenes()[0]?.listChildren()[0];
  if (!root) throw new Error('the glb has no nodes');
  const info = wwOf(root) as unknown as AssetInfo;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  const nodes: ReadNode[] = [];
  const sockets: Record<string, Vec3> = {};
  if (root.getMesh()) nodes.push({ name: null, pivot: [0, 0, 0], ...measure(root, min, max) });
  for (const child of root.listChildren()) {
    if (child.getMesh())
      nodes.push({ name: child.getName(), pivot: child.getTranslation(), ...measure(child, min, max) });
    else sockets[child.getName()] = child.getTranslation();
  }
  const used = new Set(nodes.flatMap((node) => node.slots));
  return {
    info,
    nodes,
    sockets,
    slots: MATERIAL_SLOTS.filter((slot) => used.has(slot)),
    triangles: nodes.reduce((n, node) => n + node.triangles, 0),
    bounds: { min, max },
  };
}
