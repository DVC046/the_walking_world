// The rest between maps (card M3.C1, ui/screens/Rest.tsx): the Last Pilgrim lying at rest on the ash, breathing slowly
// (its `rest` clip), the Wayfarer standing by it, in the next map's light and air, seen from the side and above. The
// kit's own models (rendering/map/models.ts); the sanctuary's tappable zones and upgrades replace it (card M4.C2).
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { COLOSSI, WAYFARERS } from '@ww/game-data';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { type Layout, useScreen } from '../../app/screen-class';
import { reducedMotion } from '../../game/GameCanvas';
import { actorModel } from '../map/models';
import { Atmosphere } from '../materials/Atmosphere';
import { materials } from '../materials/library';
import type { Sky } from '../materials/sky';
import { CanvasBoundary, makeRenderer } from '../probe/canvas';

/** From the colossus's side, a little ahead of it, and above (docs/game/13-ui-ux.md#the-sanctuary). */
const DIRECTION = new THREE.Vector3(1, 0.62, 0.45).normalize();
const FOV = 30;
const TARGET = new THREE.Vector3(0, 2.6, 0.5);
/** What the camera must hold, in m: the colossus lying (12 long) and the Wayfarer by it. */
const EXTENT = { width: 26, height: 15 };
/** Where the Wayfarer stands: beside the colossus's head, facing it. */
const WAYFARER_AT = { x: 3.2, z: 6.2, turn: -2.3 };
/** The ash round them, in m. */
const PLAIN = 60;

/** Where the scene stands: its centre's shift from the window's, and the share of the window it has. */
const FRAMING: Record<Layout, { x: number; y: number; width: number; height: number }> = {
  // The upright phone: the colossus in the upper part, the panel below.
  column: { x: 0, y: -0.27, width: 1.1, height: 0.4 },
  wide: { x: 0, y: -0.16, width: 0.8, height: 0.5 },
  // Docked and sideways: the panel at the start side, the colossus in the rest.
  docked: { x: 0.2, y: 0, width: 0.55, height: 0.8 },
  sideways: { x: 0.24, y: 0, width: 0.5, height: 0.9 },
};

function Framing() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const layout = useScreen((s) => s.layout);
  useLayoutEffect(() => {
    const f = FRAMING[layout];
    const aspect = size.width / size.height;
    const span = Math.max(EXTENT.height / f.height, EXTENT.width / (aspect * f.width));
    const distance = span / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.position.copy(DIRECTION).multiplyScalar(distance).add(TARGET);
    camera.lookAt(TARGET);
    camera.far = distance + 160;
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
  }, [camera, size, layout, invalidate]);
  return null;
}

/** A kit model playing one clip on a loop (still: its first pose, drawn once). */
function Actor({
  asset,
  clip,
  still,
  at = { x: 0, z: 0, turn: 0 },
}: {
  asset: string;
  clip: string;
  still: boolean;
  at?: { x: number; z: number; turn: number };
}) {
  const holder = useRef<THREE.Group>(null);
  const mixer = useRef<THREE.AnimationMixer | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let live = true;
    let made: { root: THREE.Object3D; mixer: THREE.AnimationMixer } | null = null;
    actorModel(asset)
      .then((model) => {
        if (!live || !holder.current) return;
        const m = new THREE.AnimationMixer(model.root);
        const c = model.clips.find((x) => x.name === clip);
        if (c) m.clipAction(c).play();
        m.update(0);
        holder.current.add(model.root);
        made = { root: model.root, mixer: m };
        mixer.current = m;
        invalidate();
      })
      .catch(() => {
        // No model (the assets not built): the scene stands without it.
      });
    return () => {
      live = false;
      mixer.current = null;
      if (made) {
        made.mixer.stopAllAction();
        made.root.removeFromParent();
      }
    };
  }, [asset, clip, invalidate]);
  useFrame((_, dt) => {
    if (!still) mixer.current?.update(Math.min(dt, 0.1));
  });
  return <group ref={holder} position={[at.x, 0, at.z]} rotation={[0, at.turn, 0]} />;
}

export default function RestCanvas({ sky }: { sky?: Sky }) {
  const still = useMemo(reducedMotion, []);
  const colossus = COLOSSI[0]?.asset;
  const wayfarer = WAYFARERS[0]?.asset;
  return (
    <CanvasBoundary>
      <Canvas
        dpr={[1, 2]}
        // It breathes: frames are wanted. A still scene draws only when something changes.
        frameloop={still ? 'demand' : 'always'}
        shadows="percentage"
        camera={{ fov: FOV, near: 1, far: 240 }}
        gl={(props) => makeRenderer(props, { alpha: false })}
      >
        <Framing />
        <Atmosphere sky={sky} still={still} />
        <mesh position={[0, -0.2, 0]} receiveShadow>
          <cylinderGeometry args={[PLAIN, PLAIN, 0.4, 48]} />
          <primitive object={materials().get('ash')} attach="material" dispose={null} />
        </mesh>
        {colossus ? <Actor asset={colossus} clip="rest" still={still} /> : null}
        {wayfarer ? <Actor asset={wayfarer} clip="idle" still={still} at={WAYFARER_AT} /> : null}
      </Canvas>
    </CanvasBoundary>
  );
}
