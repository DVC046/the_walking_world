// The actors on the game canvas, read from the session each frame by reference (docs/systems/client.md#the-session):
// the Wayfarer's model with its blade on `hand_r`, running or idle by its speed, half seen while an invulnerable
// dash carries it (card M1.C2; the colossus: colossus/). Its parts are drawn one mesh a slot, skinned to their nodes
// (merge.ts, card M3.C5), and the ghost is a hashed fade of the opacity alone: no pipeline is built mid-fight. The
// session's clock runs first in each frame (`SessionClock`), then the camera, then the actors. A fallen Wayfarer kneels
// (`fall`) under a column of the core's light that brightens until the lift; lifted, it is carried down from the colossus's
// back to where the simulation set it beside the body (`landingSpot`) and rises (`rise`; cards M1.C4, M4.C6,
// docs/systems/journey.md#the-end-of-a-map). A recall flies it along its streak, over an arc (card M5.C4). Trail of
// Light's lines glow on the ground while they last (`TrailLight`).
import { useFrame } from '@react-three/fiber';
import { dashShields, LIFT_STEPS, TRAIL_WIDTH } from '@ww/game-core';
import { useEffect, useMemo, useRef } from 'react';
import { materialOpacity } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { asSilhouette, silhouetteMaterial } from '../rendering/camera/silhouette';
import { weave } from '../rendering/camera/window';
import { drawn } from '../rendering/effects/feed';
import { trailGlow } from '../rendering/effects/shots';
import { setPool } from '../rendering/map/ground-material';
import { actorModel } from '../rendering/map/models';
import { heroLight } from '../rendering/materials/library';
import { SCENE } from '../rendering/palette';
import { type SkinnedBody, skinBySlot } from './merge';
import type { Session } from './session';
import { disposePieces, flat, makePiece, put, show } from './skills/pieces';
import { flightHeight } from './wake/look';

/** The run clip's period at full speed, and the idle's (s); below `RUN_FROM` m/s the Wayfarer stands. */
const RUN_PERIOD = 0.62;
const IDLE_PERIOD = 2.4;
const RUN_FROM = 0.6;
/** The Wayfarer's opacity while a dash shields it. */
const GHOST = 0.45;
/** Lifted: carried down from this share of the colossus's height on its back over `SET_DOWN` s, over an arc this high (m). */
const BACK = 0.6;
const SET_DOWN = 0.9;
const ARC = 1.2;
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
  const silhouette = useMemo(() => silhouetteMaterial(SCENE.core, 0.62), []);
  useEffect(() => () => silhouette.dispose(), [silhouette]);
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
        // Half seen in an even weave, never made transparent: the same pipelines with the dash or without.
        for (const material of merged.materials as THREE.MeshStandardNodeMaterial[]) {
          material.maskNode = materialOpacity.greaterThan(weave());
          heroLight(material);
        }
        for (const mesh of merged.meshes) {
          const shape = asSilhouette(new THREE.SkinnedMesh(mesh.geometry, silhouette));
          shape.name = `${mesh.name}/silhouette`;
          root.add(shape);
          shape.bind(mesh.skeleton, mesh.bindMatrix);
        }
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
  }, [world, silhouette]);

  useFrame((_, dt) => {
    const view = session.view();
    const w = view.wayfarer;
    const g = holder.current;
    if (!g) return;
    const m = mixer.current;
    const step = session.paused ? 0 : Math.min(dt, 0.1);
    let x = w.x;
    let y = 0;
    let z = w.z;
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
        // From its back (the colossus's centre, high) to where it stands now, beside the body.
        const k = m.setDown / SET_DOWN;
        const e = k * k * (3 - 2 * k);
        x += (view.colossus.x - w.x) * e;
        z += (view.colossus.z - w.z) * e;
        y = world.colossusDef.height * BACK * k * k + ARC * Math.sin(Math.PI * k);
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
    // The recall's flight carries it over an arc (session.ts draws it along the way; card M5.C4).
    g.position.set(x, y + flightHeight(session.flight), z);
    g.rotation.y = w.facing;
    setPool('wayfarer', x, z, world.wayfarer.health > 0 ? 1 : 0.35);
    if (!m) return;
    const ghost = dashShields(world.skills, world.step - 1);
    if (ghost !== m.ghost) {
      m.ghost = ghost;
      for (const material of m.body.materials) material.opacity = ghost ? GHOST : 1;
    }
  });

  return (
    <>
      <group ref={holder} name="wayfarer" />
      <TrailLight session={session} />
    </>
  );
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

/** Trail of Light's lines drawn at once (older ones give way), and how high over the ground (m). */
const TRAIL_LINES = 6;
const TRAIL_Y = 0.07;
const trailColour = new THREE.Color(SCENE.core);
const tm = new THREE.Matrix4();
const tq = new THREE.Quaternion();
const tp = new THREE.Vector3();
const ts = new THREE.Vector3();
const tup = new THREE.Vector3(0, 1, 0);

/**
 * Trail of Light (card M4.C6): each line a dash laid (`world.skills.trail`) glows on the ground while it lasts, as wide
 * as it burns, flaring at each burn and fading at its end (rendering/effects/shots.ts `trailGlow`). Two batches made
 * once (the strip and its round ends), visible at none.
 */
export function TrailLight({ session }: { session: Session }) {
  const pieces = useMemo(
    () => ({
      strip: makePiece('trail-strips', flat(new THREE.PlaneGeometry(1, 1)), TRAIL_LINES, {
        glow: true,
        look: 'swathe',
        order: 2,
      }),
      ends: makePiece('trail-ends', flat(new THREE.CircleGeometry(0.5, 20)), TRAIL_LINES * 2, {
        glow: true,
        look: 'disc',
        order: 2,
      }),
    }),
    [],
  );
  useEffect(() => () => disposePieces([pieces.strip, pieces.ends]), [pieces]);
  useFrame(() => {
    const { world } = session;
    const lines = world.skills.trail;
    const every = world.stats.trail?.every ?? 0;
    const now = session.now;
    let shown = 0;
    for (let i = Math.max(0, lines.length - TRAIL_LINES); i < lines.length; i++) {
      const l = lines[i];
      if (!l) continue;
      const k = trailGlow(l, every, now);
      if (k <= 0) continue;
      const dx = l.x1 - l.x0;
      const dz = l.z1 - l.z0;
      const len = Math.hypot(dx, dz);
      tq.setFromAxisAngle(tup, Math.atan2(dx, dz) + Math.PI / 2);
      tm.compose(tp.set((l.x0 + l.x1) / 2, TRAIL_Y, (l.z0 + l.z1) / 2), tq, ts.set(len, 1, TRAIL_WIDTH));
      put(pieces.strip, tm, trailColour, k * 0.45);
      tq.identity();
      ts.set(TRAIL_WIDTH, 1, TRAIL_WIDTH);
      put(pieces.ends, tm.compose(tp.set(l.x0, TRAIL_Y, l.z0), tq, ts), trailColour, k * 0.45);
      put(pieces.ends, tm.compose(tp.set(l.x1, TRAIL_Y, l.z1), tq, ts), trailColour, k * 0.45);
      shown++;
    }
    show(pieces.strip);
    show(pieces.ends);
    drawn.lines = shown;
  });
  return (
    <>
      <primitive object={pieces.strip.mesh} />
      <primitive object={pieces.ends.mesh} />
    </>
  );
}
