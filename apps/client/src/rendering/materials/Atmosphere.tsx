// The light and air round whatever the camera looks at (`sky.ts`): the haze as background and fog,
// the sky's hemisphere light, the low sun with its shadow following the view, and the ash motes. Every
// canvas of the game (the title too) stands in it.
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { materials } from './library';
import { type MOTE_COUNT, motePosition, motes, SKIES, type Sky } from './sky';

/** The shadow covers this much round the view's centre, in m: the widest frame's ground. */
const SHADOW_REACH = 30;
const SUN_DISTANCE = 60;

/** Where the camera's line of sight meets the ground (y = 0); the camera's own position if it looks up. */
function viewCentre(camera: THREE.Camera, dir: THREE.Vector3, out: THREE.Vector3): number {
  camera.getWorldDirection(dir);
  const t = dir.y < -1e-3 ? -camera.position.y / dir.y : 0;
  out.copy(camera.position).addScaledVector(dir, t);
  out.y = 0;
  return t;
}

function Motes({
  kind,
  centre,
  still,
}: {
  kind: keyof typeof MOTE_COUNT;
  centre: THREE.Vector3;
  still: boolean;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const list = useMemo(() => motes(kind), [kind]);
  const geometry = useMemo(() => new THREE.IcosahedronGeometry(1, 0), []);
  const material = materials().get(kind === 'ash' ? 'ruin' : 'glow_eye');
  const time = useRef(0);
  const at = useMemo(() => ({ x: 0, y: 0, z: 0 }), []);
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    if (!still) time.current += Math.min(dt, 0.1);
    list.forEach((mote, i) => {
      motePosition(mote, time.current, centre.x, centre.z, at);
      matrix.makeScale(mote.size, mote.size, mote.size).setPosition(at.x, at.y, at.z);
      m.setMatrixAt(i, matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  return <instancedMesh ref={mesh} args={[geometry, material, list.length]} frustumCulled={false} />;
}

export function Atmosphere({ sky = 'dusk', still = false }: { sky?: Sky; still?: boolean }) {
  const look = SKIES[sky];
  const scene = useThree((s) => s.scene);
  const sun = useRef<THREE.DirectionalLight>(null);
  const centre = useMemo(() => new THREE.Vector3(), []);
  const scratch = useMemo(() => new THREE.Vector3(), []);
  const toSun = useMemo(() => new THREE.Vector3(...look.sunDirection).normalize(), [look]);
  const fog = useMemo(() => new THREE.Fog(look.haze, 40, 120), [look]);

  useLayoutEffect(() => {
    scene.background = new THREE.Color(look.haze);
    scene.fog = fog;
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
    light.target.position.set(Math.round(centre.x), 0, Math.round(centre.z));
    light.position.copy(light.target.position).addScaledVector(toSun, SUN_DISTANCE);
    light.target.updateMatrixWorld();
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
      <Motes kind="ash" centre={centre} still={still} />
      <Motes kind="embers" centre={centre} still={still} />
    </>
  );
}
