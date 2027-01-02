// The light and air round whatever the camera looks at (`sky.ts`): the haze as background and fog,
// the sky's hemisphere light, the low sun with its shadow following the view, and the ash motes. Every
// canvas of the game (the title too) stands in it. The shadow is drawn as often as the frame governor allows
// (rendering/perf/governor.ts): every frame, every other one and whenever the light moves, or not at all.
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { float, smoothstep, uv, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { groundUniforms } from '../map/ground-material';
import { SCENE } from '../palette';
import { shadowEvery } from '../perf/stats';
import { MOTE_COUNT, motePosition, motes, SKIES, type Sky } from './sky';

/** The shadow covers this much round the view's centre, in m: the widest frame's ground. */
const SHADOW_REACH = 30;
const SUN_DISTANCE = 60;
/** A layer nothing is on: the shadow camera that sees only it draws an empty shadow (no program rebuilt). */
const NO_CASTERS = 1 << 31;

/** Where the camera's line of sight meets the ground (y = 0); the camera's own position if it looks up. */
function viewCentre(camera: THREE.Camera, dir: THREE.Vector3, out: THREE.Vector3): number {
  camera.getWorldDirection(dir);
  const t = dir.y < -1e-3 ? -camera.position.y / dir.y : 0;
  out.copy(camera.position).addScaledVector(dir, t);
  out.y = 0;
  return t;
}

/** A soft flake of ash, or an ember with its light about it. */
function moteMaterial(kind: keyof typeof MOTE_COUNT): THREE.MeshBasicNodeMaterial {
  const ember = kind === 'embers';
  const c = new THREE.Color(ember ? SCENE.ember : SCENE.cloth).multiplyScalar(ember ? 3.2 : 0.8);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  m.name = `motes_${kind}`;
  if (ember) m.blending = THREE.AdditiveBlending;
  const d = uv().sub(0.5).length().mul(2);
  const soft = float(1).sub(d).clamp(0, 1);
  m.colorNode = vec3(c.r, c.g, c.b);
  m.opacityNode = ember ? soft.pow(2.6) : smoothstep(0, 0.55, soft).mul(0.5);
  return m;
}

function Motes({
  kind,
  count,
  centre,
  still,
}: {
  kind: keyof typeof MOTE_COUNT;
  count: number;
  centre: THREE.Vector3;
  still: boolean;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const list = useMemo(() => motes(kind, count), [kind, count]);
  const geometry = useMemo(() => new THREE.PlaneGeometry(2, 2), []);
  const material = useMemo(() => moteMaterial(kind), [kind]);
  const time = useRef(0);
  const at = useMemo(() => ({ x: 0, y: 0, z: 0 }), []);
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  const place = useMemo(() => new THREE.Vector3(), []);
  const scale = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }, dt) => {
    const m = mesh.current;
    if (!m) return;
    if (!still) time.current += Math.min(dt, 0.1);
    list.forEach((mote, i) => {
      motePosition(mote, time.current, centre.x, centre.z, at);
      // Each faces the camera; an ember's light trembles in its size.
      const s = mote.size * (kind === 'ash' ? 1 : 1.6 + 0.5 * Math.sin(time.current * 7 + mote.phase * 9));
      place.set(at.x, at.y, at.z);
      matrix.compose(place, camera.quaternion, scale.setScalar(s));
      m.setMatrixAt(i, matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  useLayoutEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <instancedMesh ref={mesh} args={[geometry, material, list.length]} frustumCulled={false} />;
}

export function Atmosphere({
  sky = 'dusk',
  still = false,
  from,
}: {
  sky?: Sky;
  still?: boolean;
  /** Toward the sun, where a scene looks another way than the game's camera. */
  from?: readonly [number, number, number];
}) {
  const look = SKIES[sky];
  const scene = useThree((s) => s.scene);
  const sun = useRef<THREE.DirectionalLight>(null);
  const centre = useMemo(() => new THREE.Vector3(), []);
  const scratch = useMemo(() => new THREE.Vector3(), []);
  const toSun = useMemo(() => new THREE.Vector3(...(from ?? look.sunDirection)).normalize(), [look, from]);
  const fog = useMemo(() => new THREE.Fog(look.haze, 40, 120), [look]);
  const drawn = useRef({ frame: 0, off: false });

  useLayoutEffect(() => {
    scene.background = new THREE.Color(look.haze);
    scene.fog = fog;
    groundUniforms.dust.value.setHex(look.haze);
    return () => {
      scene.background = null;
      scene.fog = null;
    };
  }, [scene, look, fog]);

  useFrame(({ camera }) => {
    const reach = viewCentre(camera, scratch, centre);
    fog.near = reach + look.fog.near;
    fog.far = reach + look.fog.far;
    const light = sun.current;
    if (!light) return;
    // Snapped to whole metres so the shadow's texels do not crawl as the view follows.
    const x = Math.round(centre.x);
    const z = Math.round(centre.z);
    const moved = x !== light.target.position.x || z !== light.target.position.z;
    light.target.position.set(x, 0, z);
    light.position.copy(light.target.position).addScaledVector(toSun, SUN_DISTANCE);
    light.target.updateMatrixWorld();
    // Its casters left out rather than the light's shadow turned off: that would rebuild every program.
    const every = shadowEvery();
    const d = drawn.current;
    const off = every === 0;
    const shadow = light.shadow;
    shadow.autoUpdate = false;
    if (off !== d.off) {
      d.off = off;
      // Layer 0 alone: three's shadow camera sees what the view's camera sees.
      shadow.camera.layers.mask = off ? NO_CASTERS : 1;
      shadow.needsUpdate = true;
    } else if (!off) shadow.needsUpdate = every === 1 || moved || d.frame % every === 0;
    d.frame++;
  });

  return (
    <>
      <hemisphereLight args={[look.skyLight, look.groundLight, look.ambient]} />
      <directionalLight
        ref={sun}
        color={look.sun}
        intensity={look.sunIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
        shadow-camera-left={-SHADOW_REACH}
        shadow-camera-right={SHADOW_REACH}
        shadow-camera-top={SHADOW_REACH}
        shadow-camera-bottom={-SHADOW_REACH}
        shadow-camera-near={1}
        shadow-camera-far={SUN_DISTANCE * 2}
      />
      {(['ash', 'embers'] as const).map((kind) => {
        const count = look.motes?.[kind] ?? MOTE_COUNT[kind];
        return count > 0 ? (
          <Motes key={`${kind}/${count}`} kind={kind} count={count} centre={centre} still={still} />
        ) : null;
      })}
    </>
  );
}
