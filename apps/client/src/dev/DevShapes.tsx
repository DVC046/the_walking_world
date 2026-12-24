// The shapes the simulation tests against, drawn over the scene when the dev panel asks (card M1.D2): the Wayfarer's,
// the Hollow's and the standing feet's circles, and every attack's shape while it warns or strikes. Development
// builds only (loaded lazily like the panel). One line batch, its buffer made once; drawn from the world as it is.
import { useFrame } from '@react-three/fiber';
import type { Shape } from '@ww/game-core';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three/webgpu';
import type { Session } from '../game/session';
import { SCENE } from '../rendering/palette';
import { cheatsOf } from './live';

/** Segments the batch holds, and per circle. */
const MAX_SEGMENTS = 8192;
const ROUND = 24;
/** Above the ground, so the lines are not lost in it. */
const LIFT = 0.06;

const body = new THREE.Color(SCENE.discovery);
const harm = new THREE.Color(SCENE.ember);

class Lines {
  readonly geometry = new THREE.BufferGeometry();
  private readonly pos = new Float32Array(MAX_SEGMENTS * 6);
  private readonly col = new Float32Array(MAX_SEGMENTS * 6);
  n = 0;
  constructor() {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
  }
  seg(x0: number, z0: number, x1: number, z1: number, c: THREE.Color): void {
    if (this.n >= MAX_SEGMENTS) return;
    const o = this.n++ * 6;
    this.pos.set([x0, LIFT, z0, x1, LIFT, z1], o);
    this.col.set([c.r, c.g, c.b, c.r, c.g, c.b], o);
  }
  arc(x: number, z: number, r: number, from: number, to: number, c: THREE.Color): void {
    const parts = Math.max(2, Math.ceil((ROUND * Math.abs(to - from)) / (2 * Math.PI)));
    for (let i = 0; i < parts; i++) {
      const a = from + ((to - from) * i) / parts;
      const b = from + ((to - from) * (i + 1)) / parts;
      this.seg(x + Math.sin(a) * r, z + Math.cos(a) * r, x + Math.sin(b) * r, z + Math.cos(b) * r, c);
    }
  }
  circle(x: number, z: number, r: number, c: THREE.Color): void {
    this.arc(x, z, r, 0, 2 * Math.PI, c);
  }
  shape(s: Shape, c: THREE.Color): void {
    if (s.kind === 'circle') this.circle(s.x, s.z, s.radius, c);
    else if (s.kind === 'ring') {
      this.circle(s.x, s.z, s.radius, c);
      this.circle(s.x, s.z, s.inner, c);
    } else if (s.kind === 'line') {
      const hx = -s.dz * (s.width / 2);
      const hz = s.dx * (s.width / 2);
      const ex = s.x + s.dx * s.length;
      const ez = s.z + s.dz * s.length;
      this.seg(s.x + hx, s.z + hz, ex + hx, ez + hz, c);
      this.seg(s.x - hx, s.z - hz, ex - hx, ez - hz, c);
      this.seg(s.x + hx, s.z + hz, s.x - hx, s.z - hz, c);
      this.seg(ex + hx, ez + hz, ex - hx, ez - hz, c);
    } else {
      const mid = Math.atan2(s.dx, s.dz);
      const half = (s.angle * Math.PI) / 360;
      this.arc(s.x, s.z, s.radius, mid - half, mid + half, c);
      for (const a of [mid - half, mid + half])
        this.seg(s.x, s.z, s.x + Math.sin(a) * s.radius, s.z + Math.cos(a) * s.radius, c);
    }
  }
}

export default function DevShapes({ session }: { session: Session }) {
  const lines = useMemo(() => new Lines(), []);
  const object = useMemo(() => {
    const material = new THREE.LineBasicNodeMaterial({ vertexColors: true, depthTest: false });
    const segments = new THREE.LineSegments(lines.geometry, material);
    segments.frustumCulled = false;
    segments.renderOrder = 10;
    return segments;
  }, [lines]);
  useEffect(
    () => () => {
      lines.geometry.dispose();
      (object.material as THREE.Material).dispose();
    },
    [lines, object],
  );

  useFrame(() => {
    const on = cheatsOf(session)?.shapes ?? false;
    object.visible = on;
    if (!on) return;
    const world = session.world;
    lines.n = 0;
    const w = world.wayfarer;
    lines.circle(w.x, w.z, world.wayfarerDef.radius, body);
    const t = world.hollow.table;
    for (let i = 0; i < t.count; i++)
      if (t.used[i]) lines.circle(t.x[i] ?? 0, t.z[i] ?? 0, t.radius[i] ?? 0, body);
    world.colossus.feet.forEach((foot, i) => {
      const def = world.colossusDef.feet[i];
      if (def && !foot.air) lines.circle(foot.x, foot.z, def.radius, body);
    });
    for (const a of world.attacks) if (world.step <= a.strikeAt) lines.shape(a.shape, harm);
    const g = lines.geometry;
    g.setDrawRange(0, lines.n * 2);
    (g.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  });

  return <primitive object={object} />;
}
