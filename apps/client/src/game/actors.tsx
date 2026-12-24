// The actors on the game canvas, read from the session each frame by reference (docs/systems/client.md#the-session):
// the Wayfarer's model with its blade on `hand_r`, running or idle by its speed, half seen while an invulnerable
// dash carries it (card M1.C2; the colossus: colossus/). The
// session's clock runs first in each frame (`SessionClock`), then the camera, then the actors.
import { useFrame } from '@react-three/fiber';
import { dashShields } from '@ww/game-core';
import { useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { actorModel } from '../rendering/map/models';
import type { Session } from './session';

/** The run clip's period at full speed, and the idle's (s); below `RUN_FROM` m/s the Wayfarer stands. */
const RUN_PERIOD = 0.62;
const IDLE_PERIOD = 2.4;
const RUN_FROM = 0.6;
/** The Wayfarer's opacity while a dash shields it. */
const GHOST = 0.45;

/** Steps the session: before the camera and the actors read it (priority −1 runs first, and draws nothing). */
export function SessionClock({ session }: { session: Session }) {
  useFrame((_, dt) => {
    session.advance(dt);
  }, -1);
  return null;
}

export function WayfarerActor({ session }: { session: Session }) {
  const holder = useRef<THREE.Group>(null);
  const mixer = useRef<{
    mixer: THREE.AnimationMixer;
    run?: THREE.AnimationAction;
    idle?: THREE.AnimationAction;
    /** Its own copies of its materials (to fade it alone), and whether it is faded now. */
    materials: THREE.Material[];
    ghost: boolean;
  }>(null);
  const { world } = session;

  useEffect(() => {
    let live = true;
    let root: THREE.Object3D | null = null;
    const weapon = world.content.weapons[world.wayfarerDef.weapon]?.asset;
    Promise.all([actorModel(world.wayfarerDef.asset), weapon ? actorModel(weapon) : null])
      .then(([body, blade]) => {
        if (!live || !holder.current) return;
        root = body.root;
        const hand = root.getObjectByName('hand_r');
        if (blade && hand) hand.add(blade.root);
        holder.current.add(root);
        const m = new THREE.AnimationMixer(root);
        const clip = (name: string) => body.clips.find((c) => c.name === name);
        const action = (name: string) => {
          const c = clip(name);
          if (!c) return undefined;
          const a = m.clipAction(c);
          a.play();
          a.setEffectiveWeight(0);
          return a;
        };
        const materials: THREE.Material[] = [];
        root.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const own = (mesh.material as THREE.Material).clone();
          mesh.material = own;
          materials.push(own);
        });
        mixer.current = { mixer: m, run: action('run'), idle: action('idle'), materials, ghost: false };
      })
      .catch((e) => console.error('the Wayfarer could not be loaded', e));
    return () => {
      live = false;
      if (mixer.current) {
        mixer.current.mixer.stopAllAction();
        if (root) mixer.current.mixer.uncacheRoot(root);
        for (const material of mixer.current.materials) material.dispose();
      }
      mixer.current = null;
      if (root) holder.current?.remove(root);
    };
  }, [world]);

  useFrame((_, dt) => {
    const w = session.view().wayfarer;
    const g = holder.current;
    if (!g) return;
    g.position.set(w.x, 0, w.z);
    g.rotation.y = w.facing;
    const m = mixer.current;
    if (!m) return;
    const top = world.wayfarerDef.speed;
    const pace = Math.min(1, w.speed / top);
    const running = w.speed > RUN_FROM ? 1 : 0;
    m.run?.setEffectiveWeight(running);
    m.run?.setEffectiveTimeScale(Math.max(0.4, pace) / RUN_PERIOD);
    m.idle?.setEffectiveWeight(1 - running);
    m.idle?.setEffectiveTimeScale(1 / IDLE_PERIOD);
    m.mixer.update(session.paused ? 0 : Math.min(dt, 0.1));
    const ghost = dashShields(world.skills, world.step - 1);
    if (ghost !== m.ghost) {
      m.ghost = ghost;
      for (const material of m.materials) {
        material.transparent = ghost;
        material.depthWrite = !ghost;
        material.opacity = ghost ? GHOST : 1;
        material.needsUpdate = true;
      }
    }
  });

  return <group ref={holder} name="wayfarer" />;
}
