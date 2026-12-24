// The actors on the game canvas, read from the session each frame by reference (docs/systems/client.md#the-session):
// the Wayfarer's model with its blade on `hand_r`, running or idle by its speed; the colossus as a block on four
// posts that stand where the simulation's feet stand, until its model arrives (M0.C4). The session's clock runs
// first in each frame (`SessionClock`), then the camera, then these.
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { actorModel } from '../rendering/map/models';
import { materials } from '../rendering/materials/library';
import type { Session } from './session';

/** The run clip's period at full speed, and the idle's (s); below `RUN_FROM` m/s the Wayfarer stands. */
const RUN_PERIOD = 0.62;
const IDLE_PERIOD = 2.4;
const RUN_FROM = 0.6;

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
        mixer.current = { mixer: m, run: action('run'), idle: action('idle') };
      })
      .catch((e) => console.error('the Wayfarer could not be loaded', e));
    return () => {
      live = false;
      if (mixer.current) {
        mixer.current.mixer.stopAllAction();
        if (root) mixer.current.mixer.uncacheRoot(root);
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
  });

  return <group ref={holder} name="wayfarer" />;
}

/** The colossus until its model (M0.C4): a stone body over its feet, its core's light on the front. */
export function ColossusBlock({ session }: { session: Session }) {
  const body = useRef<THREE.Group>(null);
  const posts = useRef<THREE.Group>(null);
  const def = session.world.colossusDef;
  const span = def.feet.reduce(
    (m, f) => ({ x: Math.max(m.x, Math.abs(f.x) + f.radius), z: Math.max(m.z, Math.abs(f.z) + f.radius) }),
    {
      x: 1,
      z: 1,
    },
  );
  const lift = def.height * 0.4;
  const bodyHeight = def.height * 0.45;
  const m = materials();

  useFrame(() => {
    const c = session.view().colossus;
    body.current?.position.set(c.x, 0, c.z);
    if (body.current) body.current.rotation.y = c.heading;
    const feet = session.world.colossus.feet;
    posts.current?.children.forEach((post, i) => {
      const f = feet[i];
      if (f) post.position.set(f.x, f.air ? 0.6 : 0, f.z);
    });
  });

  return (
    <>
      <group ref={body} name="colossus">
        <mesh position={[0, lift + bodyHeight / 2, 0]} material={m.get('stone')} castShadow receiveShadow>
          <boxGeometry args={[span.x * 2, bodyHeight, span.z * 2]} />
        </mesh>
        <mesh position={[0, lift + bodyHeight * 0.6, span.z + 0.2]} material={m.get('glow_core')}>
          <icosahedronGeometry args={[0.9, 0]} />
        </mesh>
      </group>
      <group ref={posts}>
        {def.feet.map((f, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the feet are fixed by the data, in its order.
          <mesh key={i} material={m.get('stone_dark')} castShadow receiveShadow>
            <cylinderGeometry args={[f.radius * 0.8, f.radius, lift * 2, 6]} />
          </mesh>
        ))}
      </group>
    </>
  );
}
