// A Hollow's model made ready to draw by instances (docs/systems/effects.md). Its parts are rigid on
// their nodes, so each clip is sampled once at `FRAMES + 1` keys into every part's matrix in the model's frame; a
// body on screen is then its place times the part's matrix at its clip's key, and the whole crowd of a kind is one
// draw per part. Made once per model and kept for the page's life, like the models themselves (rendering/map/models.ts).
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import * as THREE from 'three/webgpu';
import { loadModel, variantScene } from '../../rendering/map/models';
import { mapOf } from '../../rendering/materials/library';

/** Keys per clip, its end included once more (a clip is of normalized length: the client stretches it). */
export const FRAMES = 24;

export interface BakedPart {
  /** The glb's own geometry (the model's cache owns it: never disposed here). */
  readonly geometry: THREE.BufferGeometry;
  readonly slot: MaterialSlot;
  /** An imported rework's texture (the geometry has its `uv`), else null (card M5.C10). */
  readonly map: THREE.Texture | null;
  /** Per clip, `FRAMES + 1` matrices of 16 numbers: the part in the model's frame at each key. */
  readonly keys: readonly Float32Array[];
  /** One part of a kind casts its shadow: the biggest (a shadow draw per kind, not per part). */
  readonly shadow: boolean;
}

export interface BakedKind {
  readonly parts: readonly BakedPart[];
  /** The clips' names, in the model's order (`keys` follows it). */
  readonly clips: readonly string[];
}

const baked = new Map<string, Promise<BakedKind>>();

if (import.meta.hot) import.meta.hot.on('ww:assets', () => baked.clear());

const isSlot = (name: string | undefined): name is MaterialSlot =>
  !!name && (MATERIAL_SLOTS as readonly string[]).includes(name);

/** The model's parts and each clip's keys, made once per asset. */
export function bakeKind(asset: string): Promise<BakedKind> {
  let made = baked.get(asset);
  if (!made) {
    made = loadModel(asset).then((gltf) => bake(variantScene(gltf, asset, 0), gltf.animations));
    baked.set(asset, made);
    made.catch(() => baked.delete(asset));
  }
  return made;
}

function bake(source: THREE.Object3D, animations: readonly THREE.AnimationClip[]): BakedKind {
  const scene = source.clone(true);
  scene.position.set(0, 0, 0);
  scene.quaternion.identity();
  scene.scale.set(1, 1, 1);
  const meshes: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && isSlot((mesh.material as THREE.Material | undefined)?.name)) meshes.push(mesh);
  });
  // A motion (`motion/<node>`) loops on its own; the clips are what the simulation's state picks.
  const clips = animations.filter((c) => !c.name.startsWith('motion/'));
  const keys = meshes.map(() => clips.map(() => new Float32Array((FRAMES + 1) * 16)));
  const mixer = new THREE.AnimationMixer(scene);
  clips.forEach((clip, c) => {
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    for (let f = 0; f <= FRAMES; f++) {
      action.reset().play();
      // Just short of the end: the last key, never the wrap to the first.
      action.time = Math.min((f / FRAMES) * clip.duration, clip.duration - 1e-4);
      mixer.update(0);
      scene.updateMatrixWorld(true);
      meshes.forEach((mesh, m) => {
        mesh.matrixWorld.toArray(keys[m]?.[c] as Float32Array, f * 16);
      });
    }
    action.stop();
  });
  mixer.stopAllAction();
  mixer.uncacheRoot(scene);
  if (clips.length === 0) {
    scene.updateMatrixWorld(true);
    meshes.forEach((mesh, m) => {
      const rest = new Float32Array((FRAMES + 1) * 16);
      for (let f = 0; f <= FRAMES; f++) mesh.matrixWorld.toArray(rest, f * 16);
      keys[m]?.push(rest);
    });
  }
  const size = (m: THREE.Mesh) => m.geometry.getAttribute('position')?.count ?? 0;
  const biggest = meshes.reduce((best, m, i) => (size(m) > size(meshes[best] as THREE.Mesh) ? i : best), 0);
  return {
    parts: meshes.map((mesh, m) => ({
      geometry: mesh.geometry,
      slot: (mesh.material as THREE.Material).name as MaterialSlot,
      map: mapOf(mesh.material),
      keys: keys[m] ?? [],
      shadow: m === biggest,
    })),
    clips: clips.length ? clips.map((c) => c.name) : ['rest'],
  };
}
