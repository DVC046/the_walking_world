// Export to glTF binary on the asset contract (docs/systems/assets.md#the-glb): metres, +Y up, +Z front.
// One scene; its root node is named by the id and carries the body's mesh; each moving node is a child
// at its pivot with its own mesh; each socket an empty child of the node it moves with (the root when
// none), at its point and turned from +Y to its direction (sockets.ts). One primitive per material
// slot, the material named by the slot and nothing else (the client owns the look). Positions, flat
// normals and indices; no textures, no compression. What the asset is rides in the root's extras under
// `ww`. Each clip and each motion is an animation of LINEAR keys on the moving nodes (clips.ts, motion.ts).
// A second variant is a second scene, `<id>#1`, built the same way. The bytes depend only on the built
// asset: a rebuild is byte-identical. Ported from underkeep's kit.
import { Document, Logger, type Material, type Node, WebIO } from '@gltf-transform/core';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import type { AssetInfo, BuiltAsset, BuiltNode } from './build';
import type { BakedAnimation, Channel, ChannelPath } from './clips';
import { assetIO } from './imported';
import type { Vec3 } from './kernel/vec';
import { directionOf, keep, type Socket, socketRotation } from './sockets';

const GENERATOR = 'the walking world assetkit';

function addMesh(doc: Document, name: string, node: BuiltNode, materials: Map<MaterialSlot, Material>) {
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const mesh = doc.createMesh(name);
  for (const { slot, mesh: part } of node.meshes) {
    const small = part.positions.length / 3 <= 0xffff;
    const indices = small ? Uint16Array.from(part.indices) : part.indices;
    const accessor = (
      type: 'VEC2' | 'VEC3' | 'VEC4' | 'SCALAR',
      array: Float32Array | Uint16Array | Uint32Array,
    ) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const primitive = doc
      .createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', part.positions))
      .setAttribute('NORMAL', accessor('VEC3', part.normals))
      .setIndices(accessor('SCALAR', indices))
      .setMaterial(materials.get(slot) ?? null);
    if (part.uvs) primitive.setAttribute('TEXCOORD_0', accessor('VEC2', part.uvs));
    if (part.skin) primitive.setAttribute('_SKIN', accessor('VEC4', part.skin));
    mesh.addPrimitive(primitive);
  }
  return mesh;
}

