// What the colossus has grown, on the walking body (card M4.C6, docs/systems/effects.md#growth): the attachments of the
// upgrades held on their sockets, as the sanctuary wears them (rendering/rest/RestCanvas.tsx); a turret turns its head
// to the body its last shot flies at, plays `fire` and flashes on its socket at each `structure_fired`, and dims while
// a broken zone silences it (`structuresStopped`); each shot in flight (`world.structures.shots`) a teal bolt from its
// socket to its body (rendering/effects/shots.ts). It only reads the world; the bolts and flashes are two batches made
// once, visible at none.
import { useFrame } from '@react-three/fiber';
import { structuresStopped } from '@ww/game-core';
import { STEPS_PER_SECOND } from '@ww/shared/schemas';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { drawn } from '../../rendering/effects/feed';
import { type BoltIn, type BoltOut, boltAt, FLASH_STEPS, fade, wornOf } from '../../rendering/effects/shots';
import { actorModel } from '../../rendering/map/models';
import { SCENE } from '../../rendering/palette';
import type { Session } from '../session';
import { disposePieces, makePiece, put, show } from '../skills/pieces';

/** A turret standing: its model's moving nodes, its `fire`, its own materials (to dim it alone). */
interface Turret {
  root: THREE.Object3D;
  head?: THREE.Object3D;
  crystal?: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  fire?: THREE.AnimationAction;
  lit: {
    material: THREE.Material & { color?: THREE.Color; emissive?: THREE.Color };
    color?: THREE.Color;
    emissive?: THREE.Color;
  }[];
  yaw: number;
  dim: number;
  /** The step of its last shot's flash (−1: none yet). */
  flashAt: number;
}

/** Dimmed: its colours times this, its glow times `GLOW_DIM`; reached at this rate (1/s). */
const DIM = 0.4;
const GLOW_DIM = 0.15;
const DIM_RATE = 4;
/** How fast a head turns to its body (1/s), and where a bolt leaves when its turret is not drawn (m over the centre). */
const TURN_RATE = 9;
const NO_SOCKET_Y = 5;
/** Bolts and flashes drawn at once. */
const BOLTS = 8;
const FLASHES = 4;

const core = new THREE.Color(SCENE.core).lerp(new THREE.Color(0xffffff), 0.35);
const teal = new THREE.Color(SCENE.energy);
const up = new THREE.Vector3(0, 1, 0);
const along = new THREE.Vector3(0, 0, 1);
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const d = new THREE.Vector3();
const local = new THREE.Vector3();

function turretOf(root: THREE.Object3D, clips: THREE.AnimationClip[]): Turret {
  const mixer = new THREE.AnimationMixer(root);
  const clip = clips.find((c) => c.name === 'fire');
  const fire = clip ? mixer.clipAction(clip) : undefined;
  fire?.setLoop(THREE.LoopOnce, 1);
  const lit: Turret['lit'] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const own = (mesh.material as THREE.Material).clone() as Turret['lit'][number]['material'];
    mesh.material = own;
    lit.push({ material: own, color: own.color?.clone(), emissive: own.emissive?.clone() });
  });
  return {
    root,
    head: root.getObjectByName('head'),
    crystal: root.getObjectByName('crystal'),
    mixer,
    fire,
    lit,
    yaw: 0,
    dim: 0,
    flashAt: -1,
  };
}

