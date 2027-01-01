// The Wayfarer's blows on screen (card M1.C1, docs/game/compendium/effects.md): each swing of the blade sweeps a teal
// crescent across the arc it struck, thin at its ends and hot along its outer edge, brighter on a critical, every other
// one the other way; a blow round the Wayfarer (Arc Burst's circle) a ring
// running out to its reach. A few meshes made once and reused oldest first; their geometry is the shape's unit
// slice (shapes.ts), made once per arc.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { exp, float, mix, sin, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SCENE } from '../palette';
import { type CombatFeed, drawn } from './feed';
import { groundNoise, painted } from './light';
import { sliceGeometry } from './shapes';

/** Blade arcs and rings fading at once. */
const ARCS = 4;
const RINGS = 2;
/** The ring's inner edge, a share of its radius. */
const RING_INNER = 0.5;
/** Steps a crescent and a ring last. */
const ARC_STEPS = 15;
const RING_STEPS = 18;
/** The crescent's inner edge (a share of the reach), its height (m) and its light at its brightest. */
const ARC_INNER = 0.35;
const ARC_Y = 0.45;
const ARC_PEAK = 1;
const CRIT_PEAK = 1.7;
const WARM_FRAMES = 2;

/**
 * The blade's crescent on a slice: the edge runs across the arc (`age` 0 to 1), its light trailing behind it and thinning
 * toward both ends; `way` 1 from the left, −1 from the right.
 */
function crescent(age: THREE.Node<'float'>, way: THREE.Node<'float'>): THREE.Node<'vec3'> {
  const at = uv();
  const a = mix(float(1).sub(at.x), at.x, way.mul(0.5).add(0.5));
  const head = age.mul(2.6);
  const behind = head.sub(a);
  const lit = smoothstep(0, 0.05, behind).mul(exp(behind.max(0).mul(-2.1)));
  // Thick in the middle of the arc, a point at its ends.
  const body = sin(a.mul(Math.PI)).max(0).pow(0.7);
  const from = float(1).sub(body.mul(0.95));
  const v = smoothstep(from, 1, at.y);
  const edge = v.pow(7).mul(2.6);
  const veil = v
    .pow(1.5)
    .mul(0.55)
    .mul(mix(float(0.4), float(1.3), groundNoise(1.9).r));
  const cut = smoothstep(1, 0.975, at.y);
  return vec3(edge.add(veil).mul(lit).mul(cut).mul(body)) as unknown as THREE.Node<'vec3'>;
}

interface Trail {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicNodeMaterial;
  /** How far through its life it is, its light and its way across (the crescent's). */
  readonly age: { value: number };
  readonly tint: { value: THREE.Color };
  readonly way: { value: number };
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
        material.forceSinglePass = true;
        const age = uniform(0);
        const way = uniform(1);
        const tint = uniform(new THREE.Color());
        const light = ring ? painted('band') : crescent(age as never, way as never);
        material.colorNode = light.mul(vec3(tint.r, tint.g, tint.b)) as unknown as THREE.Node<'vec3'>;
        const mesh = new THREE.Mesh(
          ring ? sliceGeometry(360, RING_INNER) : sliceGeometry(arc, ARC_INNER),
          material,
        );
        mesh.visible = false;
        mesh.frustumCulled = false;
        mesh.renderOrder = 3;
        return {
          mesh,
          material,
          age,
          tint,
          way,
          at: Number.NEGATIVE_INFINITY,
          life: 1,
          peak: 1,
          ring,
          angle: arc,
          reach: 1,
        };
      }),
    [arc],
  );

  /** Swings so far: each crosses the other way. */
  const swings = useRef(0);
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
      t.tint.value.copy(crit ? critical : normal);
      t.way.value = swings.current++ % 2 === 0 ? 1 : -1;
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
        t.tint.value.multiplyScalar(crit ? CRIT_PEAK : ARC_PEAK);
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
        t.tint.value.setScalar(0);
        continue;
      }
      shown++;
      t.age.value = age;
      if (t.ring) {
        t.tint.value.copy(normal).multiplyScalar(t.peak * (1 - age) ** 1.3);
        const r = t.reach * (0.3 + 0.7 * Math.sqrt(age));
        t.mesh.scale.set(r, 1, r);
      }
    }
    drawn.trails = shown;
  });

  return <group ref={group} name="trails" />;
}
