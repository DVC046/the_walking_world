// The colossus on screen (card M0.C4, docs/systems/client.md#the-colossus): its model follows the simulation,
// read from the session each frame by reference. The body walks the interpolated pose; the `walk` clip is keyed
// to the distance walked (its sway and bob land with the simulation's footfalls) and blends into `idle` as it
// stops; each limb is aimed at its foot as the simulation places it (pose.ts), so the feet never slide. A foot
// that lands raises a ring of dust and shakes the camera lightly; parts between the camera and the Wayfarer fade, and
// those in front of a boss on the field or of the rocks at a siege (sight.ts, card M5.C4).
// A support winding up plays its clip once over the walk (`slam`, `sweep`), its blow landing on the strike's step,
// and a stagger plays `stagger` (card M1.C2, game/skills/look.ts); the arms leave their feet for the arm clips. While
// the core lifts a fallen Wayfarer it flares: `pulse` over the lift's steps (card M1.C4); the Resonance Pulse's own
// wind-up plays it too, and the body wears what the upgrades held show, its turrets firing (Structures.tsx, Pulse.tsx;
// card M4.C6).
// It only reads the world. The numbers live in tuning.ts.

import { useFrame, useThree } from '@react-three/fiber';
import { gaitOf, LIFT_STEPS, swingAt } from '@ww/game-core';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { actorModel } from '../../rendering/map/models';
import { shakes } from '../../settings/settings';
import { reducedMotion } from '../GameCanvas';
import type { Session } from '../session';
import { MOMENT_CLIPS, type Moment, momentFrom, momentPhase, momentWeight } from '../skills/look';
import { Pulse } from './Pulse';
import { aimLimb, footAt, segmentHitsBox, toBody, type V3 } from './pose';
import { Structures } from './Structures';
import { siegeMoment } from './siege';
import { makeSights, sightsBeyond } from './sight';
import { COLOSSUS_MOTION as M } from './tuning';

/** The limbs of the contract (docs/game/compendium/colossus.md): each stands on the data's foot nearest it. */
const LIMBS = ['fore_l', 'fore_r', 'leg_l', 'leg_r'] as const;

interface Limb {
  node: THREE.Object3D;
  pivot: V3;
  foot: V3;
  lift: number;
}

interface Part {
  node: THREE.Object3D;
  /** Its meshes' box in its own frame, shrunk by `fade.shrink` about its centre. */
  box: THREE.Box3;
  materials: THREE.Material[];
  opacity: number;
}

interface Rig {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  walk?: THREE.AnimationAction;
  idle?: THREE.AnimationAction;
  /** The clips played once from events, by name (started and stopped with their moment). */
  moves: Map<string, THREE.AnimationAction>;
  /** In the data's foot order. */
  limbs: (Limb | undefined)[];
  parts: Part[];
}

interface Dust {
  group: THREE.Group;
  rings: { mesh: THREE.Mesh; material: THREE.MeshBasicNodeMaterial; age: number }[];
  next: number;
}

