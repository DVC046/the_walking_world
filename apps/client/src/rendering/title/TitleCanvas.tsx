// The title's scene: the Last Pilgrim walking the old road across the ash at dusk, the Wayfarer small beside
// it, drawn from primitives on three's WebGPURenderer (WebGL 2 fallback; `?gl=webgl2` forces it). It proves
// the 3D stack on every screen class and names the backend. It is not an asset: the kit's colossus and the
// Ashen Marches pieces replace it (card M4.C4, the colossus as it has grown on the title), and the game
// canvas with its material library is card M0.C1.
import { Canvas, extend, useFrame, useThree } from '@react-three/fiber';
import { Component, type ReactNode, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { type Layout, useScreen } from '../../app/screen-class';
import { SCENE } from '../palette';
import { noteFrame, setBackend, wantsWebGL2 } from '../probe/probe-store';
import { type Ember, embers, type Pillar, PLAIN, pillars, WAYFARER } from './layout';

extend(THREE as unknown as Parameters<typeof extend>[0]);

/** The game's view (docs/game/11-art-direction.md#camera): from above and to the side, a narrow lens. */
const DIRECTION = new THREE.Vector3(1, 0.8, 1.15).normalize();
const FOV = 28;
const TARGET = new THREE.Vector3(-1, 4.5, 1.5);
/** What the camera must hold, in m: the colossus and the Wayfarer with ground round them. */
const EXTENT = { width: 21, height: 16 };
/** The road's pace under the colossus, in m per second (its walking speed, docs/game/04-colossus.md). */
const WALK = 1.2;

/** Where the scene stands: its centre's shift from the window's, and the share of the window it has. */
const FRAMING: Record<Layout, { x: number; y: number; width: number; height: number }> = {
  // An upright phone crops the plain at the sides rather than shrinking the colossus.
  column: { x: 0, y: 0.04, width: 1.45, height: 0.62 },
  wide: { x: 0, y: 0, width: 0.92, height: 0.66 },
  docked: { x: 0.2, y: 0, width: 0.58, height: 0.92 },
  sideways: { x: 0.24, y: 0, width: 0.52, height: 1 },
};

function Framing() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const scene = useThree((s) => s.scene);
  const layout = useScreen((s) => s.layout);
  useLayoutEffect(() => {
    const f = FRAMING[layout];
    const aspect = size.width / size.height;
    const span = Math.max(EXTENT.height / f.height, EXTENT.width / (aspect * f.width));
    const distance = span / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.position.copy(DIRECTION).multiplyScalar(distance).add(TARGET);
    camera.lookAt(TARGET);
    // The fog starts behind the scene's front and hides the plain's far edge, whatever the distance.
    scene.fog = new THREE.Fog(SCENE.sky, distance - 8, distance + 45);
    camera.far = distance + 120;
    camera.setViewOffset(
      size.width,
      size.height,
      -f.x * size.width,
      -f.y * size.height,
      size.width,
      size.height,
    );
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, scene, size, layout, invalidate]);
  return null;
}

function Stone({ color = SCENE.stone }: { color?: number }) {
  return <meshStandardMaterial color={color} roughness={0.95} flatShading />;
}

function Glow({ color, strength = 1.6 }: { color: number; strength?: number }) {
  return <meshStandardMaterial color={color} emissive={color} emissiveIntensity={strength} flatShading />;
}

