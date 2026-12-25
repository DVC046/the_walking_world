// The Wayfarer and the Hollow outlined where something stands between them and the camera (card M2.C2, ADR 0024):
// the colossus's legs above all, a ruin, a site. Each is a flat ring the shape of a standing body, turned to the
// camera and set a little toward it from the body (in front of the body itself), drawn last and only where the
// depth already drawn is nearer than it: hidden in the open, a clear outline behind the giant. One draw for the
// Wayfarer, one for every Hollow (instances), nothing allocated per frame. The colossus fades its own parts too
// (game/colossus/ColossusActor.tsx).
import { useFrame, useThree } from '@react-three/fiber';
import type { HollowTable } from '@ww/game-core';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three/webgpu';
import { SCENE } from '../palette';
import { showInstances } from '../perf/instances';

/** A body's ring: as wide as this share of its height, its stroke this share of its width. */
const RING = { aspect: 0.5, stroke: 0.15 } as const;
/** The Wayfarer's height, in m; a Hollow's from its radius. */
const WAYFARER_HEIGHT = 1.8;
const HOLLOW_HEIGHT_PER_RADIUS = 2.6;
/** How far toward the camera the ring stands from the body's centre, past its own radius, in m. */
const AHEAD = 0.5;
const WAYFARER_RADIUS = 0.4;
/** How strongly each outline shows. */
const OPACITY = { wayfarer: 0.9, hollow: 0.75 } as const;

/** A capsule's outline, 1 m tall, standing on its middle. */
function ringGeometry(): THREE.BufferGeometry {
  const capsule = (halfW: number, halfH: number) => {
    const s = new THREE.Path();
    const straight = halfH - halfW;
    s.moveTo(halfW, -straight);
    s.lineTo(halfW, straight);
    s.absarc(0, straight, halfW, 0, Math.PI, false);
    s.lineTo(-halfW, -straight);
    s.absarc(0, -straight, halfW, Math.PI, 2 * Math.PI, false);
    return s;
  };
  const halfW = RING.aspect / 2;
  const t = RING.aspect * RING.stroke;
  const outer = new THREE.Shape(capsule(halfW, 0.5).getPoints(12));
  outer.holes.push(
    new THREE.Path(
      capsule(halfW - t, 0.5 - t)
        .getPoints(12)
        .reverse(),
    ),
  );
  return new THREE.ShapeGeometry(outer);
}

function outlineMaterial(color: number, opacity: number): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ color, transparent: true, opacity, depthWrite: false });
  m.depthFunc = THREE.GreaterDepth;
  m.fog = false;
  m.toneMapped = false;
  return m;
}

export interface OutlinesProps {
  /** Where the Wayfarer stands now (read every frame by reference). */
  wayfarer: () => { x: number; z: number };
  hollow: HollowTable;
}

export function Outlines({ wayfarer, hollow }: OutlinesProps) {
  const camera = useThree((s) => s.camera);
  const made = useMemo(() => {
    const geometry = ringGeometry();
    const own = new THREE.Mesh(geometry, outlineMaterial(SCENE.core, OPACITY.wayfarer));
    const crowd = new THREE.InstancedMesh(
      geometry,
      outlineMaterial(SCENE.hollow, OPACITY.hollow),
      Math.max(1, hollow.capacity),
    );
    for (const m of [own, crowd]) {
      m.renderOrder = 10;
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = false;
    }
    crowd.count = 0;
    const scale = new THREE.Vector3();
    return {
      geometry,
      own,
      crowd,
      scale,
      at: new THREE.Vector3(),
      toward: new THREE.Vector3(),
      m: new THREE.Matrix4(),
    };
  }, [hollow]);

  useEffect(
    () => () => {
      made.geometry.dispose();
      (made.own.material as THREE.Material).dispose();
      (made.crowd.material as THREE.Material).dispose();
      made.crowd.dispose();
    },
    [made],
  );

  useFrame(() => {
    const { own, crowd, scale, at, toward, m } = made;
    const place = (x: number, z: number, height: number, radius: number) => {
      at.set(x, height / 2, z);
      toward.subVectors(camera.position, at).normalize();
      at.addScaledVector(toward, radius + AHEAD);
    };
    const w = wayfarer();
    place(w.x, w.z, WAYFARER_HEIGHT, WAYFARER_RADIUS);
    own.position.copy(at);
    own.quaternion.copy(camera.quaternion);
    own.scale.setScalar(WAYFARER_HEIGHT);

    let n = 0;
    for (let i = 0; i < hollow.count; i++) {
      if (!hollow.used[i] || (hollow.health[i] ?? 0) <= 0) continue;
      const r = hollow.radius[i] ?? 0.4;
      const height = r * HOLLOW_HEIGHT_PER_RADIUS;
      place(hollow.x[i] ?? 0, hollow.z[i] ?? 0, height, r);
      scale.setScalar(height);
      m.compose(at, camera.quaternion, scale);
      crowd.setMatrixAt(n++, m);
    }
    showInstances(crowd, n);
    crowd.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <primitive object={made.own} />
      <primitive object={made.crowd} />
    </>
  );
}
