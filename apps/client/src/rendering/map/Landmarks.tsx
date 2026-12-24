// The map's landmark on the game canvas (card M3.C4, docs/game/01-world.md#landmarks): the prop its data names
// (`MapDef.landmark`) on every landmark anchor (`layLandmarks`), by instances, one batch per material slot. A map
// holds one or two, so they are never culled: seen from afar, only the fog takes them (rendering/materials/sky.ts).
import { useEffect, useState } from 'react';
import * as THREE from 'three/webgpu';
import { materials } from '../materials/library';
import { pieceLooks } from './models';
import { layLandmarks } from './pieces';

const matrix = new THREE.Matrix4();

export function Landmarks({ id, anchors }: { id: string; anchors: readonly { x: number; z: number }[] }) {
  const [meshes, setMeshes] = useState<THREE.InstancedMesh[]>([]);

  useEffect(() => {
    let live = true;
    let made: THREE.InstancedMesh[] = [];
    const placed = layLandmarks(anchors);
    if (placed.length === 0) return;
    pieceLooks(id)
      .then((looks) => {
        if (!live) return;
        const library = materials();
        made = (looks[0] ?? []).map(({ slot, geometry }) => {
          const mesh = new THREE.InstancedMesh(geometry, library.get(slot), placed.length);
          mesh.name = `${id}/${slot}`;
          placed.forEach((p, i) => {
            mesh.setMatrixAt(i, matrix.makeRotationY(p.yaw).setPosition(p.x, 0, p.z));
          });
          mesh.frustumCulled = false;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          return mesh;
        });
        setMeshes(made);
      })
      .catch((e) => console.error(`the landmark ${id} could not be loaded`, e));
    return () => {
      live = false;
      // The geometries and materials are the cache's; each batch's instance buffer is its own.
      for (const m of made) m.dispose();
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
