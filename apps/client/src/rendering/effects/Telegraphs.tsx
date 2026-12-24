// The warnings on the ground (card M1.C1, docs/game/07-fairness.md#how-danger-shows): every attack still warning
// shows its shape at once, faint and whole (its reach, fixed when it starts), and a striped fill growing from its
// origin to that edge as the warning runs out, gone on the step the hit lands. Ember for harm, teal for the
// colossus's help (telegraph.ts). One batch of two draws per unit shape (shapes.ts), made on first need and kept;
// nothing allocated per frame.
import { useFrame } from '@react-three/fiber';
import { circle, line, type Shape } from '@ww/game-core';
import { useEffect, useMemo, useRef } from 'react';
import { float, fract, mix, positionWorld, step } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SCENE } from '../palette';
import { type CombatFeed, drawn } from './feed';
import { shapeGeometry, shapeKey } from './shapes';
import { isHarm, warningFill, windupFill } from './telegraph';

/** Warnings one shape's batch holds at once (past them the rest wait a frame: never seen in play). */
const PER_SHAPE = 64;
/** Heights over the ground (m): the whole shape, then its fill over it. */
const BASE_Y = 0.04;
const FILL_Y = 0.06;
/** Stripes a metre, across the diagonal of the world. */
const STRIPES = 1.6;

interface Layer {
  readonly base: THREE.InstancedMesh;
  readonly fill: THREE.InstancedMesh;
  n: number;
}

/** Made at once: a circle and a line. */
const COMMON: readonly Shape[] = [circle(0, 0, 1), line(0, 0, 0, 1, 1, 1)];

const harm = new THREE.Color(SCENE.ember);
const help = new THREE.Color(SCENE.energy);
const m = new THREE.Matrix4();
const scale = new THREE.Vector3();

function materialsFor() {
  const base = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    opacity: 0.3,
  });
  base.fog = false;
  const fill = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  fill.fog = false;
  // Diagonal stripes in the world: the fill reads as a warning by its pattern, not its colour alone.
  const stripe = step(0.5, fract(positionWorld.x.add(positionWorld.z).mul(STRIPES)));
  fill.opacityNode = mix(float(0.5), float(0.85), stripe);
  return { base, fill };
}

/** Places a shape's unit geometry: `reach` of the way out from its origin (1: all of it). */
function place(shape: Shape, reach: number, y: number): THREE.Matrix4 {
  switch (shape.kind) {
    case 'circle':
    case 'ring':
      m.makeScale(shape.radius * reach, 1, shape.radius * reach);
      break;
    case 'cone':
      m.makeRotationY(Math.atan2(shape.dx, shape.dz)).scale(
        scale.set(shape.radius * reach, 1, shape.radius * reach),
      );
      break;
    case 'line':
      m.makeRotationY(Math.atan2(shape.dx, shape.dz)).scale(scale.set(shape.width, 1, shape.length * reach));
      break;
  }
  return m.setPosition(shape.x, y, shape.z);
}

/**
 * Shows the first `n` instances of a batch. A batch stays visible at none (a draw of no instances is skipped, never
 * counted): its pipeline is built when it is first added, not in the middle of a fight.
 */
export function commit(mesh: THREE.InstancedMesh, n: number): void {
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

export function Telegraphs({ feed }: { feed: CombatFeed }) {
  const group = useRef<THREE.Group>(null);
  const looks = useMemo(materialsFor, []);
  const layers = useRef(new Map<number, Layer>());
  /** The same layers in a list: a frame walks it without an iterator. */
  const list = useRef<Layer[]>([]);
  /** Each support's wind-up: the step it began (−1: none) and its steps, from `support_charged`. */
  const windups = useRef<{ at: number; steps: number }[]>([]);

  useEffect(() => {
    const made = layers.current;
    const all = list.current;
    return () => {
      for (const layer of all)
        for (const mesh of [layer.base, layer.fill]) {
          mesh.removeFromParent();
          mesh.dispose();
        }
      made.clear();
      all.length = 0;
      looks.base.dispose();
      looks.fill.dispose();
    };
  }, [looks]);

  const layerFor = (shape: Shape): Layer | null => {
    const key = shapeKey(shape);
    let layer = layers.current.get(key);
    if (!layer && group.current) {
      const geometry = shapeGeometry(shape);
      const batch = (material: THREE.Material, order: number) => {
        const mesh = new THREE.InstancedMesh(geometry, material, PER_SHAPE);
        mesh.name = `telegraph/${key}`;
        mesh.setColorAt(0, harm);
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.renderOrder = order;
        group.current?.add(mesh);
        return mesh;
      };
      layer = { base: batch(looks.base, 1), fill: batch(looks.fill, 2), n: 0 };
      layers.current.set(key, layer);
      list.current.push(layer);
    }
    return layer ?? null;
  };

  useFrame(() => {
    const now = feed.now;
    const all = list.current;
    // The shapes the Hollow show most, made before the first warning (the rest on first need).
    if (all.length === 0) for (const shape of COMMON) layerFor(shape);
    for (let i = 0; i < all.length; i++) (all[i] as Layer).n = 0;
    let shown = 0;
    for (const a of feed.world.attacks) {
      const fill = warningFill(a, now);
      if (fill < 0) continue;
      const layer = layerFor(a.shape);
      if (!layer || layer.n >= PER_SHAPE) continue;
      const colour = isHarm(a) ? harm : help;
      layer.base.setMatrixAt(layer.n, place(a.shape, 1, BASE_Y));
      layer.base.setColorAt(layer.n, colour);
      layer.fill.setMatrixAt(layer.n, place(a.shape, Math.max(fill, 1e-3), FILL_Y));
      layer.fill.setColorAt(layer.n, colour);
      layer.n++;
      shown++;
    }
    // The colossus's supports winding up (Groundbreaker at the mark, the sweep along its strip): teal, the same fill.
    for (const e of feed.events)
      if (e.type === 'support_charged')
        windups.current[e.subject ?? -1] = { at: e.step, steps: e.amount ?? 0 };
    const supports = feed.world.supports;
    for (let i = 0; i < supports.length; i++) {
      const sup = supports[i];
      const w = windups.current[i];
      if (!sup?.shape || sup.windup <= 0 || !w) continue;
      const fill = windupFill(w.at, w.steps, now);
      const layer = fill < 0 ? null : layerFor(sup.shape);
      if (!layer || layer.n >= PER_SHAPE) continue;
      layer.base.setMatrixAt(layer.n, place(sup.shape, 1, BASE_Y));
      layer.base.setColorAt(layer.n, help);
      layer.fill.setMatrixAt(layer.n, place(sup.shape, Math.max(fill, 1e-3), FILL_Y));
      layer.fill.setColorAt(layer.n, help);
      layer.n++;
      shown++;
    }
    for (let i = 0; i < all.length; i++) {
      const layer = all[i] as Layer;
      commit(layer.base, layer.n);
      commit(layer.fill, layer.n);
    }
    drawn.telegraphs = shown;
  });

  return <group ref={group} name="telegraphs" />;
}
