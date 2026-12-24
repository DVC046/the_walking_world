// The Wayfarer's blows on screen (card M1.C1, docs/game/compendium/effects.md): each swing of the blade leaves a teal
// crescent over the arc it struck, brighter on a critical; a blow round the Wayfarer (Arc Burst's circle) a ring
// running out to its reach. A few meshes made once and reused oldest first; their geometry is the shape's unit
// slice (shapes.ts), made once per arc.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { SCENE } from '../palette';
import { type CombatFeed, drawn } from './feed';
import { sliceGeometry } from './shapes';

/** Blade arcs and rings fading at once. */
const ARCS = 4;
const RINGS = 2;
/** The ring's inner edge, a share of its radius. */
const RING_INNER = 0.85;
/** Steps a crescent and a ring last. */
const ARC_STEPS = 10;
const RING_STEPS = 18;
/** The crescent's inner edge (a share of the reach), its height (m) and its light at its brightest. */
const ARC_INNER = 0.55;
const ARC_Y = 0.45;
const ARC_PEAK = 0.85;
const CRIT_PEAK = 1;
const WARM_FRAMES = 2;

interface Trail {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicNodeMaterial;
  /** The step it began; −∞ when free. */
  at: number;
  life: number;
  peak: number;
  /** A ring grows from a share of its reach to all of it; an arc is drawn on a slice `angle` degrees wide. */
  readonly ring: boolean;
  angle: number;
  reach: number;
}

const normal = new THREE.Color(SCENE.energy);
const critical = new THREE.Color(SCENE.core);

export function Trails({ feed }: { feed: CombatFeed }) {
  const group = useRef<THREE.Group>(null);
  const attack = feed.world.weapon.def.attack;
  const arc = attack.kind === 'arc' ? attack.arc : 120;
  // Each made on its geometry from the start (a mesh given another geometry mid-fight builds its pipeline then).
  const trails = useMemo<Trail[]>(
    () =>
      Array.from({ length: ARCS + RINGS }, (_, k) => {
        const ring = k >= ARCS;
        const material = new THREE.MeshBasicNodeMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        });
        material.fog = false;
        const mesh = new THREE.Mesh(
          ring ? sliceGeometry(360, RING_INNER) : sliceGeometry(arc, ARC_INNER),
          material,
        );
        mesh.visible = false;
        mesh.frustumCulled = false;
        mesh.renderOrder = 3;
        return { mesh, material, at: Number.NEGATIVE_INFINITY, life: 1, peak: 1, ring, angle: arc, reach: 1 };
      }),
    [arc],
  );

  /** Frames drawn: the first few draw every trail unseen, so their pipelines are built before the first swing. */
  const frames = useRef(0);

  useEffect(() => {
    const g = group.current;
    for (const t of trails) g?.add(t.mesh);
    return () => {
      for (const t of trails) {
        t.mesh.removeFromParent();
        t.material.dispose();
      }
    };
  }, [trails]);

  useFrame(() => {
    const now = feed.now;
    const weapon = feed.world.weapon.def;
    for (const e of feed.events) {
      if (e.type !== 'swung' || !e.shape) continue;
      const shape = e.shape;
      const ring = shape.kind === 'circle' || shape.kind === 'ring';
      if (!ring && shape.kind !== 'cone') continue;
      let t: Trail | undefined;
      for (const o of trails) if (o.ring === ring && (!t || o.at < t.at)) t = o;
      if (!t) continue;
      const crit = e.ref === weapon.id && (e.amount ?? 0) > weapon.attack.damage;
      t.material.color.copy(crit ? critical : normal);
      t.at = e.step;
      if (shape.kind === 'cone') {
        if (shape.angle !== t.angle) {
          t.mesh.geometry = sliceGeometry(shape.angle, ARC_INNER);
          t.angle = shape.angle;
        }
        t.mesh.position.set(shape.x, ARC_Y, shape.z);
        t.mesh.rotation.set(0, Math.atan2(shape.dx, shape.dz), 0);
        t.mesh.scale.set(shape.radius, 1, shape.radius);
        t.life = ARC_STEPS;
        t.peak = crit ? CRIT_PEAK : ARC_PEAK;
      } else {
        t.mesh.position.set(shape.x, 0.08, shape.z);
        t.reach = shape.radius;
        t.life = RING_STEPS;
        t.peak = ARC_PEAK;
      }
    }
    let shown = 0;
    const warming = frames.current++ < WARM_FRAMES;
    for (const t of trails) {
      const age = (now - t.at) / t.life;
      const on = age >= 0 && age < 1;
      t.mesh.visible = on || warming;
      if (!on) {
        t.material.opacity = 0;
        continue;
      }
      shown++;
      t.material.opacity = t.peak * (1 - age);
      if (t.ring) {
        const r = t.reach * (0.3 + 0.7 * Math.sqrt(age));
        t.mesh.scale.set(r, 1, r);
      }
    }
    drawn.trails = shown;
  });

  return <group ref={group} name="trails" />;
}
