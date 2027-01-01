// The warnings on the ground (card M1.C1, docs/game/07-fairness.md#how-danger-shows): every attack still warning shows
// its shape at once, a bright edge whole from the first step (its reach, fixed when it starts), and a fill that burns out
// from its origin to that edge as the warning runs out, gone on the step the hit lands. Ember for harm, teal for the
// colossus's help (telegraph.ts). The fill is striped; with the settings' colour-blind safe patterns (M5.C2) the help's is
// a grid instead, so harm and help differ by pattern as well as colour. One draw a unit shape (shapes.ts), made on first
// need and kept: the shape, its edge and its fill are painted by one material from the distance to the edge, in metres,
// so a line is as thick on a bite as on a slam. Nothing allocated per frame.
import { useFrame } from '@react-three/fiber';
import { circle, line, type Shape } from '@ww/game-core';
import { useEffect, useMemo, useRef } from 'react';
import {
  attribute,
  exp,
  float,
  fract,
  max,
  min,
  mix,
  positionWorld,
  select,
  sin,
  smoothstep,
  uv,
  varying,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { useSettings } from '../../settings/settings';
import { SCENE } from '../palette';
import { showInstances } from '../perf/instances';
import { type CombatFeed, drawn } from './feed';
import { groundNoise } from './light';
import { shapeGeometry, shapeKey } from './shapes';
import { isHarm, warningFill, windupFill } from './telegraph';

/** Warnings one shape's batch holds at once (past them the rest wait a frame: never seen in play). */
const PER_SHAPE = 64;
/** Height over the ground (m). */
const Y = 0.05;
/** Stripes a metre, across the diagonal of the world. */
const STRIPES = 1.6;
/** The edge's line (m), and the light it throws inward (m). */
const EDGE = 0.1;
const GLOW = 0.45;

interface Layer {
  readonly mesh: THREE.InstancedMesh;
  /** Its size: [0, its radius, its inner share, half its angle (0: all round)], or a strip's [1, width, length, 0]. */
  readonly size: THREE.InstancedBufferAttribute;
  /** How far it has filled, and whether by a grid. */
  readonly state: THREE.InstancedBufferAttribute;
  /** Instances this frame. */
  n: number;
}

/** Made at once: a circle and a line. */
const COMMON: readonly Shape[] = [circle(0, 0, 1), line(0, 0, 0, 1, 1, 1)];

const harm = new THREE.Color(SCENE.ember);
const help = new THREE.Color(SCENE.energy);
const m = new THREE.Matrix4();
const scale = new THREE.Vector3();

function makeMaterial(): THREE.MeshBasicNodeMaterial {
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  material.name = 'telegraph';
  material.forceSinglePass = true;
  material.fog = false;
  const size = varying(attribute('size', 'vec4'));
  const state = varying(attribute('state', 'vec2'));
  const [fill, grid] = [state.x, state.y];
  const at = uv();
  const strip = size.x.greaterThan(0.5);
  // A slice: out from its inner edge (`uv.y`), round its angle (`uv.x`); its edges in metres.
  const reach = size.y;
  const inner = size.z;
  const out = mix(inner, float(1), at.y);
  const toRim = float(1).sub(at.y).mul(float(1).sub(inner)).mul(reach);
  const toInner = select(inner.greaterThan(0.001), at.y.mul(float(1).sub(inner)).mul(reach), float(99));
  const turned = float(0.5)
    .sub(at.x.sub(0.5).abs())
    .mul(2)
    .mul(size.w)
    .min(Math.PI / 2);
  const toSide = select(size.w.greaterThan(0.001), out.mul(reach).mul(sin(turned)), float(99));
  const sliceEdge = min(toRim, min(toInner, toSide));
  // A strip: its plane lies with `uv.y` 1 at its origin.
  const along = float(1).sub(at.y);
  const sides = float(0.5).sub(at.x.sub(0.5).abs()).mul(size.y);
  const ends = float(0.5).sub(along.sub(0.5).abs()).mul(size.z);
  const edge = select(strip, min(sides, ends), sliceEdge) as unknown as THREE.Node<'float'>;
  const way = select(strip, along, at.y) as unknown as THREE.Node<'float'>;
  const length = select(strip, size.z, float(1).sub(inner).mul(reach)) as unknown as THREE.Node<'float'>;

  const p = positionWorld;
  const line = float(1).sub(smoothstep(EDGE * 0.45, EDGE, edge));
  const shine = exp(edge.div(GLOW).negate()).mul(0.42);
  // A second, broken line inside a large one: it reads as drawn, not cut out.
  const rune = float(1)
    .sub(smoothstep(0.012, 0.04, edge.sub(0.3).abs()))
    .mul(smoothstep(0.42, 0.5, groundNoise(5.3).g))
    .mul(smoothstep(1.4, 2.2, length))
    .mul(0.7);
  // The fill: behind a bright front, its stripes soft and burnt through by the noise.
  const filled = smoothstep(0, 0.06, fill.mul(length).sub(way.mul(length)));
  const front = exp(fill.sub(way).mul(length).abs().div(0.16).negate()).mul(smoothstep(0.02, 0.1, fill));
  const diagonal = fract(p.x.add(p.z).mul(STRIPES));
  const stripe = smoothstep(0.38, 0.5, diagonal).mul(float(1).sub(smoothstep(0.88, 1, diagonal)));
  const cell = (v: THREE.Node<'float'>) => smoothstep(0.7, 0.8, fract(v.mul(STRIPES)));
  const mesh = max(cell(p.x as THREE.Node<'float'>), cell(p.z as THREE.Node<'float'>));
  const burnt = mix(float(0.65), float(1.25), groundNoise(3.7, 0.05).r);
  const body = select(
    grid.greaterThan(0.5),
    mix(float(0.14), float(0.85), mesh),
    mix(float(0.2), float(0.5), stripe),
  );
  const inside = filled.mul(body).mul(burnt);
  const light = line.mul(1.25).add(shine).add(rune).add(front.mul(0.8)).add(inside);
  material.opacityNode = light.add(0.1).clamp(0, 0.94);
  // Hottest on its edge and its front, past white paper: the bloom carries it over the ground.
  material.colorNode = vec3(line.mul(0.9).add(front.mul(0.7)).add(0.95));
  return material;
}

/** Places a shape's unit geometry. */
function place(shape: Shape): THREE.Matrix4 {
  switch (shape.kind) {
    case 'circle':
    case 'ring':
      m.makeScale(shape.radius, 1, shape.radius);
      break;
    case 'cone':
      m.makeRotationY(Math.atan2(shape.dx, shape.dz)).scale(scale.set(shape.radius, 1, shape.radius));
      break;
    case 'line':
      m.makeRotationY(Math.atan2(shape.dx, shape.dz)).scale(scale.set(shape.width, 1, shape.length));
      break;
  }
  return m.setPosition(shape.x, Y, shape.z);
}

/** Writes the size the material measures a shape's edges by. */
function measure(size: THREE.InstancedBufferAttribute, i: number, shape: Shape): void {
  switch (shape.kind) {
    case 'circle':
      size.setXYZW(i, 0, shape.radius, 0, 0);
      break;
    case 'ring':
      size.setXYZW(i, 0, shape.radius, shape.inner / Math.max(shape.radius, 1e-3), 0);
      break;
    case 'cone':
      size.setXYZW(i, 0, shape.radius, 0, shape.angle >= 360 ? 0 : (shape.angle * Math.PI) / 360);
      break;
    case 'line':
      size.setXYZW(i, 1, shape.width, shape.length, 0);
      break;
  }
}

/** Shows the first `n` instances of a batch; an empty one is hidden once drawn (rendering/perf/instances.ts). */
export function commit(mesh: THREE.InstancedMesh, n: number): void {
  showInstances(mesh, n);
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

export function Telegraphs({ feed }: { feed: CombatFeed }) {
  const group = useRef<THREE.Group>(null);
  const material = useMemo(makeMaterial, []);
  const layers = useRef(new Map<number, Layer>());
  /** The same layers in a list: a frame walks it without an iterator. */
  const list = useRef<Layer[]>([]);
  /** Each support's wind-up: the step it began (−1: none) and its steps, from `support_charged`. */
  const windups = useRef<{ at: number; steps: number }[]>([]);

  useEffect(() => {
    const made = layers.current;
    const all = list.current;
    return () => {
      for (const { mesh } of all) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.dispose();
      }
      made.clear();
      all.length = 0;
      material.dispose();
    };
  }, [material]);

  const layerFor = (shape: Shape): Layer | null => {
    const key = shapeKey(shape);
    let layer = layers.current.get(key);
    if (!layer && group.current) {
      const geometry = shapeGeometry(shape).clone();
      const size = new THREE.InstancedBufferAttribute(new Float32Array(PER_SHAPE * 4), 4);
      const state = new THREE.InstancedBufferAttribute(new Float32Array(PER_SHAPE * 2), 2);
      size.setUsage(THREE.DynamicDrawUsage);
      state.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('size', size);
      geometry.setAttribute('state', state);
      const mesh = new THREE.InstancedMesh(geometry, material, PER_SHAPE);
      mesh.name = `telegraph/${key}`;
      mesh.setColorAt(0, harm);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      group.current.add(mesh);
      layer = { mesh, size, state, n: 0 };
      layers.current.set(key, layer);
      list.current.push(layer);
    }
    return layer ?? null;
  };

  /** One warning: its whole shape, filled `fill` of the way out (striped, or the help's grid with the patterns). */
  const put = (layer: Layer, shape: Shape, fill: number, colour: THREE.Color, grid: boolean) => {
    const i = layer.n++;
    layer.mesh.setMatrixAt(i, place(shape));
    layer.mesh.setColorAt(i, colour);
    measure(layer.size, i, shape);
    layer.state.setXY(i, fill, grid ? 1 : 0);
  };

  useFrame(() => {
    const now = feed.now;
    const patterns = useSettings.getState().patterns;
    let gridded = 0;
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
      const harmful = isHarm(a);
      const grid = patterns && !harmful;
      put(layer, a.shape, fill, harmful ? harm : help, grid);
      if (grid) gridded++;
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
      put(layer, sup.shape, fill, help, patterns);
      if (patterns) gridded++;
      shown++;
    }
    for (let i = 0; i < all.length; i++) {
      const { mesh, size, state, n } = all[i] as Layer;
      commit(mesh, n);
      size.needsUpdate = true;
      state.needsUpdate = true;
    }
    drawn.telegraphs = shown;
    drawn.gridded = gridded;
  });

  return <group ref={group} name="telegraphs" />;
}