function makeDust(): Dust {
  const group = new THREE.Group();
  group.name = 'colossus-dust';
  const geometry = new THREE.RingGeometry(0.7, 1, 28).rotateX(-Math.PI / 2);
  const rings = Array.from({ length: M.dust.rings }, () => {
    const material = new THREE.MeshBasicNodeMaterial({
      color: M.dust.colour,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    group.add(mesh);
    return { mesh, material, age: Number.POSITIVE_INFINITY };
  });
  return { group, rings, next: 0 };
}

/** Each limb node on the data's foot nearest its joint, its rest pivot and its foot from the joint. */
function limbsOf(root: THREE.Object3D, feet: readonly { x: number; z: number }[]): (Limb | undefined)[] {
  const nodes = LIMBS.map((name) => root.getObjectByName(name)).filter((n): n is THREE.Object3D => !!n);
  return feet.map((f) => {
    let best: THREE.Object3D | undefined;
    let bestD = Number.POSITIVE_INFINITY;
    for (const n of nodes) {
      const d = (n.position.x - f.x) ** 2 + (n.position.z - f.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    if (!best) return undefined;
    const p = best.position;
    return {
      node: best,
      pivot: { x: p.x, y: p.y, z: p.z },
      foot: { x: f.x - p.x, y: -p.y, z: f.z - p.z },
      lift: M.liftShare * p.y,
    };
  });
}

/**
 * Every moving node (glTF extras `ww.node`) and the body the asset's root carries: the meshes of each, its
 * box in its own frame and its own copies of its materials (to fade one part alone).
 */
function partsOf(root: THREE.Object3D): Part[] {
  const moving: THREE.Object3D[] = [];
  root.traverse((o) => {
    if ((o.userData as { ww?: { node?: string } }).ww?.node) moving.push(o);
  });
  const base = moving[0]?.parent;
  const groups: [THREE.Object3D, THREE.Object3D[]][] = moving.map((n) => [n, [n]]);
  if (base) groups.push([base, [base, ...base.children.filter((o) => !moving.includes(o))]]);
  const parts: Part[] = [];
  for (const [node, within] of groups) {
    const box = new THREE.Box3();
    const materials: THREE.Material[] = [];
    const seen = new Set<THREE.Object3D>();
    const visit = (o: THREE.Object3D) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || seen.has(mesh)) return;
      seen.add(mesh);
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) box.union(mesh.geometry.boundingBox);
      const own = (mesh.material as THREE.Material).clone();
      mesh.material = own;
      materials.push(own);
    };
    for (const o of within) {
      if (o === node && node === base) visit(o);
      else o.traverse(visit);
    }
    if (!materials.length || box.isEmpty()) continue;
    const centre = box.getCenter(new THREE.Vector3());
    box.min.sub(centre).multiplyScalar(M.fade.shrink).add(centre);
    box.max.sub(centre).multiplyScalar(M.fade.shrink).add(centre);
    parts.push({ node, box, materials, opacity: 1 });
  }
  return parts;
}

/**
 * Builds the faded parts' GPU pipelines ahead (card M3.D3): a part that first fades mid-run (blended, no depth
 * write) would make WebGPU compile a pipeline for each of its materials then, 50–60 ms apiece, a frame of 200 ms
 * and more at the first contact. A twin of the body (its geometry shared, its materials copied faded) is compiled
 * off screen, asynchronously, and thrown away; the pipelines stay cached by their code and state.
 */
function warmFade(root: THREE.Object3D, gl: THREE.WebGPURenderer, camera: THREE.Camera, scene: THREE.Scene) {
  const twin = root.clone();
  const copies: THREE.Material[] = [];
  twin.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const faded = (mesh.material as THREE.Material).clone();
    faded.transparent = true;
    faded.depthWrite = false;
    faded.opacity = M.fade.opacity;
    mesh.material = faded;
    copies.push(faded);
  });
  gl.compileAsync(twin, camera, scene)
    .catch(() => undefined)
    .finally(() => {
      for (const m of copies) m.dispose();
    });
}

