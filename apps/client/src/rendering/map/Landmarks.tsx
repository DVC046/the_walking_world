// The map's landmark on the game canvas (card M3.C4, docs/game/01-world.md#landmarks): the prop its data names
// (`MapDef.landmark`) on every landmark anchor (`layLandmarks`), by instances, one batch for its solid slots (the kit, game/merge.ts) and one a glow slot
// (an imported rework: one batch, its texture on the lit kit, card M5.C10). A map
// holds one or two, so they are never culled: seen from afar, only the fog takes them (rendering/materials/sky.ts).
import { useEffect, useState } from 'react';
import * as THREE from 'three/webgpu';
import { kitLook } from '../../game/merge';
import { kitMaterial, materials } from '../materials/library';
import { carved, masonry } from '../materials/masonry';
import { pieceLooks } from './models';
import { layLandmarks } from './pieces';

const matrix = new THREE.Matrix4();
let kit: THREE.MeshStandardNodeMaterial | undefined;
const textured = new WeakMap<THREE.Texture, THREE.MeshStandardNodeMaterial>();

/** A landmark's kit: its solid slots, or an imported rework's every slot on its texture (lit). */
function landmarkKit(map: THREE.Texture | null): THREE.MeshStandardNodeMaterial {
  if (!map) {
    if (!kit) {
      kit = kitMaterial('landmark_kit');
      masonry(kit, false);
    }
    return kit;
  }
  let made = textured.get(map);
  if (!made) {
    made = kitMaterial('landmark_kit', true, map);
    carved(made);
    textured.set(map, made);
  }
  return made;
}

export function Landmarks({ id, anchors }: { id: string; anchors: readonly { x: number; z: number }[] }) {
  const [meshes, setMeshes] = useState<THREE.InstancedMesh[]>([]);

  useEffect(() => {
    let live = true;
    let made: THREE.InstancedMesh[] = [];
    let own: THREE.BufferGeometry[] = [];
    const placed = layLandmarks(anchors);
    if (placed.length === 0) return;
    pieceLooks(id)
      .then((looks) => {
        if (!live) return;
        const library = materials();
        const parts = kitLook(looks[0] ?? []);
        own = parts.filter((p) => p.merged).map((p) => p.geometry);
        made = parts.map(({ slot, geometry, map }) => {
          const material = slot === 'solid' ? landmarkKit(map) : library.get(slot);
          const mesh = new THREE.InstancedMesh(geometry, material, placed.length);
          mesh.name = `${id}/${slot}`;
          placed.forEach((p, i) => {
            mesh.setMatrixAt(i, matrix.makeRotationY(p.yaw).setPosition(p.x, 0, p.z));
          });
          mesh.frustumCulled = false;
          mesh.castShadow = slot === 'solid';
          mesh.receiveShadow = true;
          return mesh;
        });
        setMeshes(made);
      })
      .catch((e) => console.error(`the landmark ${id} could not be loaded`, e));
    return () => {
      live = false;
      // The slots' geometries and the materials are the caches'; each batch's instance buffer and the merged solid
      // geometry are its own.
      for (const m of made) m.dispose();
      for (const g of own) g.dispose();
      setMeshes([]);
    };
  }, [id, anchors]);

  return (
    <group name="landmarks">
      {meshes.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </group>
  );
}
