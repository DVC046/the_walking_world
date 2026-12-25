// The map's ground on the game canvas (docs/systems/client.md#the-map): the pieces `layGround` places, drawn by
// instances, one batch per piece, variant and material slot (some twenty draws whatever the map's size). A module
// is tens of thousands of triangles and a map many modules, so each batch holds only the pieces in view: when the
// camera has moved, the cells under its view (and a margin for the shadows of what stands just outside) are
// gathered again. Under it all a wide plain of ash, so the map's edge never shows the void.
import { useFrame, useThree } from '@react-three/fiber';
import { ASSET_CONTRACT } from '@ww/shared/rules/assets';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { materials } from '../materials/library';
import { showInstances } from '../perf/instances';
import { pieceLooks, type SlotGeometry } from './models';
import { cellRect, type GroundMap, type KitRole, layGround, MARCHES_KIT, type Placement } from './pieces';

/** The camera moves this far (m) before the view's cells are gathered again; the view is grown to cover it. */
const REFRESH = 0.75;
/** How far past the view a tall piece is still drawn, for its shadow (a 3 m cliff under a low sun). */
const SHADOW_REACH = 5;
/** The ground the view can reach at most, beyond which the fog is whole (rendering/materials/sky.ts). */
const FAR = 110;
const ROLES = Object.keys(MARCHES_KIT) as KitRole[];

interface Batch {
  readonly mesh: THREE.InstancedMesh;
  readonly role: KitRole;
  readonly variant: number;
}

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const sphere = new THREE.Sphere();
const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();

/** Where the four corners of the view meet the ground (y 0) and the cliffs' tops. */
function footprint(camera: THREE.Camera): { x: number; z: number }[] {
  const points: { x: number; z: number }[] = [];
  for (const [x, y] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    ndc.set(x, y);
    ray.setFromCamera(ndc, camera);
    const { origin, direction } = ray.ray;
    for (const level of [0, ASSET_CONTRACT.cliffHeight]) {
      const t = direction.y < -1e-4 ? (level - origin.y) / direction.y : FAR;
      hit.copy(origin).addScaledVector(direction, Math.min(Math.max(t, 0), FAR));
      points.push({ x: hit.x, z: hit.z });
    }
  }
  return points;
}

export function Ground({ map }: { map: GroundMap }) {
  const camera = useThree((s) => s.camera);
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const seen = useRef({ x: Number.NaN, y: 0, z: 0, projection: '' });
  const layoutRef = useRef<readonly (readonly Placement[])[]>([]);

  useEffect(() => {
    let live = true;
    let made: Batch[] = [];
    Promise.all(ROLES.map((role) => pieceLooks(MARCHES_KIT[role])))
      .then((all) => {
        if (!live) return;
        const byRole = new Map<KitRole, SlotGeometry[][]>(ROLES.map((role, i) => [role, all[i] ?? []]));
        const layout = layGround(map, (role) => byRole.get(role)?.length ?? 1);
        const capacity = new Map<string, number>();
        for (const cell of layout.byCell)
          for (const p of cell)
            capacity.set(`${p.role}/${p.variant}`, (capacity.get(`${p.role}/${p.variant}`) ?? 0) + 1);
        const library = materials();
        made = [];
        for (const role of ROLES)
          (byRole.get(role) ?? []).forEach((variant, k) => {
            const n = capacity.get(`${role}/${k}`) ?? 0;
            if (n === 0) return;
            for (const { slot, geometry } of variant) {
              const mesh = new THREE.InstancedMesh(geometry, library.get(slot), n);
              mesh.name = `${MARCHES_KIT[role]}#${k}/${slot}`;
              mesh.count = 0;
              mesh.frustumCulled = false;
              mesh.receiveShadow = true;
              mesh.castShadow = role !== 'ground' && role !== 'road';
              made.push({ mesh, role, variant: k });
            }
          });
        layoutRef.current = layout.byCell;
        seen.current.x = Number.NaN;
        setBatches(made);
      })
      .catch((e) => console.error('the ground could not be loaded', e));
    return () => {
      live = false;
      // The geometries and materials are the cache's; each batch's instance buffers are its own.
      for (const b of made) b.mesh.dispose();
      setBatches(null);
    };
  }, [map]);

  const lists = useMemo(() => {
    // For each role and variant, the batches (one per slot) its placements go into.
    const by = new Map<string, THREE.InstancedMesh[]>();
    for (const b of batches ?? []) {
      const key = `${b.role}/${b.variant}`;
      by.set(key, [...(by.get(key) ?? []), b.mesh]);
    }
    return by;
  }, [batches]);

  useFrame(() => {
    if (!batches) return;
    camera.updateMatrixWorld();
    const s = seen.current;
    const p = camera.position;
    const projection = camera.projectionMatrix.elements.join(',');
    if (Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z) < REFRESH && projection === s.projection) return;
    Object.assign(s, { x: p.x, y: p.y, z: p.z, projection });

    const rect = cellRect(footprint(camera), SHADOW_REACH + REFRESH, map);
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    for (const b of batches) b.mesh.count = 0;
    if (rect) {
      const byCell = layoutRef.current;
      for (let z = rect.z0; z <= rect.z1; z++)
        for (let x = rect.x0; x <= rect.x1; x++)
          for (const piece of byCell[z * map.width + x] ?? []) {
            // A cell's piece fits a sphere of 1.7 m round its middle; tall ones reach further for their shadows.
            sphere.center.set(piece.x, piece.tall ? 1.5 : 0, piece.z);
            sphere.radius = (piece.tall ? 1.7 + SHADOW_REACH : 0.8) + REFRESH;
            if (!frustum.intersectsSphere(sphere)) continue;
            matrix.makeRotationY(piece.yaw).setPosition(piece.x, piece.y, piece.z);
            for (const mesh of lists.get(`${piece.role}/${piece.variant}`) ?? [])
              mesh.setMatrixAt(mesh.count++, matrix);
          }
    }
    for (const b of batches) {
      b.mesh.instanceMatrix.needsUpdate = true;
      showInstances(b.mesh, b.mesh.count);
    }
  }, 0);

  const plain = useMemo(() => Math.max(map.width, map.height) + 2 * FAR, [map]);
  return (
    <group name="ground">
      <mesh
        position={[map.width / 2, -0.3, map.height / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials().get('ash')}
        receiveShadow
      >
        <planeGeometry args={[plain, plain]} />
      </mesh>
      {batches?.map((b) => (
        <primitive key={b.mesh.uuid} object={b.mesh} />
      ))}
    </group>
  );
}