export function ColossusActor({ session }: { session: Session }) {
  const holder = useRef<THREE.Group>(null);
  const rig = useRef<Rig | null>(null);
  /** The body once loaded: the attachments go on its sockets. */
  const [body, setBody] = useState<THREE.Object3D | null>(null);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl) as unknown as THREE.WebGPURenderer;
  const scene = useThree((s) => s.scene);
  const still = useMemo(reducedMotion, []);
  const def = session.world.colossusDef;
  const gait = useMemo(() => gaitOf(def), [def]);
  const dust = useMemo(makeDust, []);
  const scratch = useMemo(
    () => ({
      local: { x: 0, z: 0 },
      foot: { x: 0, y: 0, z: 0 },
      target: { x: 0, y: 0, z: 0 },
      aim: { position: { x: 0, y: 0, z: 0 }, quaternion: { x: 0, y: 0, z: 0, w: 1 } },
      air: session.world.colossus.feet.map((f) => f.air),
      shake: { age: Number.POSITIVE_INFINITY, amp: 0 },
      eye: new THREE.Vector3(),
      sight: new THREE.Vector3(),
      to: new THREE.Vector3(),
      beyond: makeSights(),
      moment: null as Moment | null,
      playing: null as THREE.AnimationAction | null,
      /** The fall whose lift the core has flared for (−1: none yet). */
      lifting: -1,
      clipQ: new THREE.Quaternion(),
      clipP: new THREE.Vector3(),
    }),
    [session],
  );

  useEffect(() => {
    let live = true;
    actorModel(def.asset)
      .then((model) => {
        if (!live || !holder.current) return;
        const root = model.root;
        holder.current.add(root);
        const mixer = new THREE.AnimationMixer(root);
        const action = (name: string) => {
          const c = model.clips.find((clip) => clip.name === name);
          if (!c) return undefined;
          const a = mixer.clipAction(c);
          a.play();
          a.setEffectiveWeight(0);
          return a;
        };
        const moves = new Map<string, THREE.AnimationAction>();
        for (const name of ['stagger', 'pulse', ...Object.values(MOMENT_CLIPS).map((m) => m.clip)]) {
          const c = model.clips.find((clip) => clip.name === name);
          if (c) moves.set(name, mixer.clipAction(c));
        }
        const walk = action('walk');
        walk?.setEffectiveTimeScale(0);
        rig.current = {
          root,
          mixer,
          walk,
          idle: action('idle'),
          moves,
          limbs: limbsOf(root, def.feet),
          parts: partsOf(root),
        };
        warmFade(root, gl, camera, scene);
        setBody(root);
      })
      .catch((e) => console.error('the colossus could not be loaded', e));
    return () => {
      live = false;
      const r = rig.current;
      rig.current = null;
      setBody(null);
      if (!r) return;
      r.mixer.stopAllAction();
      r.mixer.uncacheRoot(r.root);
      for (const p of r.parts) for (const m of p.materials) m.dispose();
      holder.current?.remove(r.root);
    };
  }, [def, gl, camera, scene]);

  useEffect(
    () => () => {
      dust.rings[0]?.mesh.geometry.dispose();
      for (const r of dust.rings) r.material.dispose();
    },
    [dust],
  );

  useFrame((_, frameDt) => {
    const g = holder.current;
    if (!g) return;
    const dt = session.paused ? 0 : Math.min(frameDt, 0.1);
    const view = session.view();
    const c = view.colossus;
    g.position.set(c.x, 0, c.z);
    g.rotation.y = c.heading;
    const feet = session.world.colossus.feet;

    // Footfalls: a foot of the simulation that was in the air and stands now.
    feet.forEach((f, i) => {
      if (scratch.air[i] && !f.air) {
        const ring = dust.rings[dust.next];
        dust.next = (dust.next + 1) % dust.rings.length;
        if (ring) {
          ring.age = 0;
          ring.mesh.position.set(f.x, 0.06, f.z);
          ring.mesh.visible = true;
        }
        const near = Math.hypot(f.x - view.wayfarer.x, f.z - view.wayfarer.z);
        const amp = M.shake.amp * Math.max(0, 1 - near / M.shake.range);
        if (!still && amp > 0 && shakes()) scratch.shake = { age: 0, amp: Math.max(amp, scratch.shake.amp) };
      }
      scratch.air[i] = f.air;
    });
    for (const ring of dust.rings) {
      if (!ring.mesh.visible) continue;
      ring.age += dt;
      const k = ring.age / M.dust.seconds;
      if (k >= 1) {
        ring.mesh.visible = false;
        continue;
      }
      const out = 1 - (1 - k) ** 3;
      ring.mesh.scale.setScalar(M.dust.from + (M.dust.to - M.dust.from) * out);
      ring.material.opacity = M.dust.opacity * (1 - k) ** 2;
    }

    // The light shake, after the camera has taken its place this frame.
    const shake = scratch.shake;
    if (shake.age < M.shake.seconds) {
      shake.age += dt;
      const fade = Math.max(0, 1 - shake.age / M.shake.seconds);
      const wave = Math.sin(2 * Math.PI * M.shake.hz * shake.age);
      camera.position.y += shake.amp * fade * fade * wave;
      camera.position.x +=
        shake.amp * 0.4 * fade * fade * Math.cos(2 * Math.PI * M.shake.hz * 0.7 * shake.age);
      if (shake.age >= M.shake.seconds) shake.amp = 0;
    }

    // A moment: the latest support wind-up or stagger replaces the one under way.
    for (const e of session.events) {
      const next = momentFrom(e, session.world);
      if (next) scratch.moment = next;
    }
    // At the siege (card M3.C3): a slam whose blow lands on each strike at the rocks.
    const sieged = siegeMoment(session.world, scratch.moment, session.now);
    if (sieged) scratch.moment = sieged;
    // The lift: from the fall it pays for to the step the Wayfarer is on its back, the core flares.
    const o = session.world.objective;
    if (o.liftAt >= 0 && scratch.lifting !== o.fellAt) {
      scratch.lifting = o.fellAt;
      scratch.moment = { clip: 'pulse', start: o.fellAt, rate: 1 / LIFT_STEPS, arms: false, subject: -1 };
    }

    const r = rig.current;
    if (!r) return;
    const mo = scratch.moment;
    const phase = mo ? momentPhase(mo, session.now) : 1;
    const held = mo ? momentWeight(phase) : 0;
    const move = mo ? r.moves.get(mo.clip) : undefined;
    if (scratch.playing && scratch.playing !== move) {
      scratch.playing.stop();
      scratch.playing = null;
    }
    if (move && phase < 1) {
      if (scratch.playing !== move) {
        move.reset().play();
        move.setEffectiveTimeScale(0);
        scratch.playing = move;
      }
      move.time = phase * move.getClip().duration;
      move.setEffectiveWeight(held);
    } else if (mo && phase >= 1) {
      scratch.playing?.stop();
      scratch.playing = null;
      scratch.moment = null;
    }
    const pace = Math.min(1, Math.max(0, c.speed / def.walkSpeed));
    if (r.walk) {
      const step = c.distance / gait.stride + 0.5 / gait.count;
      r.walk.time = (((step % 1) + 1) % 1) * r.walk.getClip().duration;
      r.walk.setEffectiveWeight(pace * (1 - held));
    }
    r.idle?.setEffectiveWeight((r.walk ? 1 - pace : 1) * (1 - held));
    r.idle?.setEffectiveTimeScale(1 / M.idlePeriod);
    r.mixer.update(dt);

    // Each limb aimed at its foot, in the body's frame (after the clips, which only sway the body).
    feet.forEach((f, i) => {
      const limb = r.limbs[i];
      if (!limb) return;
      const swing = f.air ? (swingAt(gait, i, c.distance) ?? 0) : null;
      const at = footAt(f, swing, limb.lift, scratch.foot);
      toBody(at.x, at.z, c, scratch.local);
      scratch.target.x = scratch.local.x;
      scratch.target.y = at.y;
      scratch.target.z = scratch.local.z;
      const aim = aimLimb(limb.pivot, limb.foot, scratch.target, scratch.aim);
      // An arm clip under way (the slam's fists, the sweep's arm) takes the arm off its foot by its weight.
      const lifted = mo?.arms && held > 0 && limb.node.name.startsWith('fore');
      if (lifted) {
        scratch.clipQ.copy(limb.node.quaternion);
        scratch.clipP.copy(limb.node.position);
      }
      limb.node.position.set(aim.position.x, aim.position.y, aim.position.z);
      limb.node.quaternion.set(aim.quaternion.x, aim.quaternion.y, aim.quaternion.z, aim.quaternion.w);
      if (lifted) {
        limb.node.quaternion.slerp(scratch.clipQ, held);
        limb.node.position.lerp(scratch.clipP, held);
      }
    });

    // Parts on the line from the camera to the Wayfarer fade, and to a boss or the siege's rocks (sight.ts).
    g.updateMatrixWorld();
    const beyond = sightsBeyond(session.world, scratch.beyond);
    const k = 1 - Math.exp(-M.fade.rate * frameDt);
    for (const part of r.parts) {
      const eye = part.node.worldToLocal(scratch.eye.copy(camera.position));
      scratch.sight.set(view.wayfarer.x, M.sightHeight, view.wayfarer.z);
      let hides = segmentHitsBox(
        eye,
        part.node.worldToLocal(scratch.to.copy(scratch.sight)),
        part.box.min,
        part.box.max,
      );
      for (let b = 0; b < beyond && !hides; b++) {
        const at = scratch.beyond[b];
        if (!at) continue;
        const to = part.node.worldToLocal(scratch.to.set(at.x, at.y, at.z));
        hides = segmentHitsBox(eye, to, part.box.min, part.box.max);
      }
      const want = hides ? M.fade.opacity : 1;
      const was = part.opacity;
      part.opacity += (want - part.opacity) * k;
      if (Math.abs(part.opacity - want) < 0.01) part.opacity = want;
      if (part.opacity === was) continue;
      const clear = part.opacity < 1;
      for (const m of part.materials) {
        if (m.transparent !== clear) {
          m.transparent = clear;
          m.depthWrite = !clear;
          m.needsUpdate = true;
        }
        m.opacity = part.opacity;
      }
    }
  });

  return (
    <>
      <group ref={holder} name="colossus" />
      <primitive object={dust.group} />
      <Structures session={session} root={body} />
      <Pulse session={session} />
    </>
  );
}
