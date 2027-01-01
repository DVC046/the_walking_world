// What lies on the ground and what the Wayfarer carries (card M2.C3, docs/systems/sites-screen.md): every pickup by
// instances of its resource's model, its `spin` looped (each at its own phase), lifted and trailing motes while it
// drifts to the Wayfarer; the relic carried held before the Wayfarer's chest (its `chest` socket). Reads the session's
// world by reference; never writes it. One batch per part of each resource's model, made once.
import { useFrame, useThree } from '@react-three/fiber';
import type { PickupsState } from '@ww/game-core';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { drawn } from '../../rendering/effects/feed';
import { materials } from '../../rendering/materials/library';
import { SCENE } from '../../rendering/palette';
import { showInstances } from '../../rendering/perf/instances';
import { type BakedKind, bakeKind, FRAMES } from '../hollow/bake';
import { frameAt } from '../hollow/pose';
import type { Session } from '../session';
import { disposePieces, makePiece, put, show } from '../skills/pieces';

/** Pickups drawn at once per resource (more lie: the newest wait). */
const LYING = 96;
/** The spin's period (s), lying and in hand. */
const SPIN = 2.2;
const HELD_SPIN = 4;
/** A drifting pickup flies this high (m); its motes trail this far behind it, one each this far apart. */
const FLY = 0.45;
const MOTES = 3;
const MOTE_GAP = 0.22;
const MOTE_R = 0.06;
/** The relic in hand: lowered from the chest socket and held this far before it (m). */
const HELD_DOWN = 0.32;
const HELD_FORWARD = 0.12;
/** The Wayfarer's socket the relic is held at (docs/game/compendium/wayfarer.md). */
const HELD_SOCKET = 'chest';

interface Batch {
  readonly baked: BakedKind;
  readonly spin: number;
  readonly meshes: THREE.InstancedMesh[];
}

const root = new THREE.Matrix4();
const part = new THREE.Matrix4();
const placed = new THREE.Matrix4();
const white = new THREE.Color(1, 1, 1);
const gold = new THREE.Color(SCENE.gold);
const cyan = new THREE.Color(SCENE.discovery);
const chest = new THREE.Vector3();
const mote = new THREE.Matrix4();

export function Pickups({ session }: { session: Session }) {
  const group = useRef<THREE.Group>(null);
  const scene = useThree((s) => s.scene);
  const state: PickupsState = session.world.pickups;
  const batches = useRef<(Batch | null)[]>([]);
  const socket = useRef<THREE.Object3D | null>(null);
  /** Instances this frame, by resource. */
  const counts = useMemo(() => new Int32Array(state.resources.length), [state]);
  const motes = useMemo(
    () =>
      makePiece('pickups/motes', new THREE.IcosahedronGeometry(1, 1), LYING * MOTES, {
        glow: true,
        look: 'orb',
      }),
    [],
  );

  useEffect(() => {
    group.current?.add(motes.mesh);
    return () => disposePieces([motes]);
  }, [motes]);

  useEffect(() => {
    let live = true;
    const made: THREE.InstancedMesh[] = [];
    const library = materials();
    batches.current = state.resources.map(() => null);
    state.resources.forEach((res, k) => {
      bakeKind(res.asset)
        .then((baked) => {
          if (!live || !group.current) return;
          const meshes = baked.parts.map((p) => {
            // An imported rework (ashstone) draws on its texture (card M5.C10).
            const mesh = new THREE.InstancedMesh(p.geometry, library.textured(p.slot, p.map), LYING + 1);
            mesh.name = `${res.asset}/${p.slot}`;
            mesh.count = 0;
            mesh.frustumCulled = false;
            mesh.castShadow = p.shadow;
            group.current?.add(mesh);
            made.push(mesh);
            return mesh;
          });
          batches.current[k] = { baked, spin: Math.max(0, baked.clips.indexOf('spin')), meshes };
        })
        .catch((e) => console.error(`the pickup ${res.asset} could not be loaded`, e));
    });
    return () => {
      live = false;
      for (const mesh of made) {
        mesh.removeFromParent();
        mesh.dispose();
      }
      batches.current = [];
    };
  }, [state]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const w = session.view().wayfarer;
    const all = batches.current;
    counts.fill(0);
    let lying = 0;

    for (let i = 0; i < state.lying.length; i++) {
      const p = state.lying[i];
      if (!p) continue;
      const batch = all[p.res];
      const n = counts[p.res] ?? 0;
      if (!batch || n >= LYING) continue;
      const res = state.resources[p.res];
      // Each its own phase, by where it lies (no state of its own to keep).
      const phase = t / SPIN + ((p.x * 7.1 + p.z * 3.7) % 1);
      const y = p.drifting ? FLY : 0;
      root.makeRotationY(0).setPosition(p.x, y, p.z);
      drawBatch(batch, frameAt(phase, FRAMES, true), n, white);
      counts[p.res] = n + 1;
      lying++;
      if (p.drifting) {
        // Motes trailing behind it, away from the Wayfarer.
        const dx = p.x - w.x;
        const dz = p.z - w.z;
        const d = Math.hypot(dx, dz) || 1;
        const colour = res?.kind === 'fragment' ? cyan : gold;
        for (let j = 1; j <= MOTES; j++) {
          const r = MOTE_R * (1 - j / (MOTES + 1));
          mote
            .makeScale(r, r, r)
            .setPosition(p.x + (dx / d) * j * MOTE_GAP, y + 0.15, p.z + (dz / d) * j * MOTE_GAP);
          put(motes, mote, colour, 1 - j / (MOTES + 1));
        }
      }
    }

    // The relic carried, before the Wayfarer's chest.
    let held = 0;
    const carrying = state.carrying;
    const batch = carrying >= 0 ? all[carrying] : undefined;
    if (batch) {
      if (!socket.current?.parent)
        socket.current = scene.getObjectByName('wayfarer')?.getObjectByName(HELD_SOCKET) ?? null;
      const at = socket.current;
      if (at) at.getWorldPosition(chest);
      else chest.set(w.x, 1.2, w.z);
      root
        .makeRotationY(w.facing)
        .setPosition(
          chest.x + Math.sin(w.facing) * HELD_FORWARD,
          chest.y - HELD_DOWN,
          chest.z + Math.cos(w.facing) * HELD_FORWARD,
        );
      const n = counts[carrying] ?? 0;
      drawBatch(batch, frameAt(t / HELD_SPIN, FRAMES, true), n, white);
      counts[carrying] = n + 1;
      held = 1;
    }

    for (let k = 0; k < all.length; k++) {
      const b = all[k];
      if (!b) continue;
      for (const mesh of b.meshes) {
        showInstances(mesh, counts[k] ?? 0);
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
    show(motes);
    drawn.pickups = lying;
    drawn.relic = held;
  });

  return <group ref={group} name="pickups" />;
}

/** Writes instance `n` of every part of a pickup's model: `root` times the part at its spin's key `frame`. */
function drawBatch(batch: Batch, frame: number, n: number, tint: THREE.Color): void {
  const { meshes, baked, spin } = batch;
  for (let p = 0; p < meshes.length; p++) {
    const mesh = meshes[p] as THREE.InstancedMesh;
    const keys = baked.parts[p]?.keys[spin];
    if (keys) part.fromArray(keys, frame * 16);
    else part.identity();
    mesh.setMatrixAt(n, placed.multiplyMatrices(root, part));
    mesh.setColorAt(n, tint);
  }
}
