// The Hollow on screen (card M1.C1, docs/systems/effects.md): every kind of the map's encounter by
// instances, one draw per material slot of its model (bake.ts, crowd.ts: card M3.C5), read from the Hollow's table
// each frame by reference. Each
// body plays the clip its state calls for (pose.ts): moving, winding up over exactly its warning, striking, hurt.
// A hit flashes the body pale violet; a warning tints it violet as it winds up (the tell); a scream's haste warms it
// (screamer.ts); the shove is the simulation's.
// A body that falls stays a moment where it fell, crumbling (`die`), then sinks into the ash (the ash and the wisp
// are the effects'). A guard roused (card M2.C3) lights its eyes and growls (growl.ts, the audio's hook); a leap
// crouches over its warning and flies over the last steps (pose.ts). A boss is left to its own actor (game/boss/,
// card M3.C2). Nothing is allocated per frame: the columns, the fallen and the matrices are made once.
import { useFrame } from '@react-three/fiber';
import type { HollowTable } from '@ww/game-core';
import { useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { asSilhouette, silhouetteMaterial } from '../../rendering/camera/silhouette';
import { drawn as effects } from '../../rendering/effects/feed';
import { kitMaterial, materials } from '../../rendering/materials/library';
import { SCENE } from '../../rendering/palette';
import { showInstances } from '../../rendering/perf/instances';
import type { Session } from '../session';
import { STEP } from '../session';
import { bakeKind, FRAMES } from './bake';
import { type CrowdBuffers, crowdBuffers, crowdMaterial, keyRow, mergedKind, placeBody } from './crowd';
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

/** A kind slighter than this (m) is drawn this much larger than it is. */
const SMALL = 0.6;
const GROWN = 1.22;
/** Fallen bodies shown at once per kind (more fall: the oldest goes first). */
const FALLEN = 24;
/** The tell's tint at its height, and a hit's flash: multipliers of the body's colour. */
const TELL = [1.35, 0.75, 2.1] as const;
const FLASH = [4.2, 3.4, 6] as const;
/** The solid slots' material, the base of every kind's copy (crowd.ts). */
let hollowKit: THREE.MeshStandardNodeMaterial | undefined;
const texturedKits = new WeakMap<THREE.Texture, THREE.MeshStandardNodeMaterial>();
/** The crowd's kit on an imported rework's texture, made once a texture. */
function texturedKit(map: THREE.Texture): THREE.MeshStandardNodeMaterial {
  const made = texturedKits.get(map) ?? kitMaterial('hollow_kit', false, map);
  texturedKits.set(map, made);
  return made;
}
/** A roused guard's eyes at their brightest: a multiplier of the eyes' colour over the body's tint. */
const EYES = 3.2;
/** How far a fallen body sinks into the ash (m), squashing as it goes. */
const SINK = 0.5;

interface Batch {
  readonly clips: KindClips;
  /** One a slot; `eyes` marks the eyes' slot (tinted on its own). */
  readonly meshes: readonly { readonly mesh: THREE.InstancedMesh; readonly eyes: boolean }[];
  readonly buffers: CrowdBuffers;
  /** Bodies the buffers hold. */
  readonly size: number;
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
    const own: THREE.Material[] = [];
    const library = materials();
    batches.current = table.defs.map(() => null);
    table.defs.forEach((def, k) => {
      // A boss is its own actor (game/boss/BossActor.tsx, card M3.C2): its weak points light alone, it burrows.
      if (def.rank === 'boss') return;
      bakeKind(def.asset)
        .then((baked) => {
          if (!live || !group.current) return;
          const kind = mergedKind(baked);
          const size = cap + FALLEN;
          const buffers = crowdBuffers(size);
          const meshes = kind.slots.flatMap((s) => {
            hollowKit ??= kitMaterial('hollow_kit');
            // An imported rework: its texture (card M5.C10); the copy below is the batch's own either way.
            const base =
              s.slot !== 'solid' ? library.textured(s.slot, s.map) : s.map ? texturedKit(s.map) : hollowKit;
            const material = crowdMaterial(base, kind.keys, buffers, def.radius < SMALL ? GROWN : 1);
            const mesh = new THREE.InstancedMesh(s.geometry, material, size);
            mesh.name = `${def.asset}/${s.slot}`;
            mesh.setColorAt(0, tint.setRGB(1, 1, 1));
            mesh.count = 0;
            mesh.frustumCulled = false;
            mesh.castShadow = s.shadow;
            group.current?.add(mesh);
            made.push(mesh);
            own.push(material);
            if (s.slot !== 'solid') return [{ mesh, eyes: s.slot === 'glow_eye' }];
            // Its shape where something hides it, posed by the same buffers (camera/silhouette.ts).
            const flat = silhouetteMaterial(SCENE.hollow, 0.3, material.positionNode, true);
            const shape = asSilhouette(new THREE.InstancedMesh(s.geometry, flat, size));
            shape.name = `${def.asset}/silhouette`;
            shape.count = 0;
            group.current?.add(shape);
            made.push(shape);
            own.push(flat);
            return [
              { mesh, eyes: false },
              { mesh: shape, eyes: false },
            ];
          });
          batches.current[k] = { clips: kindClips(def, baked.clips), meshes, buffers, size };
        })
        .catch((e) => console.error(`the Hollow ${def.asset} could not be loaded`, e));
    });
    return () => {
      live = false;
      // The geometries are the caches'; the instance buffers and the material copies are the batches' own.
      for (const mesh of made) {
        mesh.removeFromParent();
        mesh.dispose();
      }
      for (const material of own) material.dispose();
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
    let runs = 0;
    for (let k = 0; k < all.length; k++) {
      const batch = all[k];
      if (!batch) continue;
      const { clips } = batch;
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
        if (pose.running) runs++;
        if (pose.flash > 0) {
          const f = pose.flash;
          tint.setRGB(1 + (FLASH[0] - 1) * f, 1 + (FLASH[1] - 1) * f, 1 + (FLASH[2] - 1) * f);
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
        const row = keyRow(pose.clip, frameAt(pose.phase, FRAMES, pose.clip === clips.move));
        const x = (t.x[i] ?? 0) - vx * back;
        const z = (t.z[i] ?? 0) - vz * back;
        draw(batch, n++, x, 0, z, t.facing[i] ?? 0, 1, row, eyeTint);
      }
      const f = s.fallen[k];
      if (f && clips.die >= 0)
        for (let j = 0; j < FALLEN; j++) {
          if (!fallenPose(now - (f.at[j] ?? Number.NEGATIVE_INFINITY), shown)) continue;
          const y = -SINK * shown.sunk;
          // The ash dims it as it crumbles.
          const d = 1 - 0.5 * Math.min(1, (now - (f.at[j] ?? 0)) / DIE_STEPS);
          tint.setRGB(d, d, d);
          const row = keyRow(clips.die, frameAt(shown.phase, FRAMES, false));
          draw(batch, n++, f.x[j] ?? 0, y, f.z[j] ?? 0, f.facing[j] ?? 0, 1 - 0.6 * shown.sunk, row, tint);
        }
      const drawn = Math.min(n, batch.size);
      for (const { mesh } of batch.meshes) {
        showInstances(mesh, drawn);
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      batch.buffers.place.needsUpdate = true;
      batch.buffers.turn.needsUpdate = true;
    }
    effects.runs = runs;
  });

  return <group ref={group} name="hollow" />;
}

/** Writes body `n` of a kind: where it stands, its key, its tint (the eyes in `eyes`). */
function draw(
  batch: Batch,
  n: number,
  x: number,
  y: number,
  z: number,
  facing: number,
  squash: number,
  row: number,
  eyes: THREE.Color,
): void {
  if (n >= batch.size) return;
  placeBody(batch.buffers, n, x, y, z, facing, squash, row);
  for (const { mesh, eyes: isEyes } of batch.meshes)
    if (mesh.instanceColor) mesh.setColorAt(n, isEyes ? eyes : tint);
}
