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
  readonly slabs: THREE.Material[];
  openAt: number;
}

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
        // The slabs (the parts under the hinge nodes `door…`) get materials of their own to fade alone.
        const slabs: THREE.Material[] = [];
        root.traverse((o) => {
          // Never culled: drawn from the first frame, its pipelines are built as the map opens, not as it comes in view.
          o.frustumCulled = false;
          if (!o.name.startsWith('door')) return;
          o.traverse((part) => {
            const mesh = part as THREE.Mesh;
            if (!mesh.isMesh) return;
            const own = (mesh.material as THREE.Material).clone();
            own.alphaHash = true;
            mesh.material = own;
            slabs.push(own);
          });
        });
        made.current = { root, mixer, open, slabs, openAt: -1 };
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
        for (const m of g.slabs) m.dispose();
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
    const v = session.view().wayfarer;
    const slabs = open > 0 ? 1 : slabOpacity(Math.hypot(v.x - g.root.position.x, v.z - g.root.position.z));
    for (const m of g.slabs) m.opacity = slabs;
    const drawn = bossDrawn();
    drawn.gate.slabs = slabs;
    drawn.gate.open = open;
  });

  return <group ref={group} name="gate" />;
}
