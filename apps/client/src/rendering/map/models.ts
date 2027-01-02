// The kit's models in the scene (docs/systems/assets.md#in-the-client): the manifest from `/models/`, each glb
// loaded once and kept for the page's life (a handful of small files: leaving a map frees what was made of them,
// never the models themselves). A piece's look is its meshes baked into one geometry per material slot, ready
// to draw by instances; an actor's is a dressed copy of its scene. A rebuild of the assets (`ww:assets`, in
// development) empties the cache: the next map loads the new ones.
import {
  type AssetManifest,
  MANIFEST_FILE,
  MODELS_URL,
  modelUrl,
  parseManifest,
} from '@ww/pipeline/manifest';
import { MATERIAL_SLOTS, type MaterialSlot } from '@ww/shared/rules/assets';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type * as THREE from 'three/webgpu';
import { keepReliefs, mapOf, materials } from '../materials/library';

let manifest: Promise<AssetManifest> | null = null;
const gltfs = new Map<string, Promise<GLTF>>();
const looks = new Map<string, Promise<SlotGeometry[][]>>();
/** Loads under way (the manifest, glb files): the loading screen waits for none (docs/systems/site.md#the-loading-screen). */
let inFlight = 0;
export const modelsLoading = (): number => inFlight;
export function tracked<T>(load: Promise<T>): Promise<T> {
  inFlight++;
  load.then(
    () => inFlight--,
    () => inFlight--,
  );
  return load;
}

if (import.meta.hot)
  import.meta.hot.on('ww:assets', () => {
    manifest = null;
    gltfs.clear();
    looks.clear();
  });

export function loadManifest(): Promise<AssetManifest> {
  manifest ??= tracked(
    fetch(`${MODELS_URL}${MANIFEST_FILE}`, { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error(`the asset manifest: ${r.status}`);
        return r.json();
      })
      .then(parseManifest)
      .catch((e) => {
        manifest = null;
        throw e;
      }),
  );
  return manifest;
}

/** An asset's glb, loaded once. */
export async function loadModel(id: string): Promise<GLTF> {
  const url = modelUrl(await loadManifest(), id);
  let gltf = gltfs.get(url);
  if (!gltf) {
    // An imported rework is meshopt-compressed (manifest `texture`, ADR 0027).
    gltf = tracked(
      new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .loadAsync(url)
        .then((g) => {
          for (const s of g.scenes) keepReliefs(s);
          return g;
        }),
    );
    gltfs.set(url, gltf);
    gltf.catch(() => gltfs.delete(url));
  }
  return gltf;
}

/** The scene of variant `k`: `<id>`, then `<id>#1`, `<id>#2`… (tools/assetkit/src/glb.ts). */
export function variantScene(gltf: GLTF, id: string, k: number): THREE.Object3D {
  const name = k === 0 ? id : `${id}#${k}`;
  const scene = gltf.scenes.find((s) => s.name === name) ?? gltf.scenes[k];
  if (!scene) throw new Error(`the model ${id} has no variant ${k}`);
  return scene;
}

/** One slot of one look, in the piece's own space. */
export interface SlotGeometry {
  readonly slot: MaterialSlot;
  readonly geometry: THREE.BufferGeometry;
  /** An imported rework's texture (the geometry has its `uv`), null for what is built in code, also onto an import. */
  readonly map: THREE.Texture | null;
}

const isSlot = (name: string | undefined): name is MaterialSlot =>
  !!name && (MATERIAL_SLOTS as readonly string[]).includes(name);

/** A piece's looks, by variant: one geometry per slot, its nodes' places baked in. Made once per model. */
export function pieceLooks(id: string): Promise<SlotGeometry[][]> {
  let made = looks.get(id);
  if (!made) {
    made = loadModel(id).then((gltf) => {
      const all: SlotGeometry[][] = [];
      for (let k = 0; k < gltf.scenes.length; k++) {
        const scene = variantScene(gltf, id, k);
        scene.updateMatrixWorld(true);
        const bySlot = new Map<MaterialSlot, THREE.BufferGeometry[]>();
        const maps = new Map<MaterialSlot, THREE.Texture | null>();
        scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          const name = (mesh.material as THREE.Material | undefined)?.name;
          if (!mesh.isMesh || !isSlot(name)) return;
          maps.set(name, mapOf(mesh.material));
          const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
          bySlot.set(name, [...(bySlot.get(name) ?? []), g]);
        });
        all.push(
          [...bySlot].map(([slot, parts]) => ({
            slot,
            map: maps.get(slot) ?? null,
            geometry:
              (parts.length > 1 ? mergeGeometries(parts) : null) ?? (parts[0] as THREE.BufferGeometry),
          })),
        );
      }
      return all;
    });
    looks.set(id, made);
    made.catch(() => looks.delete(id));
  }
  return made;
}

/** A dressed copy of an asset's first look, its animations alongside (an actor: the Wayfarer, its blade). */
export async function actorModel(
  id: string,
): Promise<{ root: THREE.Object3D; clips: THREE.AnimationClip[] }> {
  const gltf = await loadModel(id);
  const root = variantScene(gltf, id, 0).clone(true);
  materials().dress(root);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return { root, clips: gltf.animations };
}
