// The map's ground on the game canvas (docs/systems/client.md#the-map): the pieces `layGround` places, drawn by
// instances, one batch a family of the kit's roles (four draws whatever the map's size, card M5.D6). A family's looks
// (each role's variants, every slot) are one geometry, each vertex tagged with its look and its slot's colour, and an
// instance keeps only the vertices of the look it picks (the rest fold to a point and draw nothing): on a mid phone
// three's cost is per object, so a few more vertices cost less than more batches. A module is tens of thousands of
// triangles and a map many modules, so each batch holds only the pieces in view: when the
// camera has moved, the cells under its view (and a margin for the shadows of what stands just outside) are
// gathered again. Under it all a wide plain of ash, so the map's edge never shows the void.
import { useFrame, useThree } from '@react-three/fiber';
import { ASSET_CONTRACT, type MaterialSlot } from '@ww/shared/rules/assets';
import { useEffect, useMemo, useRef, useState } from 'react';
import { attribute, positionLocal, select } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { mergePieces } from '../../game/merge';
import { materials } from '../materials/library';
import { SLOT_LOOKS } from '../materials/looks';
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
/**
 * The roles drawn as one batch. The tiles (most of the view) keep to their role, so an instance carries only its
 * role's three small looks; the cliffs cast and are many; the ruins and trees are few, so one batch holds all theirs.
 */
const FAMILIES: readonly (readonly KitRole[])[] = [
  ['ground'],
  ['road'],
  ['cliff'],
  ['wall', 'pillar', 'tree'],
];

interface Batch {
  readonly mesh: THREE.InstancedMesh;
  /** Each instance's look among its family's. */
  readonly pick: THREE.InstancedBufferAttribute;
}

/** A role's batch, and where the role's variants start among the family's looks. */
interface RoleBatch {
  readonly batch: Batch;
  readonly first: number;
}

/** A piece made ready to draw: its batch, its look and its matrix (at `at` in the map's matrices), worked out once. */
interface Laid {
  readonly piece: Placement;
  readonly batch: Batch;
  readonly look: number;
  readonly at: number;
}

/** The map's pieces by cell, ready to draw, and all their matrices end to end. */
interface Laying {
  readonly byCell: readonly (readonly Laid[])[];
  readonly matrices: Float32Array;
}

/** Each piece's batch, look and matrix, so gathering the view copies numbers and works nothing out. */
function lay(byCell: readonly (readonly Placement[])[], roles: Map<KitRole, RoleBatch>): Laying {
  const total = byCell.reduce((sum, cell) => sum + cell.length, 0);
  const matrices = new Float32Array(total * 16);
  let n = 0;
  const laid = byCell.map((cell) =>
    cell.flatMap((piece): Laid[] => {
      const into = roles.get(piece.role);
      if (!into) return [];
      matrix.makeRotationY(piece.yaw).setPosition(piece.x, piece.y, piece.z);
      matrix.toArray(matrices, n * 16);
      return [{ piece, batch: into.batch, look: into.first + piece.variant, at: n++ * 16 }];
    }),
  );
  return { byCell: laid, matrices };
}

const matrix = new THREE.Matrix4();
let kit: THREE.MeshStandardNodeMaterial | undefined;

/** The ground's one material: a vertex's colour, roughness and metalness are its slot's; only its instance's look shows. */
function kitMaterial(): THREE.MeshStandardNodeMaterial {
  if (kit) return kit;
  kit = new THREE.MeshStandardNodeMaterial({ name: 'ground_kit', flatShading: true });
  const look = attribute('kit', 'vec4');
  kit.colorNode = look.xyz;
  kit.roughnessNode = look.w;
  kit.metalnessNode = attribute('metal', 'float');
  const shown = attribute('look', 'float').sub(attribute('pick', 'float')).abs().lessThan(0.5);
  kit.positionNode = positionLocal.mul(select(shown, 1, 0));
  return kit;
}

const linear = new THREE.Color();
/** A slot's look as the kit's tags: its colour in the working space with its roughness, and its metalness. */
function slotTags(slot: MaterialSlot): { kit: number[]; metal: number[] } {
  const look = SLOT_LOOKS[slot];
  linear.setHex(look.color);
  return { kit: [linear.r, linear.g, linear.b, look.roughness], metal: [look.metalness] };
}

