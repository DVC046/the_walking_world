// What the game canvas draws, counted object by object (card M5.D6): for the dev handle (`window.__game.scene()`)
// when a frame's cost is traced. Three's cost on a mid phone is per drawn object (docs/systems/performance.md), so
// this lists the objects in view: how many cast a shadow, how many are transparent, and which part of the scene
// (its top-level child, named or not) holds them. Development and profile builds read it; nothing calls it per frame.
import * as THREE from 'three/webgpu';

export interface SceneGroup {
  /** The scene's top-level child holding them: its name, else its type and place. */
  readonly owner: string;
  readonly objects: number;
  readonly instances: number;
  readonly shadows: number;
  readonly transparent: number;
  /** Its objects one by one (`name/material`, `#` on an imported texture, `*` when it casts a shadow), when asked for by its owner. */
  readonly list?: readonly string[];
}

export interface SceneInventory {
  /** Objects drawn in the camera's view (meshes, points, lines, sprites; an instanced mesh is one). */
  readonly objects: number;
  /** Of them, the ones that cast a shadow (drawn again in the shadow pass, wherever the light sees them). */
  readonly shadows: number;
  readonly transparent: number;
  /** Visible objects outside the view (culled by three, still walked each frame). */
  readonly culled: number;
  /** Distinct materials among the drawn. */
  readonly materials: number;
  readonly groups: readonly SceneGroup[];
}

const frustum = new THREE.Frustum();
const matrix = new THREE.Matrix4();

function drawable(o: THREE.Object3D): o is THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite {
  return (
    (o as THREE.Mesh).isMesh === true ||
    (o as THREE.Points).isPoints === true ||
    (o as THREE.Line).isLine === true ||
    (o as THREE.Sprite).isSprite === true
  );
}

function inView(o: THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite): boolean {
  if (!o.frustumCulled) return true;
  if ((o as THREE.Sprite).isSprite) return frustum.intersectsSprite(o as THREE.Sprite);
  return frustum.intersectsObject(o);
}

/** The objects `scene` draws through `camera` now, grouped by the scene's top-level children; `detail` lists that group's. */
export function inventory(scene: THREE.Scene, camera: THREE.Camera, detail?: string): SceneInventory {
  matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(matrix);
  const groups = new Map<
    string,
    { objects: number; instances: number; shadows: number; transparent: number; list?: string[] }
  >();
  const materials = new Set<THREE.Material>();
  let objects = 0;
  let shadows = 0;
  let transparent = 0;
  let culled = 0;
  scene.children.forEach((top, i) => {
    const owner = top.name || `${i}:${top.type}`;
    top.traverseVisible((o) => {
      if (!drawable(o)) return;
      if (!inView(o)) {
        culled++;
        return;
      }
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const clear = list.some((m) => m.transparent);
      for (const m of list) materials.add(m);
      const g = groups.get(owner) ?? { objects: 0, instances: 0, shadows: 0, transparent: 0 };
      g.objects++;
      g.instances += (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 1;
      if (o.castShadow) g.shadows++;
      if (clear) g.transparent++;
      if (owner === detail || detail === '*') {
        g.list = g.list ?? [];
        g.list.push(
          `${o.name || o.type}/${list.map((m) => `${m.name || m.type}${m.userData.map ? '#' : ''}`).join('+')}${o.castShadow ? '*' : ''}`,
        );
      }
      groups.set(owner, g);
      objects++;
      if (o.castShadow) shadows++;
      if (clear) transparent++;
    });
  });
  return {
    objects,
    shadows,
    transparent,
    culled,
    materials: materials.size,
    groups: [...groups.entries()]
      .map(([owner, g]) => ({ owner, ...g }))
      .sort((a, b) => b.objects - a.objects),
  };
}
