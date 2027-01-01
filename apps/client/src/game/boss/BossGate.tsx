// The structure at the map's gate (card M3.C2, docs/systems/boss-screen.md#the-gate): the model the map's data names
// (`MapDef.gate`, the Black Gate) across the route at its gate module's `X` row, turned to face the colossus coming up
// from the south (look.ts `gatePlace`). Its doorway is open ground the colossus walks through, so the Wayfarer can pass
// the shut slabs: they fade as the Wayfarer comes near (a hashed fade, the same pipelines faded or not), and swing open
// (`open`) once the script's boss has fallen. Reads the session; never writes the world.
import { useFrame } from '@react-three/fiber';
import { bossBeaten } from '@ww/game-core';
import { useEffect, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { actorModel } from '../../rendering/map/models';
import { masonry } from '../../rendering/materials/masonry';
import { type SkinnedBody, skinBySlot } from '../merge';
import type { Session } from '../session';
import { STEP } from '../session';
import { gatePlace, slabOpacity } from './look';
import { bossDrawn } from './roar';

/** Seconds the slabs take to swing open. */
const OPEN_SECONDS = 3.5;

interface Gate {
  readonly root: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly open: THREE.AnimationAction | null;
  /** The slabs' own materials (faded), and the session time they began to open (−1: shut). */
  readonly slabs: readonly THREE.Material[];
  /** Drawn one mesh a slot (merge.ts): the towers, and each slab apart. */
  readonly bodies: readonly SkinnedBody[];
  openAt: number;
  /** Frames left before it is culled like the rest (drawn whole until then, so its pipelines are built as the map opens). */
  warm: number;
}

/** Frames the gate is drawn whatever the view before it is culled by it. */
const WARM_FRAMES = 30;

export function BossGate({
  session,
  asset,
  gate,
  route,
}: {
  session: Session;
  asset: string;
  gate: { x: number; z: number };
  route: readonly { x: number; z: number }[];
}) {
  const group = useRef<THREE.Group>(null);
  const made = useRef<Gate | null>(null);

  useEffect(() => {
    let live = true;
    actorModel(asset)
      .then(({ root, clips }) => {
        if (!live || !group.current) return;
        const place = gatePlace(gate, route);
        root.position.set(place.x, 0, place.z);
        root.rotation.y = place.facing;
        const mixer = new THREE.AnimationMixer(root);
        const clip = clips.find((c) => c.name === 'open');
        const open = clip ? mixer.clipAction(clip) : null;
        // One mesh a slot (merge.ts): the towers and the threshold together, each slab (the parts under a hinge node
        // `door…`) apart with materials of its own, faded by a hash of their opacity (the same pipelines faded or not).
        root.updateMatrixWorld(true);
        const doors: THREE.Object3D[] = [];
        root.traverse((o) => {
          if (o.name.startsWith('door')) doors.push(o);
        });
        const parents = doors.map((d) => d.parent);
        for (const d of doors) d.removeFromParent();
        const bodies = [skinBySlot(root)];
        doors.forEach((d, k) => {
          parents[k]?.add(d);
        });
        for (const body of bodies)
          for (const m of body.materials) masonry(m as THREE.MeshStandardNodeMaterial, true, 1.7);
        root.updateMatrixWorld(true);
        const slabs: THREE.Material[] = [];
        for (const d of doors) {
          const body = skinBySlot(d);
          bodies.push(body);
          for (const m of body.materials) {
            masonry(m as THREE.MeshStandardNodeMaterial, true, 1.7);
            m.alphaHash = true;
            slabs.push(m);
          }
        }
        made.current = { root, mixer, open, slabs, bodies, openAt: -1, warm: WARM_FRAMES };
        group.current.add(root);
        const drawn = bossDrawn();
        drawn.gate.placed = true;
      })
      .catch((e) => console.error(`the gate ${asset} could not be loaded`, e));
    return () => {
      live = false;
      const g = made.current;
      if (g) {
        g.mixer.stopAllAction();
        g.mixer.uncacheRoot(g.root);
        g.root.removeFromParent();
        for (const b of g.bodies) b.dispose();
      }
      made.current = null;
    };
  }, [asset, gate, route]);

  useFrame(() => {
    const g = made.current;
    if (!g) return;
    const world = session.world;
    const seconds = session.now * STEP;
    if (g.openAt < 0 && bossBeaten(world)) {
      g.openAt = seconds;
      g.open?.play();
    }
    const open = g.openAt < 0 ? 0 : Math.min(1, (seconds - g.openAt) / OPEN_SECONDS);
    if (g.open) {
      g.open.time = Math.min(open, 0.9999) * g.open.getClip().duration;
      g.mixer.update(0);
    }
    // Warmed, it is culled by the view; the slabs' bounds follow them while they swing.
    if (g.warm > 0 && --g.warm === 0)
      for (const b of g.bodies) for (const m of b.meshes) m.frustumCulled = true;
    if (g.warm === 0 && open > 0 && open < 1)
      for (let k = 1; k < g.bodies.length; k++)
        for (const m of g.bodies[k]?.meshes ?? []) m.computeBoundingSphere();
    const v = session.view().wayfarer;
    const slabs = open > 0 ? 1 : slabOpacity(Math.hypot(v.x - g.root.position.x, v.z - g.root.position.z));
    for (const m of g.slabs) m.opacity = slabs;
    const drawn = bossDrawn();
    drawn.gate.slabs = slabs;
    drawn.gate.open = open;
  });

  return <group ref={group} name="gate" />;
}
