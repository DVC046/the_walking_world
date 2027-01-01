// The ground broken under a blow (docs/systems/effects.md#skills): a scorched round whose cracks (the flagstones' own
// joints, drawn in toward its middle) burn with the core's light and cool to black, then fade. One batch made once.
import { attribute, float, length, mix, smoothstep, texture, uv, varying, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { groundNoise } from '../../rendering/effects/light';
import { SCENE } from '../../rendering/palette';
import { showInstances } from '../../rendering/perf/instances';
import { flat } from './pieces';

const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

export interface Cracks {
  readonly mesh: THREE.InstancedMesh;
  /** One under a blow at (x, z), turned `yaw`, `r` m across its half; `heat` 1 to 0, `seen` 1 to 0. */
  put(x: number, z: number, yaw: number, r: number, heat: number, seen: number): void;
  /** Shows this frame's and starts the next empty; how many. */
  show(): number;
  dispose(): void;
}

export function makeCracks(capacity: number): Cracks {
  const geometry = flat(new THREE.PlaneGeometry(2, 2));
  const life = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  life.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('life', life);
  const map = new THREE.TextureLoader().load('/art/ground/flagstone_nh.webp');
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  material.name = 'cracks';
  // [heat, seen, its own piece of the stones]
  const l = varying(attribute('life', 'vec3'));
  const at = uv().sub(0.5).mul(2);
  const r = length(at);
  // Drawn in toward the middle: small shards under the blow, long ones at the rim.
  const pull = at.mul(mix(float(0.75), float(0.4), r.clamp(0, 1)));
  const height = texture(map, pull.add(vec2(l.z, l.z.mul(1.7)))).b;
  const ragged = r.add(groundNoise(2.7).r.sub(0.5).mul(0.5));
  const within = float(1).sub(smoothstep(0.55, 0.95, ragged));
  const crack = float(1)
    .sub(smoothstep(0.1, 0.34, height))
    .mul(within);
  const scorch = float(1)
    .sub(smoothstep(0.1, 0.9, ragged))
    .mul(0.62);
  const c = new THREE.Color(SCENE.core);
  // The light runs out from the middle and dies last there.
  const hot = l.x.mul(smoothstep(1.1, 0.1, r.sub(l.x.mul(0.3))));
  material.colorNode = vec3(c.r, c.g, c.b)
    .mul(crack.mul(hot).mul(3.4).add(hot.mul(scorch).mul(0.25)))
    .add(vec3(0.012, 0.01, 0.01));
  material.opacityNode = crack
    .mul(0.95)
    .max(scorch)
    .mul(l.y)
    .mul(smoothstep(1, 0.86, r));
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = 'blow/cracks';
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  let n = 0;
  return {
    mesh,
    put(x, z, yaw, radius, heat, seen) {
      if (n >= capacity) return;
      q.setFromAxisAngle(up, yaw);
      mesh.setMatrixAt(n, m.compose(p.set(x, 0.045, z), q, s.set(radius, 1, radius)));
      life.setXYZ(n, heat, seen, (yaw * 0.37) % 1);
      n++;
    },
    show() {
      const shown = n;
      showInstances(mesh, n);
      mesh.instanceMatrix.needsUpdate = true;
      life.needsUpdate = true;
      n = 0;
      return shown;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
      map.dispose();
      mesh.dispose();
    },
  };
}
