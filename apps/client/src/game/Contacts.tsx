// The dark a body keeps under it where it touches the ground (docs/systems/terrain.md#contact): a soft round under the
// Wayfarer, each Hollow and each of the colossus's planted feet, one batch. With the sun's shadow it grounds them; when
// the frame governor drops that shadow (rendering/perf/governor.ts) it is all that keeps them from floating.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { attribute, float, uv, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { showInstances } from '../rendering/perf/instances';
import type { Session } from './session';
import { STEP } from './session';
import { flat } from './skills/pieces';

/** How high over the ground it is laid (m), and how dark at its middle under a body and under the colossus. */
const HIGH = 0.05;
const DARK = { body: 0.62, foot: 0.72 };
/** A body's round against its radius, and a foot's (m). */
const WIDE = 1.75;
const FOOT = 2.1;

function make(room: number) {
  const geometry = flat(new THREE.PlaneGeometry(2, 2));
  const dark = new THREE.InstancedBufferAttribute(new Float32Array(room), 1);
  geometry.setAttribute('dark', dark);
  const material = new THREE.MeshBasicNodeMaterial({ name: 'contact', transparent: true, depthWrite: false });
  material.colorNode = vec3(0.012, 0.008, 0.012);
  const d = uv().sub(0.5).length().mul(2).clamp(0, 1);
  material.opacityNode = float(1).sub(d).pow(1.4).mul(attribute('dark', 'float'));
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -2;
  const mesh = new THREE.InstancedMesh(geometry, material, room);
  mesh.name = 'contacts';
  mesh.count = 0;
  mesh.frustumCulled = false;
  // Before the warnings and the lights drawn on the ground.
  mesh.renderOrder = 0;
  return { mesh, dark };
}

const m = new THREE.Matrix4();

export function Contacts({ session }: { session: Session }) {
  const group = useRef<THREE.Group>(null);
  const table = session.world.hollow.table;
  const made = useMemo(() => make(table.capacity + 1 + session.world.colossus.feet.length), [table, session]);
  useEffect(() => {
    group.current?.add(made.mesh);
    return () => {
      made.mesh.removeFromParent();
      made.mesh.geometry.dispose();
      (made.mesh.material as THREE.Material).dispose();
      made.mesh.dispose();
    };
  }, [made]);
  useFrame(() => {
    const { mesh, dark } = made;
    const room = dark.count;
    let n = 0;
    const put = (x: number, z: number, r: number, k: number) => {
      if (n >= room) return;
      mesh.setMatrixAt(n, m.makeScale(r, 1, r).setPosition(x, HIGH, z));
      dark.setX(n++, k);
    };
    const w = session.view().wayfarer;
    put(w.x, w.z, 0.5 * WIDE, DARK.body);
    for (const f of session.world.colossus.feet) if (!f.air) put(f.x, f.z, FOOT, DARK.foot);
    const back = (1 - session.alpha) * STEP;
    for (let i = 0; i < table.count; i++) {
      if (table.used[i] !== 1) continue;
      const x = (table.x[i] ?? 0) - (table.vx[i] ?? 0) * back;
      const z = (table.z[i] ?? 0) - (table.vz[i] ?? 0) * back;
      put(x, z, (table.radius[i] ?? 0.5) * WIDE, DARK.body);
    }
    showInstances(mesh, n);
    mesh.instanceMatrix.needsUpdate = true;
    dark.needsUpdate = true;
  });
  return <group ref={group} name="contacts" />;
}