/** The shortest turn from `a` to `b`, in radians. */
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function Structures({ session, root }: { session: Session; root: THREE.Object3D | null }) {
  const { world } = session;
  const worn = useMemo(() => wornOf(world), [world]);
  const turrets = useRef<(Turret | undefined)[]>([]);
  const pieces = useMemo(
    () => ({
      bolt: makePiece('turret-bolts', new THREE.OctahedronGeometry(0.5, 0), BOLTS, { glow: true }),
      halo: makePiece('turret-halos', new THREE.IcosahedronGeometry(0.5, 2), BOLTS + FLASHES, {
        glow: true,
        look: 'orb',
        opacity: 0.55,
      }),
    }),
    [],
  );
  useEffect(() => () => disposePieces([pieces.bolt, pieces.halo]), [pieces]);
  const scratch = useMemo(
    () => ({
      in: {} as BoltIn,
      out: { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, k: 0 } as BoltOut,
      at: new THREE.Vector3(),
    }),
    [],
  );

  // The attachments on their sockets, each a dressed copy riding its socket's node.
  useEffect(() => {
    if (!root) return;
    let live = true;
    const added: THREE.Object3D[] = [];
    const made: (Turret | undefined)[] = [];
    const one = async (w: (typeof worn)[number]) => {
      const node = root.getObjectByName(w.socket);
      if (!node || !w.asset) return;
      const model = await actorModel(w.asset);
      if (!live) return;
      node.add(model.root);
      added.push(model.root);
      if (w.structure >= 0) made[w.structure] = turretOf(model.root, model.clips);
    };
    Promise.all(worn.map((w) => one(w).catch(() => undefined))).then(() => {
      if (!live) return;
      turrets.current = made;
      drawn.worn = added.length;
    });
    return () => {
      live = false;
      for (const t of made) {
        if (!t) continue;
        t.mixer.stopAllAction();
        t.mixer.uncacheRoot(t.root);
        for (const l of t.lit) l.material.dispose();
      }
      for (const part of added) part.removeFromParent();
      turrets.current = [];
      drawn.worn = 0;
    };
  }, [root, worn]);

  useFrame((_, frameDt) => {
    const dt = session.paused ? 0 : Math.min(frameDt, 0.1);
    const st = world.structures;
    const now = session.now;
    const list = turrets.current;
    for (const e of session.events) {
      if (e.type !== 'structure_fired') continue;
      const t = list[e.subject ?? -1];
      if (!t) continue;
      t.flashAt = e.step;
      t.fire?.reset().play();
    }
    const silenced = st.list.length > 0 && structuresStopped(world);
    const table = world.hollow.table;
    let dimmed = 0;
    let standing = 0;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (!t) continue;
      standing++;
      // The body its last shot flies at; else it looks ahead.
      let want = 0;
      for (let k = st.shots.length - 1; k >= 0; k--) {
        const shot = st.shots[k];
        if (shot?.from !== i) continue;
        local.set(table.x[shot.target] ?? 0, 0, table.z[shot.target] ?? 0);
        t.root.worldToLocal(local);
        want = Math.atan2(local.x, local.z);
        break;
      }
      t.yaw += turnTo(t.yaw, want) * (1 - Math.exp(-TURN_RATE * dt));
      t.mixer.update(dt);
      q.setFromAxisAngle(up, t.yaw);
      t.head?.quaternion.copy(q);
      t.crystal?.quaternion.copy(q);
      // Dim while silenced.
      const goal = silenced ? 1 : 0;
      const was = t.dim;
      t.dim += (goal - t.dim) * (1 - Math.exp(-DIM_RATE * frameDt));
      if (Math.abs(goal - t.dim) < 0.01) t.dim = goal;
      if (t.dim > 0.5) dimmed++;
      if (t.dim !== was)
        for (const l of t.lit) {
          if (l.color) l.material.color?.copy(l.color).multiplyScalar(1 - (1 - DIM) * t.dim);
          if (l.emissive) l.material.emissive?.copy(l.emissive).multiplyScalar(1 - (1 - GLOW_DIM) * t.dim);
        }
      // Its flash on the socket.
      const k = fade(now, t.flashAt, FLASH_STEPS);
      if (k > 0) {
        (t.crystal ?? t.root).getWorldPosition(scratch.at);
        const r = 0.35 + 0.9 * (1 - k);
        put(pieces.halo, m.compose(scratch.at, q.identity(), s.setScalar(r)), core, k);
      }
    }
    const flashes = pieces.halo.n;

    // The bolts in flight, from their sockets to their bodies.
    const c = session.view().colossus;
    const b = scratch.in;
    for (const shot of st.shots) {
      const def = st.list[shot.from]?.def;
      if (!def) continue;
      const t = list[shot.from];
      if (t) (t.crystal ?? t.root).getWorldPosition(scratch.at);
      else scratch.at.set(c.x, NO_SOCKET_Y, c.z);
      b.sx = scratch.at.x;
      b.sy = scratch.at.y;
      b.sz = scratch.at.z;
      b.cx = c.x;
      b.cz = c.z;
      b.x = shot.x;
      b.z = shot.z;
      b.tx = table.x[shot.target] ?? shot.x;
      b.tz = table.z[shot.target] ?? shot.z;
      b.tr = table.radius[shot.target] ?? 0;
      b.by = def.action.speed / STEPS_PER_SECOND;
      b.flown = now - shot.firedAt;
      b.ahead = now - (world.step - 1);
      const o = boltAt(b, scratch.out);
      p.set(o.x, o.y, o.z);
      q.setFromUnitVectors(along, d.set(o.dx, o.dy, o.dz));
      put(pieces.bolt, m.compose(p, q, s.set(0.2, 0.2, 1.1)), core);
      put(pieces.halo, m.compose(p, q, s.set(0.45, 0.45, 1.3)), teal, 0.4);
    }
    drawn.bolts = show(pieces.bolt);
    drawn.flashes = flashes;
    show(pieces.halo);
    drawn.turrets = standing;
    drawn.dimmed = dimmed;
  });

  return (
    <>
      <primitive object={pieces.bolt.mesh} />
      <primitive object={pieces.halo.mesh} />
    </>
  );
}