/** One look as a scene: the root named `name` with the body's mesh, a child per node and per socket. */
function addScene(
  doc: Document,
  name: string,
  info: AssetInfo,
  nodes: readonly BuiltNode[],
  materials: Map<MaterialSlot, Material>,
  extras: Record<string, unknown>,
): Map<string, Node> {
  const root = doc.createNode(name).setExtras({ ww: extras });
  doc.createScene(name).addChild(root);
  const moving = new Map<string, Node>();
  for (const node of nodes) {
    if (node.name === null) {
      root.setMesh(addMesh(doc, name, node, materials));
      continue;
    }
    const child = doc
      .createNode(node.name)
      .setTranslation(node.pivot)
      .setMesh(addMesh(doc, `${name}/${node.name}`, node, materials))
      .setExtras({ ww: { node: node.name } });
    root.addChild(child);
    moving.set(node.name, child);
  }
  for (const [socket, { at, dir, node }] of Object.entries(info.sockets)) {
    const parent = node === undefined ? undefined : moving.get(node);
    const pivot = parent?.getTranslation() ?? [0, 0, 0];
    const local = at.map((v, k) => v - (pivot[k] as number)) as Vec3;
    (parent ?? root).addChild(
      doc
        .createNode(socket)
        .setTranslation(local)
        .setRotation(socketRotation(dir))
        .setExtras({ ww: { socket } }),
    );
  }
  return moving;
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
  if (built.texture) {
    // An imported rework: one texture, on the material of every slot that has `uvs` (what is built onto it has none; the client still owns the look).
    const { image, mimeType } = built.texture;
    if (mimeType === 'image/webp') doc.createExtension(EXTTextureWebP).setRequired(true);
    const texture = doc.createTexture(info.id).setImage(image).setMimeType(mimeType);
    const drawn = new Set(
      built.nodes.flatMap((node) => node.meshes.filter(({ mesh }) => mesh.uvs).map(({ slot }) => slot)),
    );
    const relief =
      built.normalMap &&
      doc
        .createTexture(`${info.id}_normal`)
        .setImage(built.normalMap.image)
        .setMimeType(built.normalMap.mimeType);
    for (const [slot, material] of materials)
      if (drawn.has(slot)) {
        material.setBaseColorTexture(texture);
        if (relief) material.setNormalTexture(relief);
      }
  }

  const moving = addScene(
    doc,
    info.id,
    info,
    built.nodes,
    materials,
    info as unknown as Record<string, unknown>,
  );
  built.variants.slice(1).forEach((nodes, i) => {
    addScene(doc, `${info.id}#${i + 1}`, info, nodes, materials, { variant: i + 1 });
  });

  const buffer = doc.getRoot().listBuffers()[0] ?? null;
  for (const animation of built.animations) {
    const out = doc.createAnimation(animation.name);
    for (const channel of animation.channels) {
      const target = moving.get(channel.node);
      if (!target)
        throw new Error(`the animation '${animation.name}' moves '${channel.node}', which has no mesh`);
      const sampler = doc
        .createAnimationSampler()
        .setInput(doc.createAccessor().setType('SCALAR').setArray(channel.times).setBuffer(buffer))
        .setOutput(
          doc
            .createAccessor()
            .setType(channel.path === 'rotation' ? 'VEC4' : 'VEC3')
            .setArray(channel.values)
            .setBuffer(buffer),
        )
        .setInterpolation('LINEAR');
      out
        .addSampler(sampler)
        .addChannel(
          doc.createAnimationChannel().setTargetNode(target).setTargetPath(channel.path).setSampler(sampler),
        );
    }
  }
  return new WebIO().registerExtensions([EXTTextureWebP]).writeBinary(doc);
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
  /** Read from the empty nodes: the point at rest in the asset's space, the direction, the node. */
  sockets: Record<string, Socket>;
  slots: MaterialSlot[];
  triangles: number;
  bounds: { min: Vec3; max: Vec3 };
  /** Its animations as the file holds them (LINEAR keys only: anything else is refused). */
  animations: BakedAnimation[];
  /** Its scenes: one per variant. */
  variants: number;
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
  const doc = await (await assetIO()).readBinary(bytes);
  const root = doc.getRoot().listScenes()[0]?.listChildren()[0];
  if (!root) throw new Error('the glb has no nodes');
  const info = wwOf(root) as unknown as AssetInfo;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  const nodes: ReadNode[] = [];
  const sockets: Record<string, Socket> = {};
  const readSocket = (child: Node, parent?: Node) => {
    const room = (info.sockets?.[child.getName()] as Socket | undefined)?.room;
    const pivot = parent?.getTranslation() ?? [0, 0, 0];
    sockets[child.getName()] = {
      at: keep(child.getTranslation().map((v, k) => v + (pivot[k] as number)) as Vec3),
      dir: directionOf(child.getRotation()),
      ...(parent && { node: parent.getName() }),
      ...(room && { room }),
    };
  };
  if (root.getMesh()) nodes.push({ name: null, pivot: [0, 0, 0], ...measure(root, min, max) });
  for (const child of root.listChildren()) {
    if (wwOf(child).socket !== undefined) readSocket(child);
    else nodes.push({ name: child.getName(), pivot: child.getTranslation(), ...measure(child, min, max) });
    for (const grandchild of child.listChildren())
      if (wwOf(grandchild).socket !== undefined) readSocket(grandchild, child);
  }
  const used = new Set(nodes.flatMap((node) => node.slots));
  const animations = doc
    .getRoot()
    .listAnimations()
    .map((animation) => ({
      name: animation.getName(),
      channels: animation.listChannels().map((channel): Channel => {
        const sampler = channel.getSampler();
        if (sampler?.getInterpolation() !== 'LINEAR')
          throw new Error(`the animation '${animation.getName()}' is not LINEAR`);
        return {
          node: channel.getTargetNode()?.getName() ?? '',
          path: channel.getTargetPath() as ChannelPath,
          times: Float32Array.from(sampler.getInput()?.getArray() ?? []),
          values: Float32Array.from(sampler.getOutput()?.getArray() ?? []),
        };
      }),
    }));
  return {
    info,
    nodes,
    sockets,
    slots: MATERIAL_SLOTS.filter((slot) => used.has(slot)),
    triangles: nodes.reduce((n, node) => n + node.triangles, 0),
    bounds: { min, max },
    animations,
    variants: doc.getRoot().listScenes().length,
  };
}
