// The siege's rocks (card M3.C3, docs/systems/journey.md#the-siege): the `fallen_rocks` prop (M3.B2) across the road
// at the siege's place, its `break` clip held at the work done (a boulder cracks and falls at each strike, siege.ts),
// the rubble sinking out of sight once broken through. Nothing on a map without a siege.
import { useFrame } from '@react-three/fiber';
import { SIEGE_BROKEN } from '@ww/game-core';
import { useEffect, useRef } from 'react';
import { positionGeometry, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { actorModel } from '../../rendering/map/models';
import { weathered } from '../../rendering/materials/masonry';
import type { Session } from '../session';
import { breakEase, breakTarget, roadYaw, sinkShare } from './siege';

/** The rocks' asset (its contract: docs/game/compendium/ashen-marches.md#fallen-rocks). */
const ROCKS = 'fallen_rocks';
/** How deep the rubble sinks (m) before it is hidden. */
const SINK_DEPTH = 1.5;

/** The kit's slots weathered as broken rock, one a slot. */
const stones = new Map<string, THREE.MeshStandardNodeMaterial>();
function stoneOf(material: THREE.MeshStandardNodeMaterial): THREE.MeshStandardNodeMaterial {
  let made = stones.get(material.name);
  if (!made) {
    made = material.clone();
    made.colorNode = weathered(
      (material.colorNode as unknown as THREE.Node<'vec3'>).mul(
        vec3(1.35, 1.42, 1.5),
      ) as unknown as THREE.Node<'vec3'>,
      positionGeometry as unknown as THREE.Node<'vec3'>,
    );
    stones.set(material.name, made);
  }
  return made;
}

interface Shown {
  readonly root: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly clip: THREE.AnimationAction | null;
  readonly length: number;
  at: number;
  /** Seconds since the clip came to its end, the siege broken. */
  since: number;
}

export function SiegeRocks({ session }: { session: Session }) {
  const group = useRef<THREE.Group>(null);
  const shown = useRef<Shown | null>(null);

  useEffect(() => {
    const { siege, map } = session.world;
    if (siege.stopAt < 0) return;
    let live = true;
    actorModel(ROCKS)
      .then(({ root, clips }) => {
        if (!live || !group.current) return;
        root.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.material = stoneOf(mesh.material as THREE.MeshStandardNodeMaterial);
          mesh.receiveShadow = true;
        });
        root.position.set(siege.x, 0, siege.z);
        root.rotation.y = roadYaw(siege.x, siege.z, map.route);
        group.current.add(root);
        const mixer = new THREE.AnimationMixer(root);
        const clip = clips.find((c) => c.name === 'break');
        const action = clip ? mixer.clipAction(clip) : null;
        if (action) {
          action.play();
          action.paused = true;
        }
        shown.current = { root, mixer, clip: action, length: clip?.duration ?? 1, at: 0, since: 0 };
      })
      .catch((e) => console.error(`the ${ROCKS} could not be loaded`, e));
    return () => {
      live = false;
      const one = shown.current;
      if (one) {
        one.mixer.stopAllAction();
        one.mixer.uncacheRoot(one.root);
        one.root.removeFromParent();
      }
      shown.current = null;
    };
  }, [session]);

  useFrame((_, delta) => {
    const one = shown.current;
    if (!one) return;
    const s = session.world.siege;
    const broken = s.stage === SIEGE_BROKEN;
    const dt = session.paused ? 0 : Math.min(delta, 0.1);
    one.at = breakEase(one.at, breakTarget(s.struck, s.strikes, broken), dt);
    if (one.clip) {
      one.clip.time = one.at * one.length;
      one.mixer.update(0);
    }
    if (broken && one.at >= 1) one.since += dt;
    const sunk = sinkShare(one.since);
    one.root.position.y = -SINK_DEPTH * sunk;
    one.root.visible = sunk < 1;
  });

  return <group ref={group} name="siege-rocks" />;
}
