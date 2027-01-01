// A fallen Hollow's end on screen (card M1.C1, docs/game/compendium/effects.md): its body crumbles to ash (flakes
// thrown out low that settle and shrink, in a breath of dark smoke) and a violet wisp rises from it and fades. Two pools (pool.ts), each drawn
// by instances in one draw; nothing allocated per frame.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { color, normalView, positionViewDirection } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SCENE } from '../palette';
import { type CombatFeed, drawn, scatter } from './feed';
import { painted } from './light';
import { ParticlePool } from './pool';
import { GLOOM, puff } from './smoke';
import { commit } from './Telegraphs';

const ASH = 288;
const WISPS = 48;
/** Flakes a fallen body gives, and the wisps. */
const FLAKES = 12;
const BREATHS = 4;
const ASH_LIFE = 1.3;
const WISP_LIFE = 1.2;
/** A body's size when its kind is not found (m). */
const BODY = 0.4;

const m = new THREE.Matrix4();
const v = new THREE.Vector3();

function batch(geometry: THREE.BufferGeometry, colour: number, capacity: number, glow: boolean) {
  const material = new THREE.MeshBasicNodeMaterial({
    color: colour,
    transparent: glow,
    depthWrite: !glow,
    ...(glow ? { blending: THREE.AdditiveBlending } : {}),
  });
  if (glow)
    material.colorNode = painted('orb', normalView.dot(positionViewDirection) as THREE.Node<'float'>).mul(
      color(colour),
    ) as unknown as THREE.Node<'vec3'>;
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.count = 0;
  mesh.frustumCulled = false;
  return { mesh, material };
}

export function Particles({ feed }: { feed: CombatFeed }) {
  const group = useRef<THREE.Group>(null);
  const made = useMemo(() => {
    const ash = batch(new THREE.TetrahedronGeometry(0.8, 0), SCENE.ashDark, ASH, false);
    const wisp = batch(new THREE.IcosahedronGeometry(1, 2), SCENE.hollow, WISPS, true);
    return { ash, wisp, ashPool: new ParticlePool(ASH), wispPool: new ParticlePool(WISPS) };
  }, []);

  useEffect(() => {
    const g = group.current;
    g?.add(made.ash.mesh, made.wisp.mesh);
    return () => {
      for (const b of [made.ash, made.wisp]) {
        b.mesh.removeFromParent();
        b.mesh.geometry.dispose();
        b.material.dispose();
        b.mesh.dispose();
      }
    };
  }, [made]);

  useFrame((_, delta) => {
    const { ashPool, wispPool } = made;
    const defs = feed.world.hollow.table.defs;
    for (const e of feed.events) {
      if (e.type !== 'hollow_died') continue;
      let r = BODY;
      for (const d of defs) if (d.id === e.ref) r = d.radius;
      const seed = e.step * 64 + (e.subject ?? 0);
      for (let k = 0; k < FLAKES; k++) {
        const a = scatter(seed + k) * Math.PI * 2;
        const out = 0.4 + scatter(seed + k + 17) * 1.2;
        ashPool.spawn(
          e.x + Math.sin(a) * r * 0.6,
          r * (0.4 + scatter(seed + k + 31)),
          e.z + Math.cos(a) * r * 0.6,
          Math.sin(a) * out,
          0.8 + scatter(seed + k + 43) * 1.2,
          Math.cos(a) * out,
          ASH_LIFE * (0.7 + 0.3 * scatter(seed + k + 59)),
          0.05 + r * 0.12,
        );
      }
      for (let k = 0; k < BREATHS; k++) {
        const a = scatter(seed + k + 71) * Math.PI * 2;
        const out = 0.3 + 0.5 * scatter(seed + k + 83);
        puff(
          e.x + Math.sin(a) * r * 0.3,
          r * 0.8,
          e.z + Math.cos(a) * r * 0.3,
          Math.sin(a) * out,
          0.5,
          Math.cos(a) * out,
          0.9 + 0.5 * scatter(seed + k + 97),
          0.35 + r * 0.8,
          0.6,
          GLOOM,
        );
      }
      wispPool.spawn(e.x, r * 1.2, e.z, 0, 1.4, 0, WISP_LIFE, 0.1 + r * 0.25);
    }
    const dt = feed.paused ? 0 : Math.min(delta, 0.1);
    ashPool.update(dt, 4, 1.5);
    wispPool.update(dt, -0.4, 0.6);

    let n = 0;
    for (let i = 0; i < ashPool.capacity && n < ASH; i++) {
      if ((ashPool.life[i] ?? 0) === 0) continue;
      const s = (ashPool.size[i] ?? 0) * (1 - ashPool.done(i));
      m.makeRotationY(i * 1.7).scale(v.set(s, s, s));
      m.setPosition(ashPool.x[i] ?? 0, ashPool.y[i] ?? 0, ashPool.z[i] ?? 0);
      made.ash.mesh.setMatrixAt(n++, m);
    }
    commit(made.ash.mesh, n);
    let w = 0;
    for (let i = 0; i < wispPool.capacity; i++) {
      if ((wispPool.life[i] ?? 0) === 0) continue;
      const done = wispPool.done(i);
      // It swells as it leaves the body, then thins away.
      const s = (wispPool.size[i] ?? 0) * Math.sin(Math.PI * Math.min(1, done * 1.4 + 0.15));
      m.makeScale(s * 0.7, s * 1.4, s * 0.7);
      m.setPosition(wispPool.x[i] ?? 0, wispPool.y[i] ?? 0, wispPool.z[i] ?? 0);
      made.wisp.mesh.setMatrixAt(w++, m);
    }
    commit(made.wisp.mesh, w);
    drawn.particles = n + w;
  });

  return <group ref={group} name="particles" />;
}
