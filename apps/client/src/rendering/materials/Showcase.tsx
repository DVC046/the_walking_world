// The material showcase on the game canvas (`/?stage`): the field of boxes in every slot round the 14 m
// block, a stand-in Wayfarer walking round it, the camera following with the chosen frame. Draws as the
// game will: one instanced batch per slot (`field.ts`). Beside the walk's start, every imported rework (the manifest's
// `texture`, ADR 0027) as the map draws a landmark: textured on the kit (card M5.C10).
import { useFrame } from '@react-three/fiber';
import type { MaterialSlot } from '@ww/shared/rules/assets';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import GameCanvas, { reducedMotion } from '../../game/GameCanvas';
import type { Frame } from '../camera/framing';
import type { CameraRig, Focus } from '../camera/rig';
import { Landmarks } from '../map/Landmarks';
import { loadManifest } from '../map/models';
import { BLOCK, FIELD, type FieldBox, fieldBoxes, reworkSpots, walkerAt } from './field';
import { materials } from './library';

const unitBox = new THREE.BoxGeometry(1, 1, 1);

function Batch({ slot, boxes }: { slot: MaterialSlot; boxes: FieldBox[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const o = new THREE.Object3D();
    boxes.forEach((b, i) => {
      o.position.set(b.x, b.height / 2, b.z);
      o.rotation.set(0, b.turn, 0);
      o.scale.set(b.width, b.height, b.depth);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [boxes]);
  return (
    <instancedMesh
      ref={mesh}
      args={[unitBox, materials().get(slot), boxes.length]}
      castShadow
      receiveShadow
    />
  );
}

function Field() {
  const batches = useMemo(() => {
    const by = new Map<MaterialSlot, FieldBox[]>();
    for (const b of fieldBoxes()) by.set(b.slot, [...(by.get(b.slot) ?? []), b]);
    return [...by];
  }, []);
  const m = materials();
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={m.get('ash')} receiveShadow>
        <planeGeometry args={[FIELD * 6, FIELD * 6]} />
      </mesh>
      <mesh
        position={[0, 0.01, 0]}
        rotation={[-Math.PI / 2, 0, Math.PI / 4]}
        material={m.get('road')}
        receiveShadow
      >
        <planeGeometry args={[5, FIELD * 4]} />
      </mesh>
      <mesh position={[0, BLOCK.height / 2, 0]} material={m.get('stone')} castShadow receiveShadow>
        <boxGeometry args={[BLOCK.width, BLOCK.height, BLOCK.depth]} />
      </mesh>
      <mesh position={[0, BLOCK.height * 0.55, BLOCK.depth / 2 + 0.3]} material={m.get('glow_core')}>
        <icosahedronGeometry args={[0.9, 0]} />
      </mesh>
      {batches.map(([slot, boxes]) => (
        <Batch key={slot} slot={slot} boxes={boxes} />
      ))}
    </>
  );
}

/** The imported reworks, one on each spot by the walk's start. */
function Reworks() {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    loadManifest()
      .then((m) => {
        if (live) setIds(Object.keys(m.assets).filter((id) => m.assets[id]?.texture));
      })
      .catch((e) => console.error('the asset manifest could not be loaded', e));
    return () => {
      live = false;
    };
  }, []);
  const spots = useMemo(() => reworkSpots(ids.length).map((s) => [s]), [ids]);
  return (
    <>
      {ids.map((id, i) => (
        <Landmarks key={id} id={id} anchors={spots[i] ?? []} />
      ))}
    </>
  );
}

/** The stand-in Wayfarer: 1.7 m, cloaked, the Resonator's light at the hip. */
function Walker({ at }: { at: { x: number; z: number } }) {
  const self = useRef<THREE.Group>(null);
  const m = materials();
  useFrame(() => {
    self.current?.position.set(at.x, 0, at.z);
  });
  return (
    <group ref={self}>
      <mesh position={[0, 0.65, 0]} material={m.get('cloth')} castShadow>
        <coneGeometry args={[0.42, 1.3, 6]} />
      </mesh>
      <mesh position={[0, 1.45, 0]} material={m.get('leather')} castShadow>
        <icosahedronGeometry args={[0.22, 0]} />
      </mesh>
      <mesh position={[0.32, 0.8, 0.1]} material={m.get('glow_resonator')}>
        <icosahedronGeometry args={[0.1, 0]} />
      </mesh>
    </group>
  );
}

function Clock({ at, still }: { at: { x: number; z: number }; still: boolean }) {
  const time = useRef(0);
  useFrame((_, dt) => {
    if (!still) time.current += Math.min(dt, 0.1);
    Object.assign(at, walkerAt(time.current));
  });
  return null;
}

export default function Showcase({ frame, rig }: { frame: Frame; rig?: CameraRig }) {
  const still = useMemo(reducedMotion, []);
  const at = useMemo(() => walkerAt(0), []);
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const follow = useMemo(
    () => (): Focus => ({ wayfarer: at, colossus: { x: 0, z: 0 }, frame: frameRef.current }),
    [at],
  );
  return (
    <GameCanvas follow={follow} rig={rig}>
      <Clock at={at} still={still} />
      <Field />
      <Reworks />
      <Walker at={at} />
    </GameCanvas>
  );
}
