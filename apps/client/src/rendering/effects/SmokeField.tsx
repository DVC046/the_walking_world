// Draws the puffs (smoke.ts) as one batch of soft sprites facing the camera, their edges eaten by the ground's noise, lit
// from the sun's side and thinning into the ground they rise from (docs/systems/effects.md#dust). Also drives the
// effects' stir (light.ts). Nothing is allocated per frame.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  attribute,
  cameraWorldMatrix,
  cos,
  float,
  mix,
  positionGeometry,
  positionWorld,
  sin,
  smoothstep,
  texture,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { groundUniforms } from '../map/ground-material';
import { SCENE } from '../palette';
import type { CombatFeed } from './feed';
import { noiseMap, stir } from './light';
import { PUFFS, puffAt, smoke } from './smoke';

function make() {
  const geometry = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(2, 2);
  geometry.setIndex(plane.index);
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4);
  const look = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4);
  spot.setUsage(THREE.DynamicDrawUsage);
  look.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('spot', spot);
  geometry.setAttribute('look', look);
  geometry.instanceCount = 0;

  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  material.name = 'smoke';
  const w = attribute('spot', 'vec4');
  // [done, turn, stuff, thickness]
  const l = attribute('look', 'vec4');
  const right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz;
  const up = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz;
  material.positionNode = w.xyz
    .add(right.mul(positionGeometry.x.mul(w.w)))
    .add(up.mul(positionGeometry.y.mul(w.w)));
  const q = uv().sub(0.5);
  const turn = l.y.add(l.x.mul(0.5));
  const at = vec2(q.x.mul(cos(turn)).sub(q.y.mul(sin(turn))), q.x.mul(sin(turn)).add(q.y.mul(cos(turn))));
  const grain = texture(noiseMap(), at.mul(0.42).add(vec2(l.y.mul(0.37), l.y.mul(0.71)))).g;
  const round = float(1).sub(q.length().mul(2)).clamp(0, 1);
  // The noise eats in from the rim, further as the puff thins.
  const body = smoothstep(
    l.x.mul(0.3),
    l.x.mul(0.3).add(0.6),
    round.mul(1.15).sub(float(1).sub(grain).mul(0.55)),
  );
  material.opacityNode = body.mul(l.w).mul(smoothstep(0.02, 0.7, positionWorld.y));
  const dust = vec3(groundUniforms.dust.r, groundUniforms.dust.g, groundUniforms.dust.b);
  const gloom = new THREE.Color(SCENE.hollow).multiplyScalar(0.22);
  const stuff = mix(dust.mul(1.9).add(0.035), vec3(gloom.r, gloom.g, gloom.b), l.z);
  material.colorNode = stuff.mul(mix(float(0.62), float(1.3), smoothstep(-0.4, 0.45, q.y.sub(q.x.mul(0.5)))));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'smoke';
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return { mesh, geometry, material, spot, look };
}

export function SmokeField({ feed }: { feed: Pick<CombatFeed, 'paused'> }) {
  const made = useMemo(make, []);
  useEffect(
    () => () => {
      smoke.pool.clear();
      made.geometry.dispose();
      made.material.dispose();
    },
    [made],
  );
  useFrame((_, delta) => {
    const dt = feed.paused ? 0 : Math.min(delta, 0.1);
    stir.value += dt;
    const { pool, stuff, thick } = smoke;
    pool.update(dt, -0.12, 1.7);
    const where = made.spot.array as Float32Array;
    const look = made.look.array as Float32Array;
    let n = 0;
    for (let i = 0; i < pool.capacity; i++) {
      if ((pool.life[i] ?? 0) === 0) continue;
      const done = pool.done(i);
      const { grown, thin } = puffAt(done);
      const o = n++ * 4;
      where[o] = pool.x[i] ?? 0;
      where[o + 1] = pool.y[i] ?? 0;
      where[o + 2] = pool.z[i] ?? 0;
      where[o + 3] = (pool.size[i] ?? 0) * grown;
      look[o] = done;
      look[o + 1] = i * 2.4;
      look[o + 2] = stuff[i] ?? 0;
      look[o + 3] = thin * (thick[i] ?? 0);
    }
    made.geometry.instanceCount = n;
    for (const a of [made.spot, made.look]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * 4);
      a.needsUpdate = true;
    }
  });
  return <primitive object={made.mesh} />;
}