/** The old road's pillars; they pass under the walking colossus and come round again. */
function Pillars({ list, still }: { list: Pillar[]; still: boolean }) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (still || !group.current) return;
    for (const child of group.current.children) {
      child.position.z -= dt * WALK;
      if (child.position.z < -PLAIN + 3) child.position.z += 2 * PLAIN - 6;
    }
  });
  return (
    <group ref={group}>
      {list.map((p) => (
        <group key={`${p.x},${p.z}`} position={[p.x, 0, p.z]} rotation={[0, p.turn, 0]}>
          <mesh
            position={p.fallen ? [0, p.width / 2, 0] : [0, p.height / 2, 0]}
            rotation={p.fallen ? [0, 0, Math.PI / 2] : [0, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[p.width, p.fallen ? p.height * 0.8 : p.height, p.width]} />
            <Stone color={SCENE.ruin} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Embers({ list, still }: { list: Ember[]; still: boolean }) {
  const group = useRef<THREE.Group>(null);
  const time = useRef(0);
  useFrame((_, dt) => {
    if (still || !group.current) return;
    time.current += dt;
    group.current.children.forEach((child, i) => {
      const e = list[i] as Ember;
      child.position.y = 0.5 + ((e.y + time.current * 0.6) % 10);
      child.position.x = e.x + Math.sin(time.current * 0.7 + e.phase) * 0.4;
    });
  });
  return (
    <group ref={group}>
      {list.map((e) => (
        <mesh key={`${e.x},${e.z}`} position={[e.x, e.y, e.z]}>
          <icosahedronGeometry args={[0.06, 0]} />
          <Glow color={SCENE.ember} strength={2.2} />
        </mesh>
      ))}
    </group>
  );
}

/** A limb from its joint down to the ground; `swing` turns it about the joint. */
function Limb({
  at,
  length,
  width,
  fist,
}: {
  at: [number, number, number];
  length: number;
  width: number;
  fist: number;
}) {
  return (
    <group position={at} name="limb">
      <mesh position={[0, -length / 2, 0]} castShadow>
        <boxGeometry args={[width, length, width]} />
        <Stone />
      </mesh>
      <mesh position={[0, -length + fist / 4, 0.15]} castShadow>
        <boxGeometry args={[fist, fist / 2, fist * 1.1]} />
        <Stone color={SCENE.stoneDark} />
      </mesh>
    </group>
  );
}

/** The Last Pilgrim from primitives: a knuckle-walking giant of stone with a shrine on its back and a living core. */
function Colossus({ still }: { still: boolean }) {
  const body = useRef<THREE.Group>(null);
  const limbs = useRef<THREE.Group>(null);
  const core = useRef<THREE.Mesh>(null);
  const time = useRef(0);
  useFrame((_, dt) => {
    noteFrame();
    if (still || !body.current || !limbs.current) return;
    time.current += dt;
    const t = time.current;
    // The lateral walk: hind left, fore left, hind right, fore right, a quarter apart.
    const stride = (t * WALK * Math.PI) / 2.4;
    const offsets = [Math.PI / 2, 0, (3 * Math.PI) / 2, Math.PI];
    limbs.current.children.forEach((limb, i) => {
      limb.rotation.x = Math.sin(stride + (offsets[i] as number)) * 0.28;
    });
    body.current.position.y = Math.abs(Math.sin(stride)) * 0.12;
    body.current.rotation.z = Math.sin(stride) * 0.02;
    if (core.current) core.current.scale.setScalar(1 + Math.sin(t * 1.6) * 0.08);
  });
  return (
    <group>
      <group ref={limbs}>
        <Limb at={[-2.6, 8, 3]} length={8} width={1.5} fist={2} />
        <Limb at={[-2.2, 6.4, -3]} length={6.4} width={1.7} fist={1.9} />
        <Limb at={[2.6, 8, 3]} length={8} width={1.5} fist={2} />
        <Limb at={[2.2, 6.4, -3]} length={6.4} width={1.7} fist={1.9} />
      </group>
      <group ref={body}>
        <mesh position={[0, 7.4, 0]} rotation={[-0.14, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[5, 3.8, 8.6]} />
          <Stone />
        </mesh>
        <mesh position={[0, 6.4, 0.2]} castShadow>
          <boxGeometry args={[4.2, 1.2, 7.4]} />
          <Stone color={SCENE.tissue} />
        </mesh>
        <mesh position={[0, 9.2, -0.3]} scale={[2.8, 1, 4.2]} castShadow>
          <icosahedronGeometry args={[1, 1]} />
          <Stone color={SCENE.stoneDark} />
        </mesh>
        {/* The shrine on its back: the travelling sanctuary. */}
        <group position={[0, 10, -0.8]}>
          <mesh position={[0, 0.25, 0]} castShadow>
            <boxGeometry args={[2.6, 0.5, 3]} />
            <Stone color={SCENE.ruin} />
          </mesh>
          {[-1, 1].flatMap((x) =>
            [-1, 1].map((z) => (
              <mesh key={`${x},${z}`} position={[x, 1.2, z * 1.2]} castShadow>
                <boxGeometry args={[0.3, 1.5, 0.3]} />
                <Stone color={SCENE.ruin} />
              </mesh>
            )),
          )}
          <mesh position={[0, 2.45, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[2.1, 1, 4]} />
            <Stone color={SCENE.gold} />
          </mesh>
        </group>
        {/* Crystals on the shoulders, lit by the core's energy. */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 2.3, 9.4, 2.4]} rotation={[0.2, 0, side * -0.4]}>
            <coneGeometry args={[0.5, 2, 5]} />
            <Glow color={SCENE.energy} strength={1.2} />
          </mesh>
        ))}
        <mesh position={[0, 8, 5]} castShadow>
          <boxGeometry args={[2.2, 2, 2.4]} />
          <Stone />
        </mesh>
        <mesh position={[0, 8.3, 6.22]}>
          <boxGeometry args={[1.5, 0.22, 0.05]} />
          <Glow color={SCENE.core} strength={2} />
        </mesh>
        <mesh ref={core} position={[0, 6.6, 4.4]}>
          <icosahedronGeometry args={[0.75, 0]} />
          <Glow color={SCENE.core} strength={2.4} />
        </mesh>
        <pointLight position={[0, 6.6, 5.6]} color={SCENE.energy} intensity={30} distance={9} />
      </group>
    </group>
  );
}

/** The Wayfarer: small, cloaked, with the Resonator's blue light at the hip. */
function Wayfarer({ still }: { still: boolean }) {
  const self = useRef<THREE.Group>(null);
  const time = useRef(0);
  useFrame((_, dt) => {
    if (still || !self.current) return;
    time.current += dt;
    self.current.position.y = Math.abs(Math.sin(time.current * 5)) * 0.05;
  });
  return (
    <group position={[WAYFARER.x, 0, WAYFARER.z]} rotation={[0, 0.3, 0]}>
      <group ref={self}>
        <mesh position={[0, 0.65, 0]} castShadow>
          <coneGeometry args={[0.42, 1.3, 6]} />
          <Stone color={SCENE.cloth} />
        </mesh>
        <mesh position={[0, 1.45, 0]} castShadow>
          <icosahedronGeometry args={[0.2, 0]} />
          <Stone color={SCENE.leather} />
        </mesh>
        <mesh position={[0.32, 0.8, 0.1]}>
          <icosahedronGeometry args={[0.09, 0]} />
          <Glow color={SCENE.resonator} strength={2.6} />
        </mesh>
        <pointLight position={[0.4, 1, 0.3]} color={SCENE.resonator} intensity={2} distance={3} />
      </group>
    </group>
  );
}

/** A device with no usable 3D context shows the title without its scene. */
class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    setBackend('none');
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function TitleCanvas() {
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const pillarList = useMemo(pillars, []);
  const emberList = useMemo(embers, []);
  return (
    <CanvasBoundary>
      <Canvas
        dpr={[1, 2]}
        // The colossus walks: frames are wanted. A still scene draws only when something changes.
        frameloop={still ? 'demand' : 'always'}
        // By name: R3F's default asks for PCFSoft, which three removed (it warns and falls back).
        shadows="percentage"
        camera={{ fov: FOV, near: 1, far: 240 }}
        gl={async (props) => {
          const renderer = new THREE.WebGPURenderer({
            ...(props as object),
            antialias: true,
            alpha: true,
            forceWebGL: wantsWebGL2(location.search),
          });
          await renderer.init();
          const webgpu = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
          setBackend(webgpu ? 'webgpu' : 'webgl2');
          return renderer as unknown as THREE.WebGPURenderer;
        }}
      >
        <Framing />
        <hemisphereLight args={[SCENE.sky, SCENE.ground, 1.1]} />
        <directionalLight
          color={SCENE.sun}
          intensity={2.6}
          position={[-12, 10, 8]}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-16}
          shadow-camera-right={16}
          shadow-camera-top={16}
          shadow-camera-bottom={-16}
        />
        <mesh position={[0, -0.2, 0]} receiveShadow>
          <cylinderGeometry args={[PLAIN, PLAIN + 0.5, 0.4, 32]} />
          <Stone color={SCENE.ash} />
        </mesh>
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <boxGeometry args={[7, 0.04, PLAIN * 1.9]} />
          <Stone color={SCENE.road} />
        </mesh>
        <Pillars list={pillarList} still={still} />
        <Embers list={emberList} still={still} />
        <Colossus still={still} />
        <Wayfarer still={still} />
      </Canvas>
    </CanvasBoundary>
  );
}
