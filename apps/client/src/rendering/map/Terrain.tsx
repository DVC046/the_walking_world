// The ground on the canvas (docs/systems/terrain.md): the relief's chunks in view held in the slots of one geometry, so
// the whole ground is one draw (and one shadow) whatever the map's size: on a mid phone three's cost is per object. A
// chunk is sculpted as the view nears it, one a frame (the first view at once, behind the loading screen), and its slot is
// taken again once the view has left it. Beyond the map all is cliff, so the edge never shows a void.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { reducedMotion } from '../../settings/settings';
import { groundMaterial, groundUniforms } from './ground-material';
import type { GroundMap } from './pieces';
import { CHUNK, DENSITY, Relief } from './relief';

/** Chunks held at once: the widest frame on a desktop sees some forty; a low camera's scene asks for more (`Low`). */
const SLOTS = 64;

/** A scene seen from low down: the ground is gathered about a place, not where the camera's line meets the ground. */
export interface Low {
  readonly x: number;
  readonly z: number;
  readonly slots: number;
}
const SIDE = CHUNK * DENSITY;
const VERTICES = (SIDE + 1) ** 2;
const CORNERS = SIDE * SIDE * 6;
/** A chunk's bounding sphere (its middle 1.5 m up), and how far outside the view one is already made, in m. */
const RADIUS = Math.hypot(CHUNK / 2, CHUNK / 2, 2);
const AHEAD = 5;
/** Nothing past this from the camera's look is gathered: the fog is whole. */
const REACH = 90;

interface Slot {
  key: string;
  /** The frame it was last wanted. */
  wanted: number;
}

const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();
const sphere = new THREE.Sphere();
const look = new THREE.Vector3();

/** Left on static usage: three uploads a dynamic attribute whole every frame it is drawn, changed or not (9 MB of ground). */
function makeGeometry(slots: number) {
  const g = new THREE.BufferGeometry();
  const add = (name: string, size: number) => {
    const a = new THREE.BufferAttribute(new Float32Array(slots * VERTICES * size), size);
    g.setAttribute(name, a);
    return a;
  };
  const position = add('position', 3);
  const normal = add('normal', 3);
  const surf = add('surf', 4);
  const index = new THREE.BufferAttribute(new Uint32Array(slots * CORNERS), 1);
  g.setIndex(index);
  g.setDrawRange(0, 0);
  return { g, position, normal, surf, index };
}

export function Terrain({ map, low }: { map: GroundMap; low?: Low }) {
  const camera = useThree((s) => s.camera);
  const made = useMemo(
    () => ({ ...makeGeometry(low?.slots ?? SLOTS), relief: new Relief(map), slots: [] as Slot[] }),
    [map, low],
  );
  const [material, setMaterial] = useState<THREE.MeshStandardNodeMaterial | null>(null);
  const frame = useRef(0);
  const still = useMemo(reducedMotion, []);

  useEffect(() => {
    let live = true;
    groundMaterial()
      .then((m) => live && setMaterial(m))
      .catch((e) => console.error('the ground could not be loaded', e));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => () => made.g.dispose(), [made]);

  useFrame((_, dt) => {
    if (!still) groundUniforms.time.value += Math.min(dt, 0.1);
    const now = ++frame.current;
    const { relief, slots } = made;
    camera.updateMatrixWorld();
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    camera.getWorldDirection(look);
    const t = look.y < -1e-3 ? -camera.position.y / look.y : 0;
    if (low) look.set(low.x, 0, low.z);
    else look.multiplyScalar(t).add(camera.position);

    // The chunks the view meets, or will soon; those missing, the nearest to its middle first.
    const reach = Math.ceil(REACH / CHUNK);
    const [ci, ck] = [Math.floor(look.x / CHUNK), Math.floor(look.z / CHUNK)];
    const missing: { i: number; k: number; key: string; near: number; seen: boolean }[] = [];
    for (let k = ck - reach; k <= ck + reach; k++)
      for (let i = ci - reach; i <= ci + reach; i++) {
        sphere.center.set((i + 0.5) * CHUNK, 1.5, (k + 0.5) * CHUNK);
        sphere.radius = RADIUS + AHEAD;
        if (!frustum.intersectsSphere(sphere)) continue;
        const key = `${i},${k}`;
        const slot = slots.find((s) => s.key === key);
        if (slot) {
          slot.wanted = now;
          continue;
        }
        sphere.radius = RADIUS;
        missing.push({
          i,
          k,
          key,
          near: Math.hypot(sphere.center.x - look.x, sphere.center.z - look.z),
          seen: frustum.intersectsSphere(sphere),
        });
      }
    if (missing.length === 0) return;
    missing.sort((a, b) => a.near - b.near);
    // Those in view at once (the first view, a recall's flight), one of the others a frame.
    const todo = missing.filter((m, n) => m.seen || n === 0);
    for (const m of todo) {
      let at = slots.length;
      if (at >= (low?.slots ?? SLOTS)) {
        at = 0;
        slots.forEach((s, n) => {
          if (s.wanted < (slots[at] as Slot).wanted) at = n;
        });
        if ((slots[at] as Slot).wanted === now) break;
      }
      slots[at] = { key: m.key, wanted: now };
      const c = relief.chunk(m.i, m.k);
      const put = (a: THREE.BufferAttribute, from: Float32Array) => {
        (a.array as Float32Array).set(from, at * from.length);
        a.addUpdateRange(at * from.length, from.length);
        a.needsUpdate = true;
      };
      put(made.position, c.position);
      put(made.normal, c.normal);
      put(made.surf, c.surf);
      const index = made.index.array as Uint32Array;
      const [first, base] = [at * CORNERS, at * VERTICES];
      for (let q = 0; q < CORNERS; q++) index[first + q] = base + (c.index[q] as number);
      made.index.addUpdateRange(first, CORNERS);
      made.index.needsUpdate = true;
      made.g.setDrawRange(0, slots.length * CORNERS);
    }
  }, 0);

  if (!material) return null;
  return (
    <mesh
      name="terrain"
      geometry={made.g}
      material={material}
      frustumCulled={false}
      castShadow
      receiveShadow
    />
  );
}