/** A family's looks (each of its roles' variants, in order) as one batch with room for `n` instances. */
function familyBatch(
  family: readonly KitRole[],
  looksOf: (role: KitRole) => readonly SlotGeometry[][],
  n: number,
  roles: Map<KitRole, RoleBatch>,
): Batch {
  const pieces: { geometry: THREE.BufferGeometry }[] = [];
  const tags: { look: number; kit: number[]; metal: number[] }[] = [];
  const firsts: [KitRole, number][] = [];
  let look = 0;
  for (const role of family) {
    firsts.push([role, look]);
    for (const variant of looksOf(role)) {
      for (const { slot, geometry } of variant) {
        pieces.push({ geometry });
        tags.push({ look, ...slotTags(slot) });
      }
      look++;
    }
  }
  const geometry = mergePieces(pieces, [
    { name: 'look', itemSize: 1, type: 'float', of: (i) => [tags[i]?.look ?? 0] },
    { name: 'kit', itemSize: 4, type: 'float', of: (i) => tags[i]?.kit ?? [] },
    { name: 'metal', itemSize: 1, type: 'float', of: (i) => tags[i]?.metal ?? [] },
  ]);
  const pick = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  pick.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('pick', pick);
  const mesh = new THREE.InstancedMesh(geometry, kitMaterial(), n);
  mesh.name = family.map((role) => MARCHES_KIT[role]).join('+');
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = family.some((role) => role !== 'ground' && role !== 'road');
  const batch = { mesh, pick };
  for (const [role, first] of firsts) roles.set(role, { batch, first });
  return batch;
}

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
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
  const layingRef = useRef<Laying>({ byCell: [], matrices: new Float32Array(0) });

  useEffect(() => {
    let live = true;
    let made: Batch[] = [];
    Promise.all(ROLES.map((role) => pieceLooks(MARCHES_KIT[role])))
      .then((all) => {
        if (!live) return;
        const byRole = new Map<KitRole, SlotGeometry[][]>(ROLES.map((role, i) => [role, all[i] ?? []]));
        const layout = layGround(map, (role) => byRole.get(role)?.length ?? 1);
        const roles = new Map<KitRole, RoleBatch>();
        made = [];
        for (const family of FAMILIES) {
          const n = family.reduce((sum, role) => sum + layout.counts[role], 0);
          if (n > 0) made.push(familyBatch(family, (role) => byRole.get(role) ?? [], n, roles));
        }
        layingRef.current = lay(layout.byCell, roles);
        seen.current.x = Number.NaN;
        setBatches(made);
      })
      .catch((e) => console.error('the ground could not be loaded', e));
    return () => {
      live = false;
      // The material is shared; each batch's merged geometry and instance buffers are its own.
      for (const b of made) {
        b.mesh.geometry.dispose();
        b.mesh.dispose();
      }
      setBatches(null);
    };
  }, [map]);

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
      const { byCell, matrices } = layingRef.current;
      for (let z = rect.z0; z <= rect.z1; z++)
        for (let x = rect.x0; x <= rect.x1; x++)
          for (const { piece, batch, look, at } of byCell[z * map.width + x] ?? []) {
            // A cell's piece fits a sphere of 1.7 m round its middle; tall ones reach further for their shadows.
            sphere.center.set(piece.x, piece.tall ? 1.5 : 0, piece.z);
            sphere.radius = (piece.tall ? 1.7 + SHADOW_REACH : 0.8) + REFRESH;
            if (!frustum.intersectsSphere(sphere)) continue;
            const { mesh, pick } = batch;
            const to = mesh.instanceMatrix.array as Float32Array;
            const o = mesh.count * 16;
            for (let k = 0; k < 16; k++) to[o + k] = matrices[at + k] as number;
            (pick.array as Float32Array)[mesh.count++] = look;
          }
    }
    for (const { mesh, pick } of batches) {
      // Only the instances drawn go up.
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
      mesh.instanceMatrix.needsUpdate = true;
      pick.clearUpdateRanges();
      pick.addUpdateRange(0, mesh.count);
      pick.needsUpdate = true;
      showInstances(mesh, mesh.count);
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
