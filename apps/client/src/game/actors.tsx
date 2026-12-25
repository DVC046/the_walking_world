// The actors on the game canvas, read from the session each frame by reference (docs/systems/client.md#the-session):
// the Wayfarer's model with its blade on `hand_r`, running or idle by its speed, half seen while an invulnerable
// dash carries it (card M1.C2; the colossus: colossus/). Its parts are drawn one mesh a slot, skinned to their nodes
// (merge.ts, card M3.C5), and the ghost is a hashed fade of the opacity alone: no pipeline is built mid-fight. The
// session's clock runs first in each frame (`SessionClock`), then the camera, then the actors. A fallen Wayfarer kneels
// (`fall`) under a column of the core's light that brightens until the lift; lifted, it is set down from the colossus's
// back and rises (`rise`; card M1.C4, docs/systems/journey.md#the-end-of-a-map).
import { useFrame } from '@react-three/fiber';
import { dashShields, LIFT_STEPS } from '@ww/game-core';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { actorModel } from '../rendering/map/models';
import { SCENE } from '../rendering/palette';
import { type SkinnedBody, skinBySlot } from './merge';
import type { Session } from './session';

/** The run clip's period at full speed, and the idle's (s); below `RUN_FROM` m/s the Wayfarer stands. */
const RUN_PERIOD = 0.62;
const IDLE_PERIOD = 2.4;
const RUN_FROM = 0.6;
/** The Wayfarer's opacity while a dash shields it. */
const GHOST = 0.45;
/** Lifted: set down from this share of the colossus's height over `SET_DOWN` s. */
const BACK = 0.6;
const SET_DOWN = 0.7;
/** The lift's column of light: its radius and height (m), and its opacity at the fall and at the lift. */
const COLUMN = { radius: 0.9, height: 9, from: 0.12, to: 0.55 };

/** Played once and held at its end (the fall, the rise). */
function once(
  mixer: THREE.AnimationMixer,
  clip: THREE.AnimationClip | undefined,
): THREE.AnimationAction | undefined {
  if (!clip) return undefined;
  const a = mixer.clipAction(clip);
  a.setLoop(THREE.LoopOnce, 1);
  a.clampWhenFinished = true;
  return a;
}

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
    /** Its parts drawn a slot at a time, with their own materials (to fade it alone), and whether it is faded now. */
    body: SkinnedBody;
    ghost: boolean;
    fall?: THREE.AnimationAction;
    rise?: THREE.AnimationAction;
    /** Fallen now; seconds of the rise (and of the setting down) left. */
    down: boolean;
    rising: number;
    setDown: number;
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
        const merged = skinBySlot(root);
        // Faded by a hash of its opacity, never made transparent: the same pipelines with the dash or without.
        for (const material of merged.materials) material.alphaHash = true;
        mixer.current = {
          mixer: m,
          run: action('run'),
          idle: action('idle'),
          body: merged,
          ghost: false,
          fall: once(m, clip('fall')),
          rise: once(m, clip('rise')),
          down: false,
          rising: 0,
          setDown: 0,
        };
      })
      .catch((e) => console.error('the Wayfarer could not be loaded', e));
    return () => {
      live = false;
      if (mixer.current) {
        mixer.current.mixer.stopAllAction();
        if (root) mixer.current.mixer.uncacheRoot(root);
        mixer.current.body.dispose();
      }
      mixer.current = null;
      if (root) holder.current?.remove(root);
    };
  }, [world]);

  useFrame((_, dt) => {
    const w = session.view().wayfarer;
    const g = holder.current;
    if (!g) return;
    const m = mixer.current;
    const step = session.paused ? 0 : Math.min(dt, 0.1);
    let y = 0;
    if (m) {
      const down = world.wayfarer.health <= 0;
      if (down !== m.down) {
        m.down = down;
        if (down) {
          m.rise?.stop();
          m.rising = 0;
          m.setDown = 0;
          m.fall?.reset().play();
        } else {
          m.fall?.stop();
          m.rise?.reset().play();
          m.rising = m.rise?.getClip().duration ?? 0;
          // Lifted (not a fresh start): set down from its back.
          m.setDown = world.objective.lifted > 0 ? SET_DOWN : 0;
        }
      }
      m.rising = Math.max(0, m.rising - step);
      if (!down && m.rising <= 0 && m.rise?.isScheduled()) m.rise.stop();
      if (m.setDown > 0) {
        m.setDown = Math.max(0, m.setDown - step);
        const k = m.setDown / SET_DOWN;
        y = world.colossusDef.height * BACK * k * k;
      }
      const over = down || m.rising > 0 ? 1 : 0;
      const top = world.wayfarerDef.speed;
      const pace = Math.min(1, w.speed / top);
      const running = w.speed > RUN_FROM ? 1 : 0;
      m.fall?.setEffectiveWeight(down ? 1 : 0);
      m.rise?.setEffectiveWeight(!down && m.rising > 0 ? 1 : 0);
      m.run?.setEffectiveWeight(running * (1 - over));
      m.run?.setEffectiveTimeScale(Math.max(0.4, pace) / RUN_PERIOD);
      m.idle?.setEffectiveWeight((1 - running) * (1 - over));
      m.idle?.setEffectiveTimeScale(1 / IDLE_PERIOD);
      m.mixer.update(step);
    }
    g.position.set(w.x, y, w.z);
    g.rotation.y = w.facing;
    if (!m) return;
    const ghost = dashShields(world.skills, world.step - 1);
    if (ghost !== m.ghost) {
      m.ghost = ghost;
      for (const material of m.body.materials) material.opacity = ghost ? GHOST : 1;
    }
  });

  return <group ref={holder} name="wayfarer" />;
}

/** The core's light over a fallen Wayfarer while the lift is under way: brighter as the lift nears. */
export function LiftLight({ session }: { session: Session }) {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.MeshBasicNodeMaterial({
        color: SCENE.core,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        opacity: 0,
      }),
    [],
  );
  const geometry = useMemo(
    () =>
      new THREE.CylinderGeometry(COLUMN.radius, COLUMN.radius * 0.6, COLUMN.height, 20, 1, true).translate(
        0,
        COLUMN.height / 2,
        0,
      ),
    [],
  );
  useEffect(
    () => () => {
      material.dispose();
      geometry.dispose();
    },
    [material, geometry],
  );
  useFrame(() => {
    const el = mesh.current;
    if (!el) return;
    const { objective: o, wayfarer: w } = session.world;
    const on = o.liftAt >= 0;
    el.visible = on;
    if (!on) return;
    const k = Math.min(1, Math.max(0, (session.now - o.fellAt) / LIFT_STEPS));
    el.position.set(w.x, 0, w.z);
    el.scale.set(1 - 0.4 * k, 0.3 + 0.7 * k, 1 - 0.4 * k);
    material.opacity = COLUMN.from + (COLUMN.to - COLUMN.from) * k;
  });
  return <mesh ref={mesh} name="lift-light" geometry={geometry} material={material} visible={false} />;
}
