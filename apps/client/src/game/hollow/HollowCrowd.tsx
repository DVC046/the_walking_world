// The Hollow on screen (card M1.C1, docs/systems/effects.md): every kind of the map's encounter by
// instances, one draw per part of its model (bake.ts), read from the Hollow's table each frame by reference. Each
// body plays the clip its state calls for (pose.ts): moving, winding up over exactly its warning, striking, hurt.
// A hit flashes the body white; a warning tints it violet as it winds up (the tell); a scream's haste warms it
// (screamer.ts); the shove is the simulation's.
// A body that falls stays a moment where it fell, crumbling (`die`), then sinks into the ash (the ash and the wisp
// are the effects'). A guard roused (card M2.C3) lights its eyes and growls (growl.ts, the audio's hook); a leap
// crouches over its warning and flies over the last steps (pose.ts). Nothing is allocated per frame: the columns, the
// fallen and the matrices are made once.
import { useFrame } from '@react-three/fiber';
import type { HollowTable } from '@ww/game-core';
import { useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { materials } from '../../rendering/materials/library';
import type { Session } from '../session';
import { STEP } from '../session';
import { type BakedKind, bakeKind, FRAMES } from './bake';
import { cueGrowls, resetGrowls } from './growl';
import {
  createPose,
  DIE_STEPS,
  fallenPose,
  frameAt,
  hollowPose,
  IDLE_RATE,
  type KindClips,
  kindClips,
  rousedGlow,
  STRIDE_RADII,
} from './pose';
import { HASTE_TINT, hasteGlow } from './screamer';

/** Fallen bodies shown at once per kind (more fall: the oldest goes first). */
const FALLEN = 24;
/** The tell's tint at its height, and a hit's flash: multipliers of the body's colour. */
const TELL = [1.35, 0.75, 2.1] as const;
const FLASH = 4;
/** A roused guard's eyes at their brightest: a multiplier of the eyes' colour over the body's tint. */
const EYES = 3.2;
/** How far a fallen body sinks into the ash (m), squashing as it goes. */
const SINK = 0.5;

interface Batch {
  readonly baked: BakedKind;
  readonly clips: KindClips;
  readonly meshes: THREE.InstancedMesh[];
}

/** The fallen of one kind: a ring of `FALLEN` slots. */
interface Fallen {
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly facing: Float32Array;
  /** The step it fell; −∞ for an empty slot. */
  readonly at: Float64Array;
  next: number;
}

function fallenOf(): Fallen {
  return {
    x: new Float32Array(FALLEN),
    z: new Float32Array(FALLEN),
    facing: new Float32Array(FALLEN),
    at: new Float64Array(FALLEN).fill(Number.NEGATIVE_INFINITY),
    next: 0,
  };
}

const root = new THREE.Matrix4();
const part = new THREE.Matrix4();
const placed = new THREE.Matrix4();
const squash = new THREE.Matrix4();
const tint = new THREE.Color();
const eyeTint = new THREE.Color();
const pose = createPose();
const shown = { phase: 0, sunk: 0 };

export function HollowCrowd({ session }: { session: Session }) {
  const group = useRef<THREE.Group>(null);
  const batches = useRef<(Batch | null)[]>([]);
  const table: HollowTable = session.world.hollow.table;
  const cap = table.capacity;
  const state = useRef({
    hurtAt: new Float64Array(cap).fill(Number.NEGATIVE_INFINITY),
    cycle: new Float32Array(cap),
    serial: new Int32Array(cap).fill(-1),
    attackOf: new Int32Array(cap).fill(-1),
    fallen: table.defs.map(fallenOf),
  });

  useEffect(() => {
    let live = true;
    resetGrowls();
    const made: THREE.InstancedMesh[] = [];
    const library = materials();
    batches.current = table.defs.map(() => null);
    table.defs.forEach((def, k) => {
      bakeKind(def.asset)
        .then((baked) => {
          if (!live || !group.current) return;
          const meshes = baked.parts.map((p) => {
            const mesh = new THREE.InstancedMesh(p.geometry, library.get(p.slot), cap + FALLEN);
            mesh.name = `${def.asset}/${p.slot}`;
            mesh.setColorAt(0, tint.setRGB(1, 1, 1));
            mesh.count = 0;
            mesh.frustumCulled = false;
            mesh.castShadow = p.shadow;
            group.current?.add(mesh);
            made.push(mesh);
            return mesh;
          });
          batches.current[k] = { baked, clips: kindClips(def, baked.clips), meshes };
        })
        .catch((e) => console.error(`the Hollow ${def.asset} could not be loaded`, e));
    });
    return () => {
      live = false;
      // The geometries and materials are the caches'; the instance buffers are the batches' own.
      for (const mesh of made) {
        mesh.removeFromParent();
        mesh.dispose();
      }
      batches.current = [];
    };
  }, [table, cap]);

  useFrame((_, dt) => {
    const s = state.current;
    const now = session.now;
    const back = (1 - session.alpha) * STEP;
    const t = table;

    // This frame's hits and falls, and the growls of the guards roused.
    cueGrowls(session.events);
    for (const e of session.events) {
      const i = e.subject ?? -1;
      if (e.type === 'hit' && i >= 0 && i < cap) s.hurtAt[i] = e.step;
      else if (e.type === 'hollow_died' && i >= 0 && i < cap) {
        let k = -1;
        for (let d = 0; d < t.defs.length; d++) if (t.defs[d]?.id === e.ref) k = d;
        const f = s.fallen[k];
        if (!f) continue;
        f.x[f.next] = e.x;
        f.z[f.next] = e.z;
        f.facing[f.next] = t.facing[i] ?? 0;
        f.at[f.next] = e.step;
        f.next = (f.next + 1) % FALLEN;
      }
    }
    // Each body's attack under way: the latest it owns.
    s.attackOf.fill(-1);
    const attacks = session.world.attacks;
    for (let a = 0; a < attacks.length; a++) {
      const owner = attacks[a]?.owner ?? -1;
      if (owner >= 0 && owner < cap) s.attackOf[owner] = a;
    }
    const step = session.paused ? 0 : Math.min(dt, 0.1);

    const all = batches.current;
    for (let k = 0; k < all.length; k++) {
      const batch = all[k];
      if (!batch) continue;
      const { meshes, baked, clips } = batch;
      let n = 0;
      for (let i = 0; i < t.count; i++) {
        if (t.used[i] !== 1 || t.kind[i] !== k) continue;
        if (s.serial[i] !== t.serial[i]) {
          s.serial[i] = t.serial[i] ?? -1;
          s.hurtAt[i] = Number.NEGATIVE_INFINITY;
          s.cycle[i] = (t.serial[i] ?? 0) * 0.37;
        }
        const vx = (t.vx[i] ?? 0) + ((t.knockSteps[i] ?? 0) > 0 ? (t.kx[i] ?? 0) : 0);
        const vz = (t.vz[i] ?? 0) + ((t.knockSteps[i] ?? 0) > 0 ? (t.kz[i] ?? 0) : 0);
        const speed = Math.hypot(t.vx[i] ?? 0, t.vz[i] ?? 0);
        s.cycle[i] =
          (s.cycle[i] ?? 0) + step * Math.max(IDLE_RATE, speed / (STRIDE_RADII * (t.radius[i] ?? 0.5)));
        const a = s.attackOf[i] ?? -1;
        hollowPose(clips, a >= 0 ? attacks[a] : undefined, now, s.hurtAt[i] ?? 0, s.cycle[i] ?? 0, pose);
        root
          .makeRotationY(t.facing[i] ?? 0)
          .setPosition((t.x[i] ?? 0) - vx * back, 0, (t.z[i] ?? 0) - vz * back);
        if (pose.flash > 0) {
          const f = 1 + (FLASH - 1) * pose.flash;
          tint.setRGB(f, f, f);
        } else if (pose.tell > 0) {
          const p = pose.tell * (0.75 + 0.25 * Math.sin(now * 0.5));
          tint.setRGB(1 + (TELL[0] - 1) * p, 1 + (TELL[1] - 1) * p, 1 + (TELL[2] - 1) * p);
        } else {
          // A scream's haste (card M3.C3): the body burns warm while it runs.
          const h = hasteGlow(t, i, now);
          tint.setRGB(1 + (HASTE_TINT[0] - 1) * h, 1 + (HASTE_TINT[1] - 1) * h, 1 + (HASTE_TINT[2] - 1) * h);
        }
        const eyes = 1 + (EYES - 1) * rousedGlow(now, t.rousedAt[i] ?? -1);
        eyeTint.copy(tint).multiplyScalar(eyes);
        draw(meshes, baked, pose.clip, frameAt(pose.phase, FRAMES, pose.clip === clips.move), n++, eyeTint);
      }
      const f = s.fallen[k];
      if (f && clips.die >= 0)
        for (let j = 0; j < FALLEN; j++) {
          if (!fallenPose(now - (f.at[j] ?? Number.NEGATIVE_INFINITY), shown)) continue;
          const y = -SINK * shown.sunk;
          root.makeRotationY(f.facing[j] ?? 0).setPosition(f.x[j] ?? 0, y, f.z[j] ?? 0);
          if (shown.sunk > 0) root.multiply(squash.makeScale(1, 1 - 0.6 * shown.sunk, 1));
          // The ash dims it as it crumbles.
          const d = 1 - 0.5 * Math.min(1, (now - (f.at[j] ?? 0)) / DIE_STEPS);
          tint.setRGB(d, d, d);
          draw(meshes, baked, clips.die, frameAt(shown.phase, FRAMES, false), n++, tint);
        }
      for (const mesh of meshes) {
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  });

  return <group ref={group} name="hollow" />;
}

/** Writes instance `n` of every part: `root` times the part at `clip`'s key `frame`, in `tint` (the eyes in `eyes`). */
function draw(
  meshes: THREE.InstancedMesh[],
  baked: BakedKind,
  clip: number,
  frame: number,
  n: number,
  eyes: THREE.Color,
): void {
  for (let p = 0; p < meshes.length; p++) {
    const mesh = meshes[p] as THREE.InstancedMesh;
    if (n >= mesh.instanceMatrix.count) return;
    const keys = baked.parts[p]?.keys[Math.max(0, clip)];
    if (keys) part.fromArray(keys, frame * 16);
    else part.identity();
    mesh.setMatrixAt(n, placed.multiplyMatrices(root, part));
    mesh.setColorAt(n, baked.parts[p]?.slot === 'glow_eye' ? eyes : tint);
  }
}
